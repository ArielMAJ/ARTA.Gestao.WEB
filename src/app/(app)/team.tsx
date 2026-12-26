import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { CopyButton, ShareButton } from "@/components/CopyLink";
import { SkeletonList } from "@/components/Marks";
import {
  Avatar,
  Button,
  ConfirmSheet,
  Fetched,
  Field,
  Loading,
  Panel,
  Row,
  Screen,
  Select,
  Sheet,
  Text,
} from "@/components/ui";
import { sayError } from "@/lib/api";
import { useCompany, useRights } from "@/lib/company";
import { useChange, useTeam } from "@/lib/data";
import { dateAndTime, fullDay, today } from "@/lib/dates";
import { showFirstProblem } from "@/lib/in-sight";
import { useMe } from "@/lib/me";
import { useTheme } from "@/lib/theme";
import type { Role, TeamPerson } from "@/lib/types";
import { Failed } from "@/components/Toasts";

type Given = "admin" | "manager" | "staff";
interface Invited {
  link: string;
  emailed: boolean;
  email: string;
}

/** Someone who was already invited gets another link */
interface Again {
  email?: string;
  role?: Given;
}

export default function Team() {
  const { t } = useTranslation();
  const theme = useTheme();
  const team = useTeam();
  const me = useMe().data;
  const { isAdmin, changesAll } = useRights();
  const asked = useLocalSearchParams<{ invite?: string }>().invite === "yes";
  const [inviting, setInviting] = useState<Again | null>(
    asked && changesAll ? {} : null
  );
  const [removing, setRemoving] = useState<TeamPerson | null>(null);
  const remove = useChange<number>((id) => [
    `team/${id}`,
    { method: "DELETE" },
  ]);
  const cancel = useChange<string>((id) => [
    `invitations/${id}`,
    { method: "DELETE" },
  ]);
  const change = useChange<{ id: number; role: Given }>(({ id, role }) => [
    `team/${id}`,
    { method: "PUT", body: { role } },
  ]);
  /** Admins take care of everyone, and managers only of the staff */
  const canTouch = (role: Role) => isAdmin || (changesAll && role === "staff");
  const error = remove.error ?? cancel.error ?? change.error;
  return (
    <Screen
      title={t("nav.team")}
      tip={{ title: t("nav.team"), text: t("team.subtitle") }}
      main={
        changesAll
          ? {
              icon: "user-plus",
              label: t("team.invite"),
              onPress: () => setInviting({}),
            }
          : undefined
      }
    >
      <Failed error={error} />
      <Fetched query={team} placeholder={<SkeletonList />}>
        {({ people, invitations }) => (
          <>
            <Panel style={{ gap: 0, paddingVertical: 4 }}>
              {people.map((person, index) => (
                <View
                  key={person.id}
                  style={{
                    flexDirection: "row",
                    flexWrap: "wrap",
                    alignItems: "center",
                    gap: 12,
                    paddingVertical: 12,
                    borderTopWidth: index ? 1 : 0,
                    borderColor: theme.edge,
                  }}
                >
                  <Avatar name={person.name} size={40} />
                  <View style={{ flex: 1, minWidth: 150 }}>
                    <Text kind="strong">{person.name}</Text>
                    <Text kind="small" tone="muted">
                      {person.email}
                    </Text>
                    <Text kind="small" tone="muted">
                      {t("team.since", {
                        joined: fullDay(today(new Date(person.joined_at))),
                        seen: dateAndTime(person.seen_at),
                      })}
                    </Text>
                  </View>
                  {isAdmin && person.id !== me?.id ? (
                    <View style={{ minWidth: 190 }}>
                      <RoleSelect
                        value={
                          change.isPending && change.variables.id === person.id
                            ? change.variables.role
                            : (person.role as Given)
                        }
                        roles={["admin", "manager", "staff"]}
                        onChange={(role) =>
                          change.mutate({ id: person.id, role })
                        }
                      />
                    </View>
                  ) : (
                    <Text tone="muted">{t(`roles.${person.role}`)}</Text>
                  )}
                  {canTouch(person.role) && person.id !== me?.id && (
                    <Button
                      iconOnly
                      icon="user-minus"
                      label={t("team.remove", { name: person.name })}
                      onPress={() => setRemoving(person)}
                    />
                  )}
                </View>
              ))}
            </Panel>
            {invitations.length > 0 && (
              <Panel>
                <Text kind="heading">{t("team.waiting")}</Text>
                {invitations.map((one) => (
                  <Row key={one.id}>
                    <View style={{ flex: 1 }}>
                      <Text numberOfLines={1}>{one.email}</Text>
                      <Text kind="small" tone="muted">
                        {t("team.until", {
                          role: t(`roles.${one.role}`),
                          date: fullDay(one.expires_at.slice(0, 10)),
                        })}
                      </Text>
                    </View>
                    {canTouch(one.role) && (
                      <Button
                        iconOnly
                        icon="share-2"
                        label={t("team.again", { email: one.email })}
                        onPress={() =>
                          setInviting({
                            email: one.email,
                            role: one.role as Given,
                          })
                        }
                      />
                    )}
                    {canTouch(one.role) && (
                      <Button
                        iconOnly
                        icon="x"
                        label={t("team.cancel", { email: one.email })}
                        onPress={() => cancel.mutate(one.id)}
                      />
                    )}
                  </Row>
                ))}
              </Panel>
            )}
          </>
        )}
      </Fetched>
      {inviting && (
        <InviteSheet
          again={inviting}
          onClose={() => {
            setInviting(null);
            if (asked) router.setParams({ invite: undefined });
          }}
        />
      )}
      <ConfirmSheet
        open={!!removing}
        title={t("team.remove", { name: removing?.name })}
        message={t("team.removeText")}
        action={t("common.remove")}
        busy={remove.isPending}
        onConfirm={() =>
          remove.mutate(removing!.id, { onSettled: () => setRemoving(null) })
        }
        onClose={() => setRemoving(null)}
      />
    </Screen>
  );
}

