import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ApiError } from "@/lib/api";
import { emailWait, useEmailWait } from "@/lib/email-wait";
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
  const { request, logout, account, emailSent, setEmailSent } = useSession();
  const me = useMe();
  const wait = useEmailWait("confirm", account);
  const send = useMutation({
    mutationFn: () => request("/auth/email-confirmation", { method: "POST" }),
    onSuccess: () => {
      setEmailSent(true);
      emailWait.start("confirm", account);
      toast.show(t("auth.sentAgain"), "info");
    },
    onError: (error) => {
      emailWait.learn("confirm", account, error);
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
        wait={wait}
        busy={send.isPending}
        onPress={() => send.mutate()}
      />
      <TextLink label={t("nav.logOut")} onPress={logout} />
    </AuthScreen>
  );
}
