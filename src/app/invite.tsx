import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { ConfirmEmail } from "@/components/ConfirmEmail";
import { Button, Notice, Text } from "@/components/ui";
import { useCompanies } from "@/lib/company";
import { takeLinkToken } from "@/lib/link-token";
import { useMe } from "@/lib/me";
import { returnTo } from "@/lib/return-to";
import { useSession } from "@/lib/session";

/** The link of an invitation, which came by email or by a chat. */
export default function Invite() {
  const { t } = useTranslation();
  const [token] = useState(() => takeLinkToken());
  const session = useSession();
  const { open } = useCompanies();
  const me = useMe();
  const queries = useQueryClient();
  const accept = useMutation({
    mutationFn: () =>
      session.request<{ company_id: string }>("/invitations/accept", {
        body: { token },
      }),
    onSuccess: async ({ company_id }) => {
      await queries.invalidateQueries({ queryKey: ["me"] });
      open(company_id);
      router.replace("/");
    },
  });
  useEffect(() => {
    if (session.token === null) returnTo.save("/invite", null);
  }, [session.token]);
  if (session.token === undefined) return null;
  if (session.token === null) return <Redirect href="/login" />;
  if (me.data?.must_confirm_email) return <ConfirmEmail user={me.data} />;
  return (
    <AuthScreen title={t("invite.title")}>
      <Text>{t("invite.text", { email: me.data?.email ?? "" })}</Text>
      {!token && <Notice>{t("auth.incompleteLink")}</Notice>}
      {accept.error && (
        <>
          <Notice>{accept.error.message}</Notice>
          <Button label={t("invite.other")} onPress={session.logout} />
        </>
      )}
      <Button
        kind="main"
        roomy
        label={t("invite.accept")}
        disabled={!token}
        busy={accept.isPending}
        onPress={() => accept.mutate()}
      />
    </AuthScreen>
  );
}