function RoleSelect({
  value,
  roles,
  onChange,
  label,
}: {
  value: Given;
  roles: Given[];
  onChange: (role: Given) => void;
  label?: string;
}) {
  const { t } = useTranslation();
  return (
    <Select
      label={label ?? t("team.access")}
      tip={{
        title: t("team.access"),
        // What each one can do, to choose without having to try
        text: roles
          .map((role) => `${t(`roles.${role}`)}: ${t(`roles.${role}Text`)}`)
          .join("\n\n"),
      }}
      options={roles.map((role) => ({
        value: role,
        label: t(`roles.${role}`),
      }))}
      value={value}
      onChange={onChange}
    />
  );
}

function InviteSheet({
  again,
  onClose,
}: {
  again: Again;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const company = useCompany();
  const [email, setEmail] = useState(again.email ?? "");
  const [role, setRole] = useState<Given>(again.role ?? "staff");
  const invite = useChange<{ email: string; role: Given }, Invited>((body) => [
    "invitations",
    { body },
  ]);
  const [shows, setShows] = useState(false);
  const isEmail = /^\S+@\S+\.\S+$/.test(email.trim());
  const done = invite.data;
  const { mutate } = invite;
  useEffect(() => {
    if (again.email && again.role) {
      mutate({ email: again.email, role: again.role });
    }
  }, [again, mutate]);
  if (again.email && !done && !invite.error) {
    return (
      <Sheet open title={t("team.invite")} onClose={onClose}>
        <Loading label={t("common.loading")} />
      </Sheet>
    );
  }
  return (
    <Sheet open title={t("team.invite")} onClose={onClose}>
      {done ? (
        <>
          <Text>
            {t(done.emailed ? "team.emailed" : "team.sendLink", {
              email: done.email,
            })}
          </Text>
          <Field
            name={t("team.link")}
            value={done.link}
            editable={false}
            selectTextOnFocus
          />
          <Row>
            <CopyButton text={done.link} label={t("common.copyLink")} />
            <View style={{ flex: 1 }}>
              <ShareButton
                kind="main"
                link={done.link}
                text={t("team.shareText", { company: company.name })}
                label={t("team.share")}
              />
            </View>
          </Row>
          <Text kind="small" tone="muted">
            {t("team.linkText", { email: done.email })}
          </Text>
        </>
      ) : (
        <>
          <Field
            label={t("common.email")}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
            error={
              shows && !isEmail
                ? sayError(email.trim() ? "BAD_EMAIL" : "MISSING")
                : undefined
            }
          />
          <RoleSelect
            label={t("team.access")}
            value={role}
            roles={isAdmin ? ["staff", "manager", "admin"] : ["staff"]}
            onChange={setRole}
          />
          <Failed error={invite.error} />
          <Button
            kind="main"
            roomy
            label={t("team.invite")}
            busy={invite.isPending}
            onPress={() => {
              setShows(true);
              if (isEmail) invite.mutate({ email: email.trim(), role });
              else showFirstProblem();
            }}
          />
        </>
      )}
    </Sheet>
  );
}
