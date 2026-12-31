import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Failed } from "@/components/Toasts";
import { Button, Sheet } from "@/components/ui";
import { useMe } from "@/lib/me";
import { isToConfirm } from "@/lib/passkeys";
import { isGoodPassword } from "@/lib/password";
import { useSession } from "@/lib/session";
import { toast } from "@/lib/toasts";
import { PasswordField } from "./AuthScreen";
import { ConfirmIt } from "./ConfirmIt";
import { PasswordRules } from "./PasswordRules";

/** Without waiting for a link by email: the person shows who they are, and chooses it. */
export function ChangePassword() {
  const { t } = useTranslation();
  const { request, enter } = useSession();
  const { email } = useMe().data!;
  const [step, setStep] = useState<"confirm" | "choose" | null>(null);
  const [password, setPassword] = useState("");
  const good = isGoodPassword(password);
  const close = () => {
    setStep(null);
    setPassword("");
    change.reset();
  };
  const begin = useMutation({
    mutationFn: () => request<{ is_confirmed: boolean }>("/auth/confirmation"),
    onSuccess: ({ is_confirmed }) =>
      setStep(is_confirmed ? "choose" : "confirm"),
  });
  const change = useMutation({
    mutationFn: async () => {
      const { access_token } = await request<{ access_token: string }>(
        "/auth/password",
        { body: { password } }
      );
      // Every other login ended, also the one that was here
      await enter(access_token);
    },
    onSuccess: () => {
      close();
      toast.show(t("passkeys.passwordChanged"), "info");
    },
    onError: (error) => isToConfirm(error) && setStep("confirm"),
  });
  const submit = () => {
    if (good && !change.isPending) change.mutate();
  };
  return (
    <>
      <Button
        icon="key"
        label={t("account.changePassword")}
        busy={begin.isPending}
        onPress={() => begin.mutate()}
      />
      <Failed error={begin.error} />
      <ConfirmIt
        open={step === "confirm"}
        why={t("passkeys.toChangePassword", { email })}
        onDone={() => setStep("choose")}
        onClose={close}
      />
      <Sheet
        open={step === "choose"}
        title={t("account.changePassword")}
        onClose={close}
      >
        <PasswordField
          label={t("auth.newPassword")}
          autoComplete="new-password"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={submit}
        />
        <PasswordRules password={password} />
        <Failed error={isToConfirm(change.error) ? null : change.error} />
        <Button
          kind="main"
          roomy
          label={t("auth.changePassword")}
          disabled={!good}
          busy={change.isPending}
          onPress={submit}
        />
      </Sheet>
    </>
  );
}
