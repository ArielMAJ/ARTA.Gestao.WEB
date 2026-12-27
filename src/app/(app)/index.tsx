import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { AiButton } from "@/components/AiButton";
import { HomeColumns, HomeList } from "@/components/HomeColumns";
import { HomeSkeleton } from "@/components/HomeSkeleton";
import { Marker, aligned } from "@/components/Marks";
import { MonthPicker } from "@/components/MonthPicker";
import { MonthsChart, useMonthsWindow } from "@/components/MonthsChart";
import { CompanyButton } from "@/components/Navigation";
import { ReadingsSummary } from "@/components/ReadingCards";
import {
  Fetched,
  Icon,
  type IconName,
  Panel,
  Screen,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { useCategories, useOverview } from "@/lib/data";
import { shortMonth, thisMonth } from "@/lib/dates";
import { MOST_SLICES, isEmpty, monthBefore } from "@/lib/home-shape";
import { useHomeShape } from "@/lib/use-home-shape";
import { useFeature } from "@/lib/me";
import { money } from "@/lib/money";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import type { Overview, Slice } from "@/lib/types";

export default function Home() {
  const { t } = useTranslation();
  const wide = useIsWide();
  const { seesAll, canWrite } = useRights();
  const hasAssistant = useFeature("ai-assistant") && canWrite;
  const [month, setMonth] = useState(thisMonth());
  const overview = useOverview(month);
  const shape = useHomeShape(overview.data);
  const months = useMonthsWindow(month);
  const choose = (next: string) => {
    setMonth(next);
    months.follow(next);
  };
  // Someone can be looking at months before the first ones of the company
  const [hasBegun, setHasBegun] = useState(false);
  if (!hasBegun && overview.data && !isEmpty(overview.data)) setHasBegun(true);
  const categories = useCategories().data ?? [];
  const nameOf = (key: string) =>
    categories.find((one) => one.key === key)?.label ?? key;
  return (
    <Screen
      title={seesAll ? t("home.title") : t("home.mine")}
      actions={
        <>
          <MonthPicker month={month} onChange={choose} />
          {hasAssistant && (
            <AiButton
              label={t("adjust.ask.title")}
              short={t("adjust.short")}
              onPress={() => router.navigate("/assistant")}
            />
          )}
        </>
      }
      top={!wide && <CompanyButton />}
      fills={wide}
    >
      <ReadingsSummary />
      <Fetched query={overview} placeholder={<HomeSkeleton shape={shape} />}>
        {(data) => (
          <>
            <Balance data={data} />
            <Waiting data={data} />
            {hasBegun || !isEmpty(data) ? (
              <HomeColumns
                chart={
                  <MonthsChart
                    data={data}
                    month={month}
                    months={months}
                    onChoose={choose}
                  />
                }
              >
                <Slices
                  title={t("home.byPartner")}
                  none={t("home.noIncome")}
                  slices={data.by_partner}
                  nameOf={(name) => name || t("service.noPartner")}
                />
                <Slices
                  title={t("home.byCategory")}
                  none={t("home.noExpenses")}
                  slices={data.by_category}
                  nameOf={nameOf}
                />
              </HomeColumns>
            ) : (
              <FirstSteps />
            )}
          </>
        )}
      </Fetched>
    </Screen>
  );
}

/** What a new company does before its first service. */
function FirstSteps() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { seesAll, seesSettings, isAdmin } = useRights();
  const steps: [boolean, IconName, "partners" | "forms" | "team", string][] = [
    [seesAll, "briefcase", "partners", "/partners/new"],
    [seesSettings, "sliders", "forms", "/settings/forms"],
    [isAdmin, "users", "team", "/team"],
  ];
  const shown = steps.filter(([can]) => can);
  if (!shown.length) return null;
  return (
    <Panel>
      <Text kind="heading">{t("home.begin")}</Text>
      <View>
        {shown.map(([, icon, name, href]) => (
          <Pressable
            key={name}
            accessibilityRole="button"
            onPress={() => router.navigate(href as "/")}
            style={({ pressed }) => ({
              flexDirection: "row",
              alignItems: "center",
              gap: 14,
              paddingVertical: 12,
              borderTopWidth: 1,
              borderColor: theme.edge,
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Icon name={icon} size={20} color={theme.accent} />
            <View style={{ flex: 1 }}>
              <Text kind="strong">{t(`home.steps.${name}`)}</Text>
              <Text kind="small" tone="muted">
                {t(`home.steps.${name}Text`)}
              </Text>
            </View>
            <Icon name="chevron-right" color={theme.muted} />
          </Pressable>
        ))}
      </View>
    </Panel>
  );
}

function Balance({ data }: { data: Overview }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const left = Number(data.income) - Number(data.expenses);
  const before = monthBefore(data);
  const last = before && (
    <Text kind="small" tone="muted">
      {t("home.before", {
        month: shortMonth(before.month),
        amount: money(Number(before.income) - Number(before.expenses)),
      })}
    </Text>
  );
  const side = (label: string, value: string, tone: "income" | "ink") => (
    <View style={{ gap: 2 }}>
      <Text tone="muted">{label}</Text>
      <Text
        kind="figure"
        tone={tone}
        style={[{ fontSize: 21, lineHeight: 26 }, aligned]}
      >
        {money(value)}
      </Text>
    </View>
  );
  return (
    <Panel style={{ gap: 16 }}>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Text tone="muted">{t(left < 0 ? "home.missing" : "home.left")}</Text>
          {wide && last}
        </View>
        <Text
          kind="figure"
          testID="balance"
          style={[
            {
              fontSize: wide ? 46 : 38,
              lineHeight: wide ? 52 : 44,
              color: left < 0 ? theme.danger : theme.ink,
            },
            aligned,
          ]}
        >
          {money(left)}
        </Text>
        {/* Its place is there in every month, so that nothing moves */}
        {!wide && <View style={{ height: 17 }}>{last}</View>}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 28 }}>
        {side(t("home.in"), data.income, "income")}
        {side(t("home.out"), data.expenses, "ink")}
        <View style={{ gap: 2 }}>
          <Text tone="muted">{t("home.services")}</Text>
          <Text kind="figure" style={{ fontSize: 21, lineHeight: 26 }}>
            {data.services}
          </Text>
        </View>
      </View>
    </Panel>
  );
}

/** Money that is still waiting for someone to do something. */
function Waiting({ data }: { data: Overview }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const all: [Slice, string, IconName, string, boolean][] = [
    [data.to_bill, t("home.toBill"), "clock", "/services?status=done", false],
    [
      data.to_receive,
      t("home.toReceive"),
      "send",
      "/services?status=billed",
      true,
    ],
    [data.to_pay, t("home.toPay"), "alert-circle", "/expenses?paid=no", false],
  ];
  const shown = all.filter(([slice]) => slice.count > 0);
  if (!shown.length) return null;
  return (
    <View style={{ flexDirection: wide ? "row" : "column", gap: 10 }}>
      {shown.map(([slice, label, icon, href, isBilled]) => (
        <Pressable
          key={href}
          accessibilityRole="button"
          onPress={() => router.navigate(href as "/")}
          style={({ pressed }) => ({
            flex: wide ? 1 : undefined,
            flexDirection: "row",
            alignItems: "center",
            gap: 12,
            padding: 14,
            borderRadius: RADIUS.panel,
            borderWidth: 1,
            borderColor: theme.edge,
            backgroundColor: pressed ? theme.sunken : theme.surface,
          })}
        >
          <Icon name={icon} size={19} color={theme.muted} />
          <View style={{ flex: 1 }}>
            <Text kind="strong">{label}</Text>
            <Text kind="small" tone="muted">
              {t("home.count", { count: slice.count })}
            </Text>
          </View>
          <Marker on={isBilled}>
            <Text
              kind="figure"
              style={[
                {
                  fontSize: 19,
                  color: isBilled ? theme.onMarker : theme.ink,
                },
                aligned,
              ]}
            >
              {money(slice.amount)}
            </Text>
          </Marker>
        </Pressable>
      ))}
    </View>
  );
}

/** From the largest to the smallest, with a bar to compare them. */
function Slices({
  title,
  none,
  slices,
  nameOf,
}: {
  title: string;
  /** What it says in a month without any */
  none: string;
  slices: Slice[];
  nameOf: (key: string) => string;
}) {
  const theme = useTheme();
  const wide = useIsWide();
  const top = Math.max(...slices.map(({ amount }) => Number(amount)), 1);
  return (
    <HomeList
      title={<Text kind="heading">{title}</Text>}
      rows={
        slices.length
          ? slices.slice(0, MOST_SLICES).map(({ key, amount }) => (
              <View key={key} style={{ gap: wide ? 2 : 4 }}>
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Text style={{ flex: 1 }} numberOfLines={1}>
                    {nameOf(key)}
                  </Text>
                  <Text kind="figure" style={aligned}>
                    {money(amount)}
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
                      width: `${Math.max(2, (Number(amount) / top) * 100)}%`,
                      height: 5,
                      borderRadius: 3,
                      backgroundColor: theme.fill,
                    }}
                  />
                </View>
              </View>
            ))
          : [
              <Text key="none" tone="muted">
                {none}
              </Text>,
            ]
      }
    />
  );
}
