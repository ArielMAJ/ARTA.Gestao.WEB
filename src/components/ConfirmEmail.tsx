import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/lib/api";
import { useMe } from "@/lib/me";
import { useSession } from "@/lib/session";
import { toast } from "@/lib/toasts";
import type { Me } from "@/lib/types";
import { AuthScreen, TextLink } from "./auth/AuthScreen";
import { Swap } from "./motion";
import { Button, Text } from "./ui";
import { Failed } from "./Toasts";

/** Nothing opens before the link of the email, while the emails are on. */
export function ConfirmEmail({ user }: { user: Me }) {
  const { t } = useTranslation();
  const { request, logout, emailSent, setEmailSent } = useSession();
  const me = useMe();
  const send = useMutation({
    mutationFn: () => request("/auth/email-confirmation", { method: "POST" }),
    onSuccess: () => {
      setEmailSent(true);
      toast.show(t("auth.sentAgain"), "info");
    },
    onError: (error) => {
      // Other problems, such as asking too much, say nothing about the last one
      if (error instanceof ApiError && error.code === "EMAIL_NOT_SENT") {
        setEmailSent(false);
      }
    },
  });
  const text = t(
    emailSent === null
      ? "auth.confirmToGoOn"
      : emailSent
        ? "auth.confirmText"
        : "auth.confirmUnsent",
    { email: user.email }
  );
  return (
    <AuthScreen title={t("auth.confirmYour")}>
      <Swap text={text}>{(shown) => <Text>{shown}</Text>}</Swap>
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
