import { router } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { Loading, Notice, Text } from "@/components/ui";
import { call } from "@/lib/api";
import { useSession } from "@/lib/session";
import { forgetVisitCode, takeVisitCode } from "@/lib/visit";

let opening: { code: string; login: Promise<string> } | null = null;

/** The code works once, and React can make the page twice */
function loginOf(code: string): Promise<string> {
  if (opening?.code !== code) {
    const login = call<{ access_token: string }>("/auth/visit", {
      body: { code },
    }).then(({ access_token }) => access_token);
    opening = { code, login };
  }
  return opening.login;
}

/**
 * Where the backoffice opens the app as one of its users, and where this tab ends after
 * it. Whoever uses this browser goes on with their own login in the others.
 */
export default function Visit() {
  const { t } = useTranslation();
  const [code] = useState(takeVisitCode);
  const [error, setError] = useState<Error | null>(null);
  const { token, enterVisit } = useSession();
  // Or the login of this browser would come after, over this one
  const isRead = token !== undefined;
  useEffect(() => {
    if (!code || !isRead) return;
    let isHere = true;
    loginOf(code).then(
      async (login) => {
        if (!isHere) return;
        await enterVisit(login);
        forgetVisitCode();
        router.replace("/");
      },
      (problem: Error) => isHere && setError(problem)
    );
    return () => {
      isHere = false;
    };
  }, [code, isRead, enterVisit]);
  if (code && !error) {
    return (
      <AuthScreen title={t("visit.title")}>
        <Loading label={t("visit.opening")} />
      </AuthScreen>
    );
  }
  return (
    <AuthScreen title={t(error ? "visit.title" : "visit.over")}>
      {error && <Notice>{error.message}</Notice>}
      <Text tone="muted">{t(error ? "visit.again" : "visit.close")}</Text>
    </AuthScreen>
  );
}
