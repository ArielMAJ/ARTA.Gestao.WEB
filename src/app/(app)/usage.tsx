import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, View } from "react-native";
import { GetMore, History } from "@/components/Credits";
import { SkeletonList, aligned } from "@/components/Marks";
import { MonthPicker } from "@/components/MonthPicker";
import {
  ExtraPanel,
  LimitsPanel,
  PeoplePanel,
  WhatUsesMore,
} from "@/components/PlanLimits";
import { useSmooth } from "@/components/motion";
import {
  Empty,
  Fetched,
  Icon,
  type IconName,
  Label,
  Panel,
  Screen,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { availableOf, hasBars, percentUsed, shown } from "@/lib/credits";
import { useCreditUsage, useCredits } from "@/lib/data";
import { fullDay, lastDay, thisMonth } from "@/lib/dates";
import { useFeature } from "@/lib/me";
import { number } from "@/lib/money";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import type { CreditAction, CreditUsage, Credits } from "@/lib/types";

const ICONS: Record<CreditAction, IconName> = {
  photo: "camera",
  audio: "mic",
  audio_long: "mic",
  question: "message-circle",
  mcp: "link",
};
type Currency = string | null | undefined;

/** What the company has for the AI. With a plan, only how much of it was used. */
export default function Usage() {
  const hasPlans = useFeature("plans");
  const credits = useCredits();
  if (hasPlans && credits.data && hasBars(credits.data)) {
    return <OfPlan credits={credits.data} />;
  }
  if (hasPlans && credits.isPending) return <Coming />;
  return <OfMonths />;
}

/** Until it is known which of the two it is */
function Coming() {
  const { t } = useTranslation();
  return (
    <Screen title={t("settings.areas.usage")} narrow="panels">
      <SkeletonList rows={3} height={150} />
    </Screen>
  );
}

function OfPlan({ credits }: { credits: Credits }) {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const title = t("settings.areas.usage");
  return (
    <Screen title={title} narrow="panels">
      <LimitsPanel credits={credits} />
      <ExtraPanel credits={credits} />
      {isAdmin && <PeoplePanel credits={credits} />}
      <WhatUsesMore />
    </Screen>
  );
}

/** Where it went in each month. */
function OfMonths() {
  const { t } = useTranslation();
  const wide = useIsWide();
  const { isAdmin } = useRights();
  const [month, setMonth] = useState(thisMonth());
  const credits = useCredits();
  const usage = useCreditUsage(month);
  const currency = credits.data?.currency;
  return (
    <Screen
      title={t("settings.areas.usage")}
      tip={{ title: t("settings.areas.usage"), text: t("usage.text") }}
      actions={<MonthPicker month={month} onChange={setMonth} />}
    >
      <Fetched query={usage} placeholder={<SkeletonList rows={3} />}>
        {(data) => (
          <View
            style={{
              gap: 14,
              opacity: usage.isPlaceholderData ? 0.6 : 1,
            }}
          >
            <Totals
              used={data}
              currency={currency}
              left={
                credits.data &&
                (credits.data.unlimited
                  ? t("credits.unlimited")
                  : currency
                    ? credits.data.allowance > 0 &&
                      `${100 - percentUsed(credits.data.allowance_left, credits.data.allowance)}%`
                    : number(availableOf(credits.data)))
              }
            />
            {data.uses > 0 ? (
              <View
                style={{
                  flexDirection: wide ? "row" : "column",
                  alignItems: "stretch",
                  gap: 14,
                }}
              >
                <Days used={data} currency={currency} />
                <Actions used={data} currency={currency} />
              </View>
            ) : (
              <Empty title={t("usage.none")} message={t("usage.noneText")} />
            )}
          </View>
        )}
      </Fetched>
      {credits.data && !credits.data.unlimited && (
        <Panel>
          <GetMore credits={credits.data} />
        </Panel>
      )}
      {/* The last one, as it can go on and on */}
      {isAdmin && credits.data && !currency && (
        <Panel>
          <History currency={currency} />
        </Panel>
      )}
    </Screen>
  );
}

function Totals({
  used,
  left,
  currency,
}: {
  used: CreditUsage;
  left?: string | false;
  currency: Currency;
}) {
  const { t } = useTranslation();
  const others: [string, string | false | undefined][] = [
    [t("usage.left"), left],
    [t("usage.uses"), !currency && number(used.uses)],
    [
      t("usage.each"),
      !currency && !!used.uses && number(Math.round(used.credits / used.uses)),
    ],
  ];
  return (
    <Panel style={{ gap: 14 }}>
      <View style={{ gap: 2 }}>
        <Text tone="muted">{t(currency ? "usage.uses" : "usage.used")}</Text>
        <Text kind="figure" style={[{ fontSize: 36, lineHeight: 42 }, aligned]}>
          {number(currency ? used.uses : used.credits)}
        </Text>
      </View>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          columnGap: 28,
          rowGap: 10,
        }}
      >
        {others.map(
          ([label, value]) =>
            value && (
              <View key={label} style={{ gap: 2 }}>
                <Text kind="small" tone="muted">
                  {label}
                </Text>
                <Text kind="figure" style={[{ fontSize: 19 }, aligned]}>
                  {value}
                </Text>
              </View>
            )
        )}
      </View>
    </Panel>
  );
}

