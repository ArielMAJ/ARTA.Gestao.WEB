import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { CopyButton } from "@/components/CopyLink";
import { SkeletonList } from "@/components/Marks";
import { Reveal } from "@/components/motion";
import {
  Avatar,
  Button,
  ConfirmSheet,
  Fetched,
  Field,
  Notice,
  Panel,
  Row,
  Screen,
  Select,
  Sheet,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { useChange, useTeam } from "@/lib/data";
import { fullDay } from "@/lib/dates";
import { useMe } from "@/lib/me";
import { useTheme } from "@/lib/theme";
import type { Role, TeamPerson } from "@/lib/types";

type Given = "admin" | "manager" | "staff";
interface Invited {
  link: string;
  emailed: boolean;
  email: string;
}

export default function Team() {
  const { t } = useTranslation();
  const theme = useTheme();
  const team = useTeam();
  const me = useMe().data;
  const { isAdmin, changesAll } = useRights();
  const [inviting, setInviting] = useState(false);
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
      subtitle={t("team.subtitle")}
      actions={
        changesAll && (
          <Button
            kind="main"
            icon="user-plus"
            label={t("team.invite")}
            onPress={() => setInviting(true)}
          />
        )
      }
    >
      <Reveal open={!!error} gap={14}>
        <Notice>{error?.message}</Notice>
      </Reveal>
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
                  </View>
                  {isAdmin && person.id !== me?.id ? (
                    <View style={{ minWidth: 190 }}>
                      <RoleSelect
                        value={person.role as Given}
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
      {inviting && <InviteSheet onClose={() => setInviting(false)} />}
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
      options={roles.map((role) => ({
        value: role,
        label: t(`roles.${role}`),
      }))}
      value={value}
      onChange={onChange}
    />
  );
}

function InviteSheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<Given>("staff");
  const invite = useChange<{ email: string; role: Given }, Invited>((body) => [
    "invitations",
    { body },
  ]);
  const done = invite.data;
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
          <CopyButton text={done.link} label={t("common.copyLink")} />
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
          />
          <RoleSelect
            label={t("team.access")}
            value={role}
            roles={isAdmin ? ["staff", "manager", "admin"] : ["staff"]}
            onChange={setRole}
          />
          <Text tone="muted">{t(`roles.${role}Text`)}</Text>
          <Reveal open={!!invite.error} gap={12}>
            <Notice>{invite.error?.message}</Notice>
          </Reveal>
          <Button
            kind="main"
            roomy
            label={t("team.invite")}
            disabled={!/^\S+@\S+\.\S+$/.test(email.trim())}
            busy={invite.isPending}
            onPress={() => invite.mutate({ email: email.trim(), role })}
          />
        </>
      )}
    </Sheet>
  );
}
