import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import type { ArtaLogin } from "@/lib/arta";
import {
  CONNECTED,
  type Connected,
  useAskPassword,
  useConnected,
} from "@/lib/connected";
import { useEmailWait } from "@/lib/email-wait";
import { useLoginMethods, useProviders } from "@/lib/login-methods";
import { useFeature, useMe } from "@/lib/me";
import { deviceKey } from "@/lib/device-key";
import { useHasPasskeys, usePasskeys } from "@/lib/passkeys";
import { NAMES, type Provider } from "@/lib/providers";
import { useSession } from "@/lib/session";
import { RADIUS, useTheme } from "@/lib/theme";
import { FaceIcon } from "./FaceIcon";
import { useGoTo } from "./auth/ProviderButton";
import { ProviderMark } from "./auth/ProviderMark";
import { Button, ConfirmSheet, Fetched, Icon, Panel, Row, Text } from "./ui";
import { Failed } from "./Toasts";

const MARK = 40;

/** Every way to log in to this same account. Only where there is more than the password. */
export function ConnectedLogins() {
  const { t } = useTranslation();
  const hasOthers = useProviders().length > 0;
  const logins = useConnected();
  const hasPasskeys = useHasPasskeys();
  if (!hasOthers && !hasPasskeys) return null;
  return (
    <Panel>
      <View style={{ gap: 2 }}>
        <Text kind="heading">{t("arta.others")}</Text>
        <Text tone="muted">
          {t(hasPasskeys ? "passkeys.allOpen" : "connected.text")}
        </Text>
      </View>
      <Fetched query={logins}>{(found) => <Logins found={found} />}</Fetched>
    </Panel>
  );
}

function Logins({ found }: { found: Connected }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { email } = useMe().data!;
  const providers = useProviders();
  const isPasswordOn = !!useLoginMethods()?.password;
  const canAddPassword = !!useFeature("emails") && isPasswordOn;
  const hasPassword = isPasswordOn && found.has_password;
  const add = useAskPassword(email);
  const wait = useEmailWait("reset", email);
  // Only the ones that are on open the account
  const usable = providers.filter(({ provider }) =>
    found.providers.includes(provider)
  );
  const only =
    !hasPassword && usable.length === 1 ? usable[0].provider : undefined;
  const onlyOne =
    providers.length > 1
      ? t(canAddPassword ? "connected.onlyOne" : "connected.onlyOneOther")
      : t(
          canAddPassword ? "connected.onlyOnePassword" : "connected.onlyOneNow"
        );
  return (
    // The last line has room that the panel already gives
    <View style={{ marginBottom: -12 }}>
      <Keys />
      {isPasswordOn && (
        <Line
          name={t("connected.password")}
          mark={
            <View
              style={{
                width: MARK,
                height: MARK,
                borderRadius: RADIUS.control + 3,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: theme.sunken,
              }}
            >
              <Icon name="lock" color={theme.muted} size={18} />
            </View>
          }
          isOn={hasPassword}
          state={hasPassword ? email : t("connected.noPassword")}
          error={add.error}
        >
          {!hasPassword && canAddPassword && (
            <Button
              label={t("connected.addPassword")}
              wait={wait}
              busy={add.isPending}
              onPress={() => add.mutate()}
            />
          )}
        </Line>
      )}
      {providers.map(({ provider, login }) => (
        <Other
          key={provider}
          provider={provider}
          login={login}
          isConnected={found.providers.includes(provider)}
          onlyOne={provider === only ? onlyOne : undefined}
        />
      ))}
    </View>
  );
}

/** The face or the finger, which has a page of its own. */
function Keys() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { isOn, data, error } = usePasskeys();
  if (!isOn) return null;
  const name = t(`passkeys.name.${deviceKey.kind()}` as "passkeys.name.iphone");
  const count = data?.length ?? 0;
  return (
    <Line
      name={name}
      mark={
        <View
          style={{
            width: MARK,
            height: MARK,
            borderRadius: RADIUS.control + 3,
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: theme.accentSoft,
          }}
        >
          <FaceIcon size={20} color={theme.accent} />
        </View>
      }
      isOn={count > 0}
      state={
        !data ? "" : count ? t("passkeys.count", { count }) : t("passkeys.off")
      }
      error={error}
    >
      <Button
        isLink
        label={t("passkeys.see")}
        spoken={`${t("passkeys.see")}: ${name}`}
        onPress={() => router.navigate("/passkeys" as "/")}
      />
    </Line>
  );
}

/** An account of somewhere else that can log in to this one. */
function Other({
  provider,
  login,
  isConnected,
  onlyOne,
}: {
  provider: Provider;
  login: ArtaLogin;
  isConnected: boolean;
  /** Why it stays, when nothing else opens the account */
  onlyOne?: string;
}) {
  const { t } = useTranslation();
  const { request, account } = useSession();
  const queries = useQueryClient();
  const { go, busy } = useGoTo(provider, login, account);
  const [isLeaving, setIsLeaving] = useState(false);
  const who = NAMES[provider];
  const name = t("arta.account", { who });
  const action = t(isConnected ? "connected.disconnect" : "connected.connect");
  const disconnect = useMutation({
    mutationFn: () => request("/auth/arta/disconnect", { body: { provider } }),
    onSuccess: () => queries.invalidateQueries({ queryKey: CONNECTED }),
    onSettled: () => setIsLeaving(false),
  });
  return (
    <Line
      name={name}
      mark={<ProviderMark provider={provider} size={MARK} />}
      isOn={isConnected}
      state={t(isConnected ? "arta.isConnected" : "arta.notConnected")}
      why={onlyOne}
      error={disconnect.error}
    >
      <Button
        label={action}
        spoken={`${action}: ${name}`}
        disabled={!!onlyOne}
        busy={busy}
        onPress={isConnected ? () => setIsLeaving(true) : go}
      />
      <ConfirmSheet
        open={isLeaving}
        title={t("arta.disconnect", { who })}
        message={t("arta.disconnectText", { who })}
        action={t("arta.disconnect", { who })}
        busy={disconnect.isPending}
        onConfirm={() => disconnect.mutate()}
        onClose={() => setIsLeaving(false)}
      />
    </Line>
  );
}

/** One way to log in, with its state and what can be done about it. */
function Line({
  name,
  mark,
  isOn,
  state,
  why,
  error,
  children,
}: {
  name: string;
  mark: ReactNode;
  isOn: boolean;
  state: string;
  /** What there is to know about its button */
  why?: string;
  error?: Error | null;
  children?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <View
      style={{
        paddingVertical: 12,
        gap: 8,
        borderTopWidth: 1,
        borderTopColor: theme.edge,
      }}
    >
      <Row gap={12} wrap>
        {/* On a narrow phone, a long button goes below */}
        <Row gap={12} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 130 }}>
          {mark}
          <View style={{ flex: 1, gap: 1 }}>
            <Text kind="strong">{name}</Text>
            <Row gap={5}>
              {isOn && (
                <Icon name="check-circle" color={theme.income} size={13} />
              )}
              <Text
                kind="small"
                tone="muted"
                numberOfLines={1}
                style={{ flexShrink: 1 }}
              >
                {state}
              </Text>
            </Row>
          </View>
        </Row>
        {children}
      </Row>
      {why && (
        <Text kind="small" tone="muted">
          {why}
        </Text>
      )}
      <Failed error={error ?? null} />
    </View>
  );
}
