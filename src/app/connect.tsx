import { useMutation, useQuery } from "@tanstack/react-query";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { AuthScreen } from "@/components/auth/AuthScreen";
import { Button, Loading, Notice, Select, Text, Toggle } from "@/components/ui";
import { useCompanies } from "@/lib/company";
import { takeLinkToken } from "@/lib/link-token";
import { useMe } from "@/lib/me";
import { returnTo } from "@/lib/return-to";
import { useSession } from "@/lib/session";
import { Failed } from "@/components/Toasts";

/** Another app, such as Claude, asks to use what a company has here. */
export default function Connect() {
  const { t } = useTranslation();
  const [secret] = useState(() => takeLinkToken("request"));
  const session = useSession();
  const me = useMe();
  const { company } = useCompanies();
  const [chosen, setChosen] = useState<string>();
  const [canWrite, setCanWrite] = useState(true);
  const id = chosen ?? company?.id;
  const asked = useQuery({
    queryKey: ["connect", secret],
    enabled: !!secret && !!session.token,
    retry: false,
    staleTime: Infinity,
    queryFn: () =>
      session.request<{ name: string; goes_to: string; can_write: boolean }>(
        "/connect",
        { body: { request: secret } }
      ),
  });
  const answer = useMutation({
    mutationFn: (yes: boolean) =>
      session.request<{ redirect: string }>(
        yes ? `/companies/${id}/connect` : "/connect/refuse",
        {
          body: yes
            ? {
                request: secret,
                can_write: canWrite && !!asked.data?.can_write,
              }
            : { request: secret },
        }
      ),
    onSuccess: ({ redirect }) => {
      if (Platform.OS === "web") window.location.assign(redirect);
    },
  });
  useEffect(() => {
    if (session.token === null) returnTo.save("/connect", null);
  }, [session.token]);
  if (session.token === undefined) return null;
  if (session.token === null) return <Redirect href="/login" />;
  const companies = me.data?.companies ?? [];
  const problem = !secret ? t("auth.incompleteLink") : asked.error?.message;
  return (
    <AuthScreen title={t("connect.title")}>
      <Failed error={answer.error} />
      {problem && <Notice>{problem}</Notice>}
      {!asked.data && !problem && <Loading label={t("common.loading")} />}
      {asked.data && !answer.isSuccess && (
        <>
          <Text>
            {t("connect.text", {
              name: asked.data.name,
              address: asked.data.goes_to,
            })}
          </Text>
          <Select
            label={t("connect.company")}
            options={companies.map(({ id, name }) => ({
              value: id,
              label: name,
            }))}
            value={id}
            onChange={setChosen}
          />
          {asked.data.can_write && (
            <Toggle
              label={t("connections.letWrite")}
              tip={{
                title: t("connections.letWrite"),
                text: t("connections.letWriteText"),
              }}
              value={canWrite}
              onChange={setCanWrite}
            />
          )}
          <Text kind="small" tone="muted">
            {t("connect.sees")}
          </Text>
          <Button
            kind="main"
            roomy
            label={t("connect.allow")}
            disabled={!id}
            busy={answer.isPending}
            onPress={() => answer.mutate(true)}
          />
          <Button
            label={t("connect.refuse")}
            disabled={answer.isPending}
            onPress={() => answer.mutate(false)}
          />
        </>
      )}
      {answer.isSuccess && <Notice tone="income">{t("connect.done")}</Notice>}
    </AuthScreen>
  );
}