const CHART = 110;

/** One bar for each day of the month, so that the days without use are seen too. */
function Days({ used, currency }: { used: CreditUsage; currency: Currency }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const known = new Map(used.by_day.map((one) => [one.day, one]));
  const count = Number(lastDay(used.month).slice(8));
  const days = Array.from({ length: count }, (_, index) => {
    const day = `${used.month}-${String(index + 1).padStart(2, "0")}`;
    return { day, ...(known.get(day) ?? { credits: 0, uses: 0 }) };
  });
  const top = days.reduce((most, one) =>
    one.credits > most.credits ? one : most
  );
  return (
    <Panel style={{ flex: wide ? 1.4 : undefined, gap: 14 }}>
      <View style={{ gap: 2 }}>
        <Text kind="heading">{t("usage.byDay")}</Text>
        <Text kind="small" tone="muted">
          {t("usage.most", {
            day: fullDay(top.day),
            amount: shown(top.credits, used.credits, currency),
          })}
        </Text>
      </View>
      <View style={{ gap: 6 }}>
        <View
          style={{
            height: CHART,
            flexDirection: "row",
            alignItems: "flex-end",
            gap: wide ? 4 : 2,
          }}
        >
          {days.map(({ day, credits, uses }) => (
            <View
              key={day}
              accessible={!!uses}
              aria-hidden={!uses}
              accessibilityLabel={`${fullDay(day)}: ${shown(credits, used.credits, currency)}`}
              style={{ flex: 1 }}
            >
              <Bar
                share={credits / top.credits}
                color={credits ? theme.fill : theme.edge}
              />
            </View>
          ))}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          {[1, Math.ceil(count / 2), count].map((day) => (
            <Text key={day} kind="small" tone="muted">
              {day}
            </Text>
          ))}
        </View>
      </View>
    </Panel>
  );
}

function Bar({ share, color }: { share: number; color: string }) {
  const height = useSmooth(share ? Math.max(share * CHART, 4) : 2);
  return (
    <Animated.View
      style={{
        height,
        borderTopLeftRadius: 3,
        borderTopRightRadius: 3,
        backgroundColor: color,
      }}
    />
  );
}

/** What it was used for, from what took the most. */
function Actions({
  used,
  currency,
}: {
  used: CreditUsage;
  currency: Currency;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  return (
    <Panel style={{ flex: wide ? 1 : undefined, gap: 14 }}>
      <Label kind="heading">{t("usage.byAction")}</Label>
      {used.by_action.map(({ action, credits, uses }) => (
        <View key={action} style={{ flexDirection: "row", gap: 12 }}>
          <Icon name={ICONS[action] ?? "zap"} size={18} color={theme.accent} />
          <View style={{ flex: 1, gap: 6 }}>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Text style={{ flex: 1 }}>
                {t(`credits.actions.${action}`, { defaultValue: action })}
                <Text kind="small" tone="muted">
                  {`  ${t("usage.count", { count: uses })}`}
                </Text>
              </Text>
              <Text kind="figure" style={aligned}>
                {shown(credits, used.credits, currency)}
              </Text>
            </View>
            <View
              aria-hidden
              style={{
                height: 5,
                borderRadius: 3,
                backgroundColor: theme.sunken,
              }}
            >
              <View
                style={{
                  width: `${Math.max(2, (credits / used.credits) * 100)}%`,
                  height: 5,
                  borderRadius: 3,
                  backgroundColor: theme.fill,
                }}
              />
            </View>
          </View>
        </View>
      ))}
    </Panel>
  );
}
