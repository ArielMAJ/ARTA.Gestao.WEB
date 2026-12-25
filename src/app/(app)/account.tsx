import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ConnectedLogins } from "@/components/ConnectedLogins";
import { Preferences } from "@/components/Preferences";
import { Button, ConfirmSheet, Panel, Screen, Text } from "@/components/ui";
import { useCompanies } from "@/lib/company";
import { useFeature, useMe } from "@/lib/me";
import { call } from "@/lib/api";
import { useSession } from "@/lib/session";
import { toast } from "@/lib/toasts";
import { Failed } from "@/components/Toasts";

export default function Account() {
  const { t } = useTranslation();
  const user = useMe().data!;
  const { request, logout } = useSession();
  const { company, visit } = useCompanies();
  const queries = useQueryClient();
  const hasEmails = useFeature("emails");
  const [isLeaving, setIsLeaving] = useState(false);
  const isMember = company && company.role !== "platform";
  const change = useMutation({
    mutationFn: () =>
      call("/auth/password-reset", { body: { email: user.email } }),
    onSuccess: () =>
      toast.show(t("auth.linkOnWay", { email: user.email }), "info"),
  });
  const leave = useMutation({
    mutationFn: () =>
      request(`/companies/${company!.id}/team/${user.id}`, {
        method: "DELETE",
      }),
    onSuccess: () => {
      visit(null);
      return queries.invalidateQueries({ queryKey: ["me"] });
    },
    onSettled: () => setIsLeaving(false),
  });
  return (
    <Screen title={t("nav.account")}>
      <Panel style={{ maxWidth: 560 }}>
        <Text kind="heading">{user.name}</Text>
        <Text tone="muted">{user.email}</Text>
        {hasEmails && (
          <Button
            icon="key"
            label={t("account.changePassword")}
            busy={change.isPending}
            onPress={() => change.mutate()}
          />
        )}
        <Failed error={change.error} />
        <Button icon="log-out" label={t("nav.logOut")} onPress={logout} />
      </Panel>
      <ConnectedLogins />
      <Panel style={{ maxWidth: 560 }}>
        <Text kind="heading">{t("preferences.title")}</Text>
        <Preferences />
      </Panel>
      {isMember && (
        <Panel style={{ maxWidth: 560 }}>
          <Text kind="heading">{company.name}</Text>
          <Text tone="muted">
            {t(`roles.${company.role}Text` as "roles.staffText")}
          </Text>
          <Failed error={leave.error} />
          <Button
            kind="danger"
            label={t("account.leave")}
            onPress={() => setIsLeaving(true)}
          />
        </Panel>
      )}
      <ConfirmSheet
        open={isLeaving}
        title={t("account.leave")}
        message={t("account.leaveText", { company: company?.name })}
        action={t("account.leave")}
        busy={leave.isPending}
        onConfirm={() => leave.mutate()}
        onClose={() => setIsLeaving(false)}
      />
    </Screen>
  );
}
