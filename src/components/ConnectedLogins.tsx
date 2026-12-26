import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import type { ArtaLogin } from "@/lib/arta";
import { useProviders } from "@/lib/login-methods";
import { NAMES, type Provider } from "@/lib/providers";
import { useSession } from "@/lib/session";
import { ProviderButton } from "./auth/ProviderButton";
import { Button, ConfirmSheet, Fetched, Panel, Row, Text } from "./ui";
import { Failed } from "./Toasts";

const KEY = ["connectedLogins"];

interface Connected {
  providers: Provider[];
  has_password: boolean;
}

/** The other ways to log in to this same account. Only where there are others. */
export function ConnectedLogins() {
  const { t } = useTranslation();
  const { request } = useSession();
  const providers = useProviders();
  const logins = useQuery({
    queryKey: KEY,
    enabled: providers.length > 0,
    queryFn: () => request<Connected>("/auth/arta"),
  });
  if (!providers.length) return null;
  return (
    <Panel style={{ maxWidth: 560, gap: 16 }}>
      <Text kind="heading">{t("arta.others")}</Text>
      <Fetched query={logins}>
        {(found) => (
          <>
            {providers.map(({ provider, login }) => (
              <Other
                key={provider}
                provider={provider}
                login={login}
                isConnected={found.providers.includes(provider)}
                hasPassword={found.has_password}
              />
            ))}
          </>
        )}
      </Fetched>
    </Panel>
  );
}

function Other({
  provider,
  login,
  isConnected,
  hasPassword,
}: {
  provider: Provider;
  login: ArtaLogin;
  isConnected: boolean;
  /** Without one, what is connected can be the only way in */
  hasPassword: boolean;
}) {
  const { t } = useTranslation();
  const { request, account } = useSession();
  const queries = useQueryClient();
  const [isLeaving, setIsLeaving] = useState(false);
  const who = NAMES[provider];
  const disconnect = useMutation({
    mutationFn: () => request("/auth/arta/disconnect", { body: { provider } }),
    onSuccess: () => queries.invalidateQueries({ queryKey: KEY }),
    onSettled: () => setIsLeaving(false),
  });
  return (
    <View style={{ gap: 8 }}>
      <Text kind="strong">{t("arta.account", { who })}</Text>
      <Text tone="muted">
        {isConnected ? t("arta.isConnected") : t("arta.notConnected")}
      </Text>
      <Failed error={disconnect.error} />
      {!isConnected ? (
        <ProviderButton
          provider={provider}
          login={login}
          connecting={account}
          // The words that Google and Apple accept in their buttons
          label={t(provider === "arta" ? "arta.connect" : "arta.continue", {
            who,
          })}
        />
      ) : (
        hasPassword && (
          <Row>
            <Button
              label={t("arta.disconnect", { who })}
              onPress={() => setIsLeaving(true)}
            />
          </Row>
        )
      )}
      <ConfirmSheet
        open={isLeaving}
        title={t("arta.disconnect", { who })}
        message={t("arta.disconnectText", { who })}
        action={t("arta.disconnect", { who })}
        busy={disconnect.isPending}
        onConfirm={() => disconnect.mutate()}
        onClose={() => setIsLeaving(false)}
      />
    </View>
  );
}
