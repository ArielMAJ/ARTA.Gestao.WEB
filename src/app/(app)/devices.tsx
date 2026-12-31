import { Redirect } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { SkeletonList } from "@/components/Marks";
import { Failed } from "@/components/Toasts";
import {
  Button,
  ConfirmSheet,
  Fetched,
  Icon,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { saidAt } from "@/lib/dates";
import {
  type Device,
  type Ending,
  isPhone,
  useDevices,
  useEndLogins,
} from "@/lib/devices";
import { RADIUS, useTheme } from "@/lib/theme";

/** Where the account is open, to leave any of them from here. */
export default function Devices() {
  const { t } = useTranslation();
  const { isOn, ...devices } = useDevices();
  const end = useEndLogins();
  const [asking, setAsking] = useState<"others" | "all" | null>(null);
  if (!isOn) return <Redirect href="/account" />;
  const others = (devices.data?.length ?? 1) - 1;
  const isEnding = (which: Ending) => end.isPending && end.variables === which;
  return (
    <Screen narrow="panels" title={t("devices.title")}>
      <Failed error={end.error} />
      <Fetched query={devices} placeholder={<SkeletonList />}>
        {(all) => (
          <>
            <Text tone="muted">
              {t(all.length > 1 ? "devices.unknown" : "devices.onlyThis")}
            </Text>
            <Panel style={{ gap: 0, paddingVertical: 4 }}>
              {all.map((one, index) => (
                <Line
                  key={one.id}
                  one={one}
                  isFirst={!index}
                  busy={isEnding(one.id)}
                  onEnd={() => end.mutate(one.id)}
                />
              ))}
            </Panel>
          </>
        )}
      </Fetched>
      {others > 0 && (
        <Row wrap gap={10}>
          <Button
            icon="log-out"
            label={t("devices.endOthers")}
            onPress={() => setAsking("others")}
          />
          <Button
            kind="danger"
            label={t("devices.endAll")}
            onPress={() => setAsking("all")}
          />
        </Row>
      )}
      <ConfirmSheet
        open={asking === "others"}
        title={t("devices.endOthersAsk", { count: others })}
        message={t("devices.endOthersText")}
        action={t("devices.endOthers")}
        busy={isEnding("others")}
        onConfirm={() =>
          end.mutate("others", { onSettled: () => setAsking(null) })
        }
        onClose={() => setAsking(null)}
      />
      <ConfirmSheet
        open={asking === "all"}
        title={t("devices.endAllAsk")}
        message={t("devices.endAllText")}
        action={t("devices.endAll")}
        busy={isEnding("all")}
        onConfirm={() =>
          end.mutate("all", { onSettled: () => setAsking(null) })
        }
        onClose={() => setAsking(null)}
      />
    </Screen>
  );
}

function Line({
  one,
  isFirst,
  busy,
  onEnd,
}: {
  one: Device;
  isFirst: boolean;
  busy: boolean;
  onEnd: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const name = one.device ?? t("devices.noName");
  const used = one.is_this
    ? t("devices.now")
    : t("devices.used", {
        when: saidAt(new Date(one.used_at * 1000).toISOString()),
      });
  return (
    <Row
      gap={12}
      style={{
        paddingVertical: 12,
        borderTopWidth: isFirst ? 0 : 1,
        borderColor: theme.edge,
      }}
    >
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: RADIUS.control,
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: theme.accentSoft,
        }}
      >
        <Icon
          name={isPhone(one) ? "smartphone" : "monitor"}
          size={19}
          color={theme.accent}
        />
      </View>
      <View style={{ flex: 1, gap: 1 }}>
        <Text kind="strong">{name}</Text>
        {one.location && (
          <Text kind="small" tone="muted">
            {one.location}
          </Text>
        )}
        <Text kind="small" tone="muted">
          {used}
        </Text>
      </View>
      {one.is_this ? (
        <Text
          kind="small"
          style={{
            paddingVertical: 3,
            paddingHorizontal: 9,
            borderRadius: 7,
            overflow: "hidden",
            color: theme.income,
            backgroundColor: theme.sunken,
          }}
        >
          {t("devices.this")}
        </Text>
      ) : (
        <Button
          label={t("devices.end")}
          spoken={t("devices.endOf", { name })}
          busy={busy}
          onPress={onEnd}
        />
      )}
    </Row>
  );
}
