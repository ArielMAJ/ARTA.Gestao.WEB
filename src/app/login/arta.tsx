import { useMutation, useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AuthScreen,
  PasswordField,
  TextLink,
} from "@/components/auth/AuthScreen";
import { Button, Loading, Notice } from "@/components/ui";
import { call } from "@/lib/api";
import { goToArta, takeArtaReturn } from "@/lib/arta";
import { useLoginMethods } from "@/lib/login-methods";
import { useSomeHave } from "@/lib/me";
import { NAMES } from "@/lib/providers";
import { useSession } from "@/lib/session";
import { Failed } from "@/components/Toasts";

interface Answer {
  access_token: string | null;
  ticket: string | null;
  email: string | null;
  is_email_sent: boolean | null;
}

/** Where ARTA, Google, Apple and GitHub come back to. */
export default function BackFromArta() {
  const { t } = useTranslation();
  const [{ provider, isNew, given, gaveUp, failed, connecting }] =
    useState(takeArtaReturn);
  const who = NAMES[provider];
  const { token, account, enter } = useSession();
  const [password, setPassword] = useState("");
  const sendsEmails = useSomeHave("emails");
  const methods = useLoginMethods();

  // Logging in forgets what was asked before, and the code would be sent again
  const [isIn, setIsIn] = useState(false);
  const finish = useCallback(
    async (login: string, emailSent?: boolean | null) => {
      setIsIn(true);
      await enter(login, emailSent);
      // The login page knows where the person was
      router.replace(connecting === null ? "/login" : "/account");
    },
    [connecting, enter]
  );

  const isRead = token !== undefined;
  // Someone else logged in here in the meantime
  const isOther =
    !isIn && connecting !== null && isRead && account !== connecting;
  // A query and not a mutation, so it runs by itself and only once for each code
  const opening = useQuery({
    queryKey: ["openWithArta", given?.code],
    enabled: !!given && isRead && !isOther && !isIn,
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: async () => {
      const answer = await call<Answer>(
        "/auth/arta",
        { body: given },
        connecting === null ? null : token
      );
      if (answer.access_token) {
        await finish(answer.access_token, answer.is_email_sent);
      }
      return answer;
    },
  });
  const joining = useMutation({
    mutationFn: async () => {
      const { access_token } = await call<{ access_token: string }>(
        "/auth/arta/connect",
        { body: { ticket: opening.data?.ticket, password } }
      );
      await finish(access_token);
    },
  });

  // From the list of apps of ARTA, the person already chose how to log in
  const arta = methods?.arta;
  const isKnown = methods !== undefined;
  useEffect(() => {
    if (!isNew || !isRead || !isKnown) return;
    const toLogin = () => router.replace("/login");
    if (token || !arta) toLogin();
    else {
      goToArta("arta", arta, null, (address) =>
        window.location.replace(address)
      ).catch(toLogin);
    }
  }, [isNew, isRead, isKnown, token, arta]);

  const problem = gaveUp
    ? t("arta.gaveUp", { who })
    : failed
      ? t("arta.failed", { who })
      : (!given && !isNew) || isOther
        ? t("arta.beginAgain")
        : opening.error?.message;
  const back = () =>
    router.replace(connecting !== null && token ? "/account" : "/login");

  if (opening.data?.ticket) {
    const email = opening.data.email;
    const join = () => {
      if (password && !joining.isPending) joining.mutate();
    };
    return (
      <AuthScreen
        title={connecting === null ? t("arta.alreadyHere") : t("arta.isItYou")}
        subtitle={
          connecting === null
            ? t("arta.alreadyHereWhy", { who, email })
            : t("arta.isItYouWhy", { who, email })
        }
      >
        <PasswordField
          label={t("arta.passwordHere")}
          autoComplete="current-password"
          value={password}
          onChangeText={setPassword}
          onSubmitEditing={join}
        />
        <Failed error={joining.error} />
        <Button
          kind="main"
          roomy
          label={t("arta.connectBoth")}
          disabled={!password}
          busy={joining.isPending}
          onPress={join}
        />
        {sendsEmails && (
          <TextLink
            label={t("auth.forgot")}
            onPress={() => router.push("/forgot-password")}
          />
        )}
        <TextLink
          label={connecting === null ? t("auth.backToLogIn") : t("common.back")}
          onPress={back}
        />
      </AuthScreen>
    );
  }
  return (
    <AuthScreen title={t("arta.title", { who })}>
      {problem ? (
        <>
          <Notice tone={gaveUp ? "late" : undefined}>{problem}</Notice>
          <Button kind="main" roomy label={t("common.back")} onPress={back} />
        </>
      ) : (
        <Loading label={t("arta.opening")} />
      )}
    </AuthScreen>
  );
}
