import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { CopyButton } from "@/components/CopyLink";
import { SkeletonList } from "@/components/Marks";
import {
  Label,
  Button,
  Fetched,
  Field,
  Notice,
  Panel,
  Row,
  Screen,
  Sheet,
  Text,
  Toggle,
} from "@/components/ui";
import { Leaving } from "@/components/motion";
import { worth } from "@/lib/credits";
import { useChange, useConnections, useCredits } from "@/lib/data";
import { dateAndTime } from "@/lib/dates";
import { useTheme } from "@/lib/theme";
import { Failed } from "@/components/Toasts";

/** Claude, Gemini and other apps that use what is here, by MCP. */
export default function Connections() {
  const { t } = useTranslation();
  const theme = useTheme();
  const connections = useConnections();
  const credits = useCredits().data;
  const price = credits?.prices.mcp;
  const [adding, setAdding] = useState(false);
  const end = useChange<string>((id) => [
    `connections/${id}`,
    { method: "DELETE" },
  ]);
  return (
    <Screen
      title={t("nav.connections")}
      tip={{ title: t("nav.connections"), text: t("connections.subtitle") }}
    >
      <Fetched query={connections} placeholder={<SkeletonList height={150} />}>
        {({ address, connections: all }) => (
          <>
            <Panel>
              <Label
                kind="heading"
                tip={{
                  title: t("connections.how"),
                  text: t("connections.howText"),
                }}
              >
                {t("connections.how")}
              </Label>
              <Row wrap>
                <Text
                  selectable
                  kind="figure"
                  style={{
                    flexShrink: 1,
                    paddingVertical: 8,
                    paddingHorizontal: 12,
                    borderRadius: 8,
                    backgroundColor: theme.sunken,
                  }}
                >
                  {address}
                </Text>
                <CopyButton text={address} label={t("common.copy")} />
              </Row>
              {price !== undefined && price > 0 && (
                <Text kind="small" tone="muted">
                  {t("usage.mcp", {
                    price: credits?.currency
                      ? worth(price, credits.currency)
                      : t("credits.left", { count: price }),
                  })}
                </Text>
              )}
              <Text kind="strong">Claude</Text>
              <Text tone="muted">{t("connections.claude")}</Text>
              <Text kind="strong">Gemini CLI</Text>
              <Text tone="muted">{t("connections.gemini")}</Text>
              <CopyButton
                text={`gemini mcp add --transport http gestao ${address}`}
                label={t("connections.copyCommand")}
              />
              <Label
                kind="strong"
                tip={{
                  title: t("connections.other"),
                  text: t("connections.otherText"),
                }}
              >
                {t("connections.other")}
              </Label>
              <Row>
                <Button
                  icon="key"
                  label={t("connections.newKey")}
                  onPress={() => setAdding(true)}
                />
              </Row>
            </Panel>
            <Panel>
              <Text kind="heading">{t("connections.mine")}</Text>
              <Failed error={end.error} />
              {!all.length && <Text tone="muted">{t("connections.none")}</Text>}
              {all.map((one) => (
                <Row key={one.id}>
                  <View style={{ flex: 1 }}>
                    <Text kind="strong">{one.name}</Text>
                    <Text kind="small" tone="muted">
                      {t(
                        one.can_write
                          ? "connections.canWrite"
                          : "connections.onlyReads"
                      )}
                      {". "}
                      {one.used_at
                        ? t("connections.used", {
                            date: dateAndTime(one.used_at),
                          })
                        : t("connections.neverUsed")}
                    </Text>
                  </View>
                  <Button
                    kind="danger"
                    label={t("connections.end")}
                    onPress={() => end.mutate(one.id)}
                  />
                </Row>
              ))}
            </Panel>
          </>
        )}
      </Fetched>
      <Leaving>
        {adding && <KeySheet onClose={() => setAdding(false)} />}
      </Leaving>
    </Screen>
  );
}

function KeySheet({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const [name, setName] = useState("");
  const [canWrite, setCanWrite] = useState(false);
  const make = useChange<void, { key: string }>(() => [
    "connections",
    { body: { name: name.trim(), can_write: canWrite } },
  ]);
  return (
    <Sheet open title={t("connections.newKey")} onClose={onClose}>
      {make.data ? (
        <>
          <Notice tone="late">{t("connections.onlyOnce")}</Notice>
          <Text selectable kind="figure">
            {make.data.key}
          </Text>
          <CopyButton text={make.data.key} label={t("common.copy")} />
        </>
      ) : (
        <>
          <Field
            label={t("connections.appName")}
            value={name}
            maxLength={80}
            onChangeText={setName}
          />
          <Toggle
            label={t("connections.letWrite")}
            tip={{
              title: t("connections.letWrite"),
              text: t("connections.letWriteText"),
            }}
            value={canWrite}
            onChange={setCanWrite}
          />
          <Failed error={make.error} />
          <Button
            kind="main"
            roomy
            label={t("connections.newKey")}
            disabled={!name.trim()}
            busy={make.isPending}
            onPress={() => make.mutate()}
          />
        </>
      )}
    </Sheet>
  );
}
