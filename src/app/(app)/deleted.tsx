import { Redirect } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { SkeletonList } from "@/components/Marks";
import {
  Button,
  Empty,
  Fetched,
  Icon,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { useDeleted, useRestore } from "@/lib/data";
import { fullDay } from "@/lib/dates";
import { useFeature } from "@/lib/me";
import { money } from "@/lib/money";
import { daysLeft } from "@/lib/plans";
import { useTheme } from "@/lib/theme";
import type { Deleted } from "@/lib/types";

/** From here on, it is said in another color */
const FEW_DAYS = 3;

/** Services and expenses that can still come back, without looking for them in the history. */
export default function DeletedItems() {
  const { t } = useTranslation();
  const { canWrite } = useRights();
  const hasPlans = useFeature("plans");
  const deleted = useDeleted();
  if (!canWrite) return <Redirect href="/settings" />;
  return (
    <Screen title={t("deleted.title")} narrow="form">
      <Text tone="muted">{t("deleted.text")}</Text>
      <Fetched query={deleted} placeholder={<SkeletonList rows={4} />}>
        {(all) =>
          all.length ? (
            <>
              <Panel style={{ gap: 16 }}>
                {all.map((one) => (
                  <One key={one.id} one={one} />
                ))}
              </Panel>
              {hasPlans && (
                <Text kind="small" tone="muted" style={{ textAlign: "center" }}>
                  {t("deleted.counts")}
                </Text>
              )}
            </>
          ) : (
            <Empty message={t("deleted.none")} />
          )
        }
      </Fetched>
    </Screen>
  );
}

function One({ one }: { one: Deleted }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const restore = useRestore();
  const [busy, setBusy] = useState(false);
  const left = daysLeft(one.ends_at);
  return (
    <Row>
      <Icon
        name={one.module === "services" ? "clipboard" : "shopping-bag"}
        size={20}
        color={theme.accent}
      />
      <View style={{ flex: 1, gap: 1 }}>
        <Text kind="strong">{one.name}</Text>
        <Text kind="small" tone="muted">
          {`${money(one.total)} · ${fullDay(one.date)}`}
        </Text>
        <Text kind="small" tone={left <= FEW_DAYS ? "late" : "muted"}>
          {t("deleted.left", { count: left })}
        </Text>
      </View>
      <Button
        icon="rotate-ccw"
        label={t("undo.restore")}
        spoken={t("deleted.restore", { name: one.name })}
        busy={busy}
        onPress={async () => {
          setBusy(true);
          await restore({ kind: one.module, id: one.id });
          setBusy(false);
        }}
      />
    </Row>
  );
}
