import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ChangePassword } from "@/components/auth/ChangePassword";
import { ConnectedLogins } from "@/components/ConnectedLogins";
import { useAskPassword, useConnected } from "@/lib/connected";
import { Entry, useHasConnections } from "@/components/Places";
import { Preferences } from "@/components/Preferences";
import { Button, ConfirmSheet, Panel, Screen, Text } from "@/components/ui";
import { useCompanies } from "@/lib/company";
import { useDevices } from "@/lib/devices";
import { useFeature, useMe } from "@/lib/me";
import { useHasPasskeys } from "@/lib/passkeys";
import { useSession } from "@/lib/session";
import { Failed } from "@/components/Toasts";

export default function Account() {
  const { t } = useTranslation();
  const user = useMe().data!;
  const { request, logout } = useSession();
  const { company } = useCompanies();
  const queries = useQueryClient();
  const hasConnections = useHasConnections();
  const hasEmails = useFeature("emails");
  const hasPasskeys = useHasPasskeys();
  const devices = useDevices();
  const [isLeaving, setIsLeaving] = useState(false);
  // Who has none adds it with the other ways to log in, and doesn't change it
  const hasPassword = useConnected().data?.has_password !== false;
  const change = useAskPassword(user.email);
  const leave = useMutation({
    mutationFn: () =>
      request(`/companies/${company!.id}/team/${user.id}`, {
        method: "DELETE",
      }),
    onSuccess: () => queries.invalidateQueries({ queryKey: ["me"] }),
    onSettled: () => setIsLeaving(false),
  });
  return (
    <Screen narrow="panels" title={t("nav.account")}>
      <Panel>
        <Text kind="heading">{user.name}</Text>
        <Text tone="muted">{user.email}</Text>
        {hasPasskeys && hasPassword && <ChangePassword />}
        {!hasPasskeys && hasEmails && hasPassword && (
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
      {devices.isOn && (
        <Panel style={{ paddingVertical: 6 }}>
          <Entry
            href="/devices"
            icon="smartphone"
            name={t("devices.title")}
            text={t("devices.about")}
            fact={devices.data && String(devices.data.length)}
          />
        </Panel>
      )}
      {hasConnections && (
        <Panel style={{ paddingVertical: 6 }}>
          <Entry
            href="/connections"
            icon="link"
            name={t("nav.connections")}
            text={t("connections.about")}
          />
        </Panel>
      )}
      <Panel>
        <Text kind="heading">{t("preferences.title")}</Text>
        <Preferences />
      </Panel>
      {company && (
        <Panel>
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
