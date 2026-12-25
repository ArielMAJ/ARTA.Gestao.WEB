import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { useMe } from "@/lib/me";
import { useSession } from "@/lib/session";
import { toast } from "@/lib/toasts";
import type { Me } from "@/lib/types";
import { AuthScreen, TextLink } from "./auth/AuthScreen";
import { Button, Text } from "./ui";
import { Failed } from "./Toasts";

/** Nothing opens before the link of the email, while the emails are on. */
export function ConfirmEmail({ user }: { user: Me }) {
  const { t } = useTranslation();
  const { request, logout } = useSession();
  const me = useMe();
  const send = useMutation({
    mutationFn: () => request("/auth/email-confirmation", { method: "POST" }),
    onSuccess: () => toast.show(t("auth.sentAgain"), "info"),
  });
  return (
    <AuthScreen title={t("auth.confirmYour")}>
      <Text>{t("auth.confirmText", { email: user.email })}</Text>
      <Failed error={send.error} />
      <Button
        kind="main"
        roomy
        label={t("auth.iConfirmed")}
        busy={me.isFetching}
        onPress={() => me.refetch()}
      />
      <Button
        label={t("auth.sendAgain")}
        busy={send.isPending}
        onPress={() => send.mutate()}
      />
      <TextLink label={t("nav.logOut")} onPress={logout} />
    </AuthScreen>
  );
}
