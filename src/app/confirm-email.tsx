import { useTranslation } from "react-i18next";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { OnlyWithEmails } from "@/components/auth/OnlyWithEmails";
import { Button, Loading, Notice, Text } from "@/components/ui";
import { call } from "@/lib/api";
import { takeLinkToken } from "@/lib/link-token";
import { useSession } from "@/lib/session";

export default function ConfirmEmail() {
  return (
    <OnlyWithEmails>
      <Page />
    </OnlyWithEmails>
  );
}

function Page() {
  const { t } = useTranslation();
  const [token] = useState(takeLinkToken);
  const session = useSession();
  const queryClient = useQueryClient();
  // A query and not a mutation, so it runs by itself and only once for each link
  const confirm = useQuery({
    queryKey: ["confirmEmail", token],
    enabled: !!token,
    retry: false,
    staleTime: Infinity,
    gcTime: Infinity,
    queryFn: async () => {
      await call("/auth/email-confirmation/confirm", { body: { token } });
      // The one that is on its way was asked before this, and would be kept
      await queryClient.cancelQueries({ queryKey: ["me"] });
      await queryClient.invalidateQueries({ queryKey: ["me"] });
      return true;
    },
  });
  const problem = token ? confirm.error?.message : t("auth.incompleteLink");

  return (
    <AuthScreen title={t("auth.confirmYour")}>
      {!problem && !confirm.data ? (
        <Loading label={t("auth.confirming")} />
      ) : (
        <>
          {problem ? (
            <>
              <Notice>{problem}</Notice>
              <Text>{t("auth.getAnotherAfter")}</Text>
            </>
          ) : (
            <Text>{t("auth.confirmed")}</Text>
          )}
          <Button
            kind="main"
            roomy
            label={session.token ? t("auth.openApp") : t("auth.logIn")}
            onPress={() => router.replace(session.token ? "/" : "/login")}
          />
        </>
      )}
    </AuthScreen>
  );
}
