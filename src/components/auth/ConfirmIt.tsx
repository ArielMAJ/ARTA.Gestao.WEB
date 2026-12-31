import { useMutation, useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Failed } from "@/components/Toasts";
import { Button, Fetched, Notice, Sheet, Text } from "@/components/ui";
import { type Asked, deviceKey } from "@/lib/device-key";
import { emailWait, useEmailWait } from "@/lib/email-wait";
import { useMe } from "@/lib/me";
import { useSession } from "@/lib/session";
import { AuthField, PasswordField, TextLink } from "./AuthScreen";
import { KeyButton } from "./KeyButton";

type Way = "passkey" | "password" | "email";
type Proof =
  { password: string } | { email_code: string } | { passkey: object };

/** Before what would take the account from its owner, when the login isn't recent. */
export function ConfirmIt({
  open,
  why,
  onDone,
  onClose,
}: {
  open: boolean;
  /** Such as "To change the password of joana@..." */
  why: string;
  onDone: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { request } = useSession();
  const confirmation = useQuery({
    queryKey: ["confirmation"],
    enabled: open,
    gcTime: 0,
    queryFn: () => request<{ ways: Way[] }>("/auth/confirmation"),
  });
  return (
    <Sheet open={open} title={t("passkeys.isItYou")} onClose={onClose}>
      <Text tone="muted">{why}</Text>
      <Fetched query={confirmation}>
        {({ ways }) => (
          <Ways
            ways={ways.filter(
              (way) => way !== "passkey" || deviceKey.isPossible()
            )}
            onDone={onDone}
            onClose={onClose}
          />
        )}
      </Fetched>
    </Sheet>
  );
}

function Ways({
  ways,
  onDone,
  onClose,
}: {
  ways: Way[];
  onDone: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { request } = useSession();
  const { email } = useMe().data!;
  const isOnlyPassword = ways.length === 1 && ways[0] === "password";
  const [way, setWay] = useState<Way | null>(
    isOnlyPassword ? "password" : null
  );
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const digits = code.replace(/\D/g, "");

  const prove = (body: Proof) => request("/auth/confirmation", { body });
  const typed = useMutation({ mutationFn: prove, onSuccess: onDone });
  const withKey = useMutation({
    mutationFn: async () => {
      const asked = await request<Asked>("/auth/confirmation/options", {
        method: "POST",
      });
      const passkey = await deviceKey.use(asked);
      if (passkey) await prove({ passkey });
      return !!passkey;
    },
    onSuccess: (isDone) => isDone && onDone(),
  });
  const wait = useEmailWait("code", email);
  const sending = useMutation({
    mutationFn: () => request("/auth/confirmation/code", { method: "POST" }),
    onSuccess: () => {
      emailWait.start("code", email);
      setCode("");
      setWay("email");
    },
    onError: (error) => emailWait.learn("code", email, error),
  });
  const send = (proof: Proof) => {
    if (!typed.isPending) typed.mutate(proof);
  };
  const change = (next: Way | null) => {
    typed.reset();
    setWay(next);
  };

  if (!ways.length)
    return <Notice tone="late">{t("passkeys.logInAgain")}</Notice>;
  if (way === "password" || way === "email") {
    const isCode = way === "email";
    const isReady = isCode ? !!digits : !!password;
    const submit = () =>
      isReady && send(isCode ? { email_code: digits } : { password });
    return (
      <>
        {isCode ? (
          <AuthField
            label={t("arta.code")}
            hint={t("arta.codeHint", { email })}
            autoComplete="one-time-code"
            inputMode="numeric"
            maxLength={12}
            value={code}
            onChangeText={setCode}
            onSubmitEditing={submit}
          />
        ) : (
          <PasswordField
            label={t("common.password")}
            autoComplete="current-password"
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
          />
        )}
        <Failed error={typed.error ?? sending.error} />
        <Button
          kind="main"
          roomy
          label={t("passkeys.confirm")}
          disabled={!isReady}
          busy={typed.isPending}
          onPress={submit}
        />
        {isCode && (
          <Button
            roomy
            label={t("auth.sendAgain")}
            wait={wait}
            busy={sending.isPending}
            onPress={() => sending.mutate()}
          />
        )}
        {!isOnlyPassword && (
          <TextLink label={t("arta.otherWay")} onPress={() => change(null)} />
        )}
      </>
    );
  }
  const kindOf = (one: Way) => (ways[0] === one ? "main" : undefined);
  return (
    <>
      {ways.includes("passkey") && (
        <KeyButton
          roomy
          kind={kindOf("passkey")}
          label={t(
            `passkeys.confirmWith.${deviceKey.kind()}` as "passkeys.confirmWith.iphone"
          )}
          busy={withKey.isPending}
          onPress={() => withKey.mutate()}
        />
      )}
      {ways.includes("password") && (
        <Button
          roomy
          kind={kindOf("password")}
          icon="lock"
          label={t("passkeys.usePassword")}
          onPress={() => change("password")}
        />
      )}
      {ways.includes("email") && (
        <Button
          roomy
          kind={kindOf("email")}
          icon="mail"
          label={t("arta.sendCode")}
          wait={wait}
          busy={sending.isPending}
          onPress={() => sending.mutate()}
        />
      )}
      <Failed error={withKey.error ?? sending.error} />
      <TextLink label={t("common.cancel")} onPress={onClose} />
    </>
  );
}
