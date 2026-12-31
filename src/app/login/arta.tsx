import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
  AskForAccount,
  canAskForAccount,
} from "@/components/auth/AskForAccount";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { ProveIt } from "@/components/auth/ProveIt";
import { Button, Loading, Notice } from "@/components/ui";
import { call } from "@/lib/api";
import { goToArta, type Pending, takeArtaReturn } from "@/lib/arta";
import { useLoginMethods } from "@/lib/login-methods";
import { offer } from "@/lib/passkeys";
import { NAMES } from "@/lib/providers";
import { useSession } from "@/lib/session";
import { toast } from "@/lib/toasts";

interface Answer {
  access_token: string | null;
  ticket: string | null;
  email: string | null;
  ways?: string[];
  is_email_sent: boolean | null;
}

/** Where ARTA, Google, Apple and GitHub come back to. */
export default function BackFromArta() {
  const { t } = useTranslation();
  const [{ provider, isNew, given, gaveUp, failed, connecting, pending }] =
    useState(takeArtaReturn);
  const who = NAMES[provider];
  const { token, account, enter } = useSession();
  const methods = useLoginMethods();

  // Logging in forgets what was asked before, and the code would be sent again
  const [isIn, setIsIn] = useState(false);
  const finish = useCallback(
    async (login: string, emailSent?: boolean | null) => {
      setIsIn(true);
      if (connecting === null) offer.loggedIn();
      await enter(login, emailSent);
      // The one that was waiting, when another login showed that the account is theirs
      const joined = NAMES[pending?.provider ?? provider];
      if (connecting !== null || pending)
        toast.show(t("arta.connected", { who: joined }), "info");
      // The login page knows where the person was
      router.replace(connecting === null ? "/login" : "/account");
    },
    [connecting, enter, pending, provider, t]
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
      if (pending) {
        const { access_token } = await call<{ access_token: string }>(
          "/auth/arta/connect",
          { body: { ticket: pending.ticket, login: given } }
        );
        await finish(access_token);
        return null;
      }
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

  const found = opening.data;
  const waiting: Pending | null = found?.ticket
    ? {
        ticket: found.ticket,
        email: found.email ?? "",
        ways: found.ways ?? ["password"],
        provider,
      }
    : pending;
  // Back from the other login, and it didn't show that the account is theirs
  if (waiting && !isOther && (waiting !== pending || problem)) {
    return (
      <ProveIt
        pending={waiting}
        connecting={connecting}
        problem={problem}
        onDone={finish}
        onBack={back}
      />
    );
  }
  return (
    <AuthScreen title={t("arta.title", { who })}>
      {problem ? (
        <>
          <Notice tone={gaveUp ? "late" : undefined}>{problem}</Notice>
          {canAskForAccount(opening.error) && <AskForAccount />}
          <Button kind="main" roomy label={t("common.back")} onPress={back} />
        </>
      ) : (
        <Loading label={t("arta.opening")} />
      )}
    </AuthScreen>
  );
}
