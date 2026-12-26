import { useTranslation } from "react-i18next";
import { useMutation } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Reveal } from "@/components/motion";
import { Failed } from "@/components/Toasts";
import { Button, Notice, Text } from "@/components/ui";
import { call } from "@/lib/api";
import type { Pending } from "@/lib/arta";
import { emailWait, useEmailWait } from "@/lib/email-wait";
import { useLoginMethods } from "@/lib/login-methods";
import { useSomeHave } from "@/lib/me";
import { NAMES, PROVIDERS } from "@/lib/providers";
import { toast } from "@/lib/toasts";
import {
  AuthField,
  AuthScreen,
  FORM_GAP,
  PasswordField,
  TextLink,
} from "./AuthScreen";
import { ProviderButton } from "./ProviderButton";

/**
 * An account here has the same email as the login that was used. Before connecting both,
 * the person shows that it is theirs, in any of the ways that it has.
 */
export function ProveIt({
  pending,
  connecting,
  problem,
  onDone,
  onBack,
}: {
  pending: Pending;
  /** The account that asked to be connected, or null when it was to log in */
  connecting: string | null;
  /** What went wrong with another login, which can be tried again */
  problem?: string;
  onDone: (token: string) => Promise<void>;
  onBack: () => void;
}) {
  const { t } = useTranslation();
  const { ticket, email, ways, provider } = pending;
  const who = NAMES[provider];
  const options = useLoginMethods();
  const sendsEmails = useSomeHave("emails");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [isSent, setIsSent] = useState(false);

  const joining = useMutation({
    mutationFn: async (
      proof: { password: string } | { email_code: string }
    ) => {
      const { access_token } = await call<{ access_token: string }>(
        "/auth/arta/connect",
        { body: { ticket, ...proof } }
      );
      await onDone(access_token);
    },
  });
  const wait = useEmailWait("code", email);
  const sending = useMutation({
    mutationFn: () => call("/auth/arta/code", { body: { ticket } }),
    onSuccess: () => {
      setIsSent(true);
      emailWait.start("code", email);
      setCode("");
      toast.show(t("arta.codeSent", { email }), "info");
    },
    onError: (error) => emailWait.learn("code", email, error),
  });

  const others = PROVIDERS.filter(
    (one) => ways.includes(one) && options?.[one]
  );
  const withPassword = ways.includes("password");
  const withEmail = ways.includes("email");
  const digits = code.replace(/\D/g, "");
  const join = (proof: { password: string } | { email_code: string }) => {
    if (!joining.isPending) joining.mutate(proof);
  };

  return (
    <AuthScreen
      title={connecting === null ? t("arta.alreadyHere") : t("arta.isItYou")}
      subtitle={t(
        connecting === null ? "arta.alreadyHereWhy" : "arta.isItYouWhy",
        { who, email }
      )}
    >
      {problem && <Notice tone="late">{problem}</Notice>}
      {!isSent &&
        others.map((one) => (
          <ProviderButton
            key={one}
            provider={one}
            login={options![one]!}
            label={t("arta.continue", { who: NAMES[one] })}
            roomy
            connecting={connecting}
            pending={pending}
          />
        ))}
      {!isSent && others.length > 0 && (withPassword || withEmail) && (
        <Text tone="muted" style={{ textAlign: "center" }}>
          {t("arta.or")}
        </Text>
      )}
      <Reveal open={withPassword && !isSent} gap={FORM_GAP}>
        <View style={{ gap: FORM_GAP }}>
          <PasswordField
            label={t("arta.passwordHere")}
            autoComplete="current-password"
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={() => password && join({ password })}
          />
          <Button
            kind="main"
            roomy
            label={t("arta.connectBoth")}
            disabled={!password}
            busy={joining.isPending}
            onPress={() => join({ password })}
          />
        </View>
      </Reveal>
      <Reveal open={isSent} gap={FORM_GAP}>
        <View style={{ gap: FORM_GAP }}>
          <AuthField
            label={t("arta.code")}
            hint={t("arta.codeHint", { email })}
            autoComplete="one-time-code"
            inputMode="numeric"
            maxLength={12}
            value={code}
            onChangeText={setCode}
            onSubmitEditing={() => digits && join({ email_code: digits })}
          />
          <Button
            kind="main"
            roomy
            label={t("arta.connectBoth")}
            disabled={!digits}
            busy={joining.isPending}
            onPress={() => join({ email_code: digits })}
          />
          <TextLink
            label={t("arta.otherWay")}
            onPress={() => setIsSent(false)}
          />
        </View>
      </Reveal>
      <Failed error={joining.error} />
      <Failed error={sending.error} />
      {withEmail && (
        <Button
          roomy
          kind={!isSent && !withPassword && !others.length ? "main" : undefined}
          label={isSent ? t("auth.sendAgain") : t("arta.sendCode")}
          wait={wait}
          busy={sending.isPending}
          onPress={() => sending.mutate()}
        />
      )}
      {withPassword && !isSent && sendsEmails && (
        <TextLink
          label={t("auth.forgot")}
          onPress={() => router.push("/forgot-password")}
        />
      )}
      <TextLink
        label={connecting === null ? t("auth.backToLogIn") : t("common.back")}
        onPress={onBack}
      />
    </AuthScreen>
  );
}
