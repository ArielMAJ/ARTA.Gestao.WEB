import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useLoginMethods } from "@/lib/login-methods";
import { useSession } from "@/lib/session";
import { ArtaButton } from "./auth/ArtaButton";
import { Button, ConfirmSheet, Fetched, Notice, Panel, Row, Text } from "./ui";

const KEY = ["connectedLogins"];

/** The other ways to log in to this same account. Only where there are others. */
export function ConnectedLogins() {
  const { t } = useTranslation();
  const { request, account } = useSession();
  const queries = useQueryClient();
  const arta = useLoginMethods()?.arta;
  const [isLeaving, setIsLeaving] = useState(false);
  const logins = useQuery({
    queryKey: KEY,
    enabled: !!arta,
    queryFn: () =>
      request<{ arta: boolean; has_password: boolean }>("/auth/arta"),
  });
  const disconnect = useMutation({
    mutationFn: () => request("/auth/arta/disconnect", { method: "POST" }),
    onSuccess: () => queries.invalidateQueries({ queryKey: KEY }),
    onSettled: () => setIsLeaving(false),
  });
  if (!arta) return null;
  return (
    <Panel style={{ maxWidth: 560 }}>
      <Text kind="heading">{t("arta.account")}</Text>
      <Fetched query={logins}>
        {(found) => (
          <>
            <Text tone="muted">
              {found.arta ? t("arta.isConnected") : t("arta.notConnected")}
            </Text>
            {disconnect.error && <Notice>{disconnect.error.message}</Notice>}
            {!found.arta ? (
              <ArtaButton
                arta={arta}
                connecting={account}
                label={t("arta.connect")}
              />
            ) : (
              found.has_password && (
                <Row>
                  <Button
                    label={t("arta.disconnect")}
                    onPress={() => setIsLeaving(true)}
                  />
                </Row>
              )
            )}
          </>
        )}
      </Fetched>
      <ConfirmSheet
        open={isLeaving}
        title={t("arta.disconnect")}
        message={t("arta.disconnectText")}
        action={t("arta.disconnect")}
        busy={disconnect.isPending}
        onConfirm={() => disconnect.mutate()}
        onClose={() => setIsLeaving(false)}
      />
    </Panel>
  );
}
