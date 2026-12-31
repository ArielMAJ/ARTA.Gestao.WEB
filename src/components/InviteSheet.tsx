import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { sayError } from "@/lib/api";
import { useCompany, useRights } from "@/lib/company";
import { useChange } from "@/lib/data";
import { showFirstProblem } from "@/lib/in-sight";
import { CopyButton, ShareButton } from "./CopyLink";
import { type Given, RoleSelect } from "./RoleSelect";
import { Failed } from "./Toasts";
import { Button, Field, Loading, Row, Sheet, Text } from "./ui";

interface Invited {
  link: string;
  emailed: boolean;
  email: string;
}

/** Someone who was already invited gets another link */
export interface Again {
  email?: string;
  role?: Given;
}

const NEW: Again = {};

/** Brings someone to the company that is open, from the menu or from its team. */
export function InviteSheet({
  again = NEW,
  onClose,
}: {
  again?: Again;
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
      <Sheet open title={t("team.invitePeople")} onClose={onClose}>
        <Loading label={t("common.loading")} />
      </Sheet>
    );
  }
  return (
    <Sheet open title={t("team.invitePeople")} onClose={onClose}>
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
