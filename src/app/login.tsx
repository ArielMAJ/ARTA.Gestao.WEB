import { useTranslation } from "react-i18next";
import { Href, Redirect, router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import {
  FORM_GAP,
  AuthField,
  AuthScreen,
  PasswordField,
  TextLink,
} from "@/components/auth/AuthScreen";
import {
  AskForAccount,
  canAskForAccount,
} from "@/components/auth/AskForAccount";
import { KeyButton } from "@/components/auth/KeyButton";
import { ModeSwitch, type Mode } from "@/components/auth/ModeSwitch";
import { PasswordRules } from "@/components/auth/PasswordRules";
import { ProviderButton } from "@/components/auth/ProviderButton";
import { Reveal } from "@/components/motion";
import { Button, Notice, Text } from "@/components/ui";
import { ApiError } from "@/lib/api";
import { useLoginMethods, useProviders } from "@/lib/login-methods";
import { useSomeHave } from "@/lib/me";
import { deviceKey } from "@/lib/device-key";
import { offer, useCanLogInWithKey, useLogInWithKey } from "@/lib/passkeys";
import { isGoodPassword } from "@/lib/password";
import { NAMES } from "@/lib/providers";
import { returnTo } from "@/lib/return-to";
import { useSession } from "@/lib/session";
import { toast } from "@/lib/toasts";
import { Failed } from "@/components/Toasts";

function GoBack({ account }: { account: string | null }) {
  const [page] = useState(() => returnTo.read(account));
  useEffect(returnTo.clear, []);
  return <Redirect href={page as Href} />;
}

export default function Login() {
  const { t } = useTranslation();
  const session = useSession();
  const [mode, setMode] = useState<Mode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  const sendsEmails = useSomeHave("emails");
  const methods = useLoginMethods();
  const providers = useProviders();
  const hasOthers = providers.length > 0;
  const canUseKey = useCanLogInWithKey();
  const withKey = useLogInWithKey();
  // Until it is known, it is what there almost always is
  const withPassword = !hasOthers || !!methods?.password;
  const canRegister = methods?.registration !== "nobody";
  const registering = mode === "register" && canRegister;
  // It opens an account that exists, and doesn't create one
  const hasKey = canUseKey && !registering;
  const isFull = registering && methods?.registration === "full";
  const isByInvitation = registering && methods?.registration === "list";

  const { ended } = session;
  useEffect(() => {
    if (!ended) return;
    const why = ended === "elsewhere" ? "auth.elsewhere" : "auth.expired";
    toast.show(t(why), "late");
    // Only when it ends, and not again when the language changes
  }, [ended]);

  if (session.token) return <GoBack account={session.account} />;

  const incomplete =
    !email.trim() ||
    !password ||
    (registering && (!/\S\s+\S/.test(name) || !isGoodPassword(password)));

  const submit = async () => {
    if (incomplete || busy) return;
    setBusy(true);
    setError(null);
    try {
      if (registering) await session.register(name, email, password);
      else {
        offer.loggedIn();
        await session.login(email, password);
      }
    } catch (problem) {
      if (problem instanceof ApiError && problem.code === "ACCOUNT_CREATED") {
        setMode("login");
      }
      setError(problem as Error);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthScreen
      title={registering ? t("auth.createYour") : t("auth.welcomeBack")}
    >
      <Reveal open={withPassword} gap={FORM_GAP}>
        <View style={{ gap: FORM_GAP }}>
          <Reveal open={canRegister} gap={FORM_GAP}>
            <ModeSwitch
              mode={mode}
              onChange={(next) => {
                setMode(next);
                setError(null);
              }}
            />
          </Reveal>
          <Reveal open={registering} gap={FORM_GAP}>
            <AuthField
              label={t("auth.name")}
              hint={
                name.trim() && !/\S\s+\S/.test(name)
                  ? t("auth.addSurname")
                  : undefined
              }
              autoComplete="name"
              value={name}
              onChangeText={setName}
            />
          </Reveal>
          <AuthField
            label={t("common.email")}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
          <PasswordField
            label={t("common.password")}
            autoComplete={registering ? "new-password" : "current-password"}
            value={password}
            onChangeText={setPassword}
            onSubmitEditing={submit}
          />
          <Reveal open={registering} gap={FORM_GAP}>
            <PasswordRules password={password} />
          </Reveal>
          <Reveal open={isFull} gap={FORM_GAP}>
            <Notice tone="late">{t("auth.full")}</Notice>
          </Reveal>
          <Reveal open={isByInvitation} gap={FORM_GAP}>
            <Notice tone="late">{t("auth.invited")}</Notice>
          </Reveal>
        </View>
      </Reveal>
      <Failed error={error} />
      <Reveal open={withPassword} gap={FORM_GAP}>
        <Button
          kind="main"
          roomy
          label={registering ? t("auth.createAccount") : t("auth.logIn")}
          disabled={incomplete}
          busy={busy}
          onPress={submit}
        />
      </Reveal>
      <Failed error={withKey.error} />
      <Reveal open={hasOthers || hasKey} gap={FORM_GAP}>
        {(hasOthers || hasKey) && (
          <View style={{ gap: 10 }}>
            {withPassword && (
              <Text tone="muted" style={{ textAlign: "center" }}>
                {t("arta.or")}
              </Text>
            )}
            {hasKey && (
              <KeyButton
                roomy
                label={t(
                  `passkeys.logIn.${deviceKey.kind()}` as "passkeys.logIn.iphone"
                )}
                busy={withKey.isPending}
                onPress={() => withKey.mutate()}
              />
            )}
            {providers.map(({ provider, login }) => (
              <ProviderButton
                key={provider}
                roomy
                provider={provider}
                login={login}
                label={t("arta.continue", { who: NAMES[provider] })}
              />
            ))}
          </View>
        )}
      </Reveal>
      <Reveal
        open={withPassword && !registering && !!sendsEmails}
        gap={FORM_GAP}
      >
        <TextLink
          label={t("auth.forgot")}
          onPress={() => router.push("/forgot-password")}
        />
      </Reveal>
      <Reveal open={!canRegister} gap={FORM_GAP}>
        <Text tone="muted" style={{ textAlign: "center" }}>
          {t("auth.closed")}
        </Text>
      </Reveal>
      <Reveal open={isFull || canAskForAccount(error)} gap={FORM_GAP}>
        <AskForAccount />
      </Reveal>
    </AuthScreen>
  );
}
