import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { Marker, Skeleton, aligned } from "@/components/Marks";
import { MonthPicker } from "@/components/MonthPicker";
import { CompanyButton } from "@/components/Navigation";
import { useSmooth } from "@/components/motion";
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
import { useFeature } from "@/lib/me";
import { money, shortMoney } from "@/lib/money";
import { RADIUS, useIsWide, useTheme } from "@/lib/theme";
import type { Overview, Slice } from "@/lib/types";
import { Animated } from "react-native";

export default function Home() {
  const { t } = useTranslation();
  const wide = useIsWide();
  const { seesAll, canWrite } = useRights();
  const [month, setMonth] = useState(thisMonth());
  const overview = useOverview(month);
  const categories = useCategories().data ?? [];
  const nameOf = (key: string) =>
    categories.find((one) => one.key === key)?.label ?? key;
  return (
    <Screen
      title={seesAll ? t("home.title") : t("home.mine")}
      actions={<MonthPicker month={month} onChange={setMonth} />}
      top={!wide && <CompanyButton />}
    >
      {canWrite && <CaptureCall />}
      <Fetched
        query={overview}
        placeholder={
          <View style={{ gap: 14 }}>
            <Skeleton height={138} />
            <Skeleton height={76} />
            <Skeleton height={230} />
          </View>
        }
      >
        {(data) => (
          <>
            <Balance data={data} />
            <Waiting data={data} />
            <View
              style={{
                flexDirection: wide ? "row" : "column",
                alignItems: "stretch",
                gap: 14,
              }}
            >
              {isEmpty(data) ? <FirstSteps /> : <Months data={data} />}
              <View style={{ flex: wide ? 1 : undefined, gap: 14 }}>
                <Slices
                  title={t("home.byPartner")}
                  slices={data.by_partner}
                  nameOf={(name) => name || t("service.noPartner")}
                />
                <Slices
                  title={t("home.byCategory")}
                  slices={data.by_category}
                  nameOf={nameOf}
                />
              </View>
            </View>
          </>
        )}
      </Fetched>
    </Screen>
  );
}

const isEmpty = ({ history, services }: Overview) =>
  !services &&
  history.every(({ income, expenses }) => !Number(income) && !Number(expenses));

/** What a new company does before its first service. */
function FirstSteps() {
  const { t } = useTranslation();
  const theme = useTheme();
  const { seesAll, seesSettings, isAdmin } = useRights();
  const steps: [boolean, IconName, "partners" | "forms" | "team", string][] = [
    [seesAll, "briefcase", "partners", "/partners/new"],
    [seesSettings, "sliders", "forms", "/settings"],
    [isAdmin, "users", "team", "/team"],
  ];
  const shown = steps.filter(([can]) => can);
  if (!shown.length) return null;
  return (
    <Panel style={{ flex: 1 }}>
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

/** The easiest way in: a photo of what is already written. */
function CaptureCall() {
  const { t } = useTranslation();
  const theme = useTheme();
  const canRead = useFeature("ai-capture");
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate(canRead ? "/capture" : "/services/new")}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: 14,
        padding: 16,
        borderRadius: RADIUS.panel,
        backgroundColor: theme.accent,
        opacity: pressed ? 0.9 : 1,
      })}
    >
      <Icon
        name={canRead ? "camera" : "edit-3"}
        size={26}
        color={theme.onAccent}
      />
      <View style={{ flex: 1 }}>
        <Text kind="heading" tone="onAccent">
          {t(canRead ? "home.capture" : "home.write")}
        </Text>
        <Text tone="onAccent">
          {t(canRead ? "home.captureText" : "home.writeText")}
        </Text>
      </View>
      <Icon name="chevron-right" size={22} color={theme.onAccent} />
    </Pressable>
  );
}

function Balance({ data }: { data: Overview }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const left = Number(data.income) - Number(data.expenses);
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
        <Text tone="muted">{t(left < 0 ? "home.missing" : "home.left")}</Text>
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

const CHART = 150;

/** What came in and went out, side by side, in the last six months. */
function Months({ data }: { data: Overview }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const top = Math.max(
    1,
    ...data.history.flatMap(({ income, expenses }) => [
      Number(income),
      Number(expenses),
    ])
  );
  const key = (color: string, label: string) => (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
      <View
        style={{
          width: 11,
          height: 11,
          borderRadius: 3,
          backgroundColor: color,
        }}
      />
      <Text kind="small" tone="muted">
        {label}
      </Text>
    </View>
  );
  return (
    <Panel style={{ flex: wide ? 1.3 : undefined, gap: 16 }}>
      <View
        style={{
          flexDirection: "row",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: 8,
        }}
      >
        <Text kind="heading">{t("home.history")}</Text>
        <View style={{ flexDirection: "row", gap: 14 }}>
          {key(theme.accent, t("home.in"))}
          {key(theme.waiting, t("home.out"))}
        </View>
      </View>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {data.history.map(({ month, income, expenses }) => (
          <View
            key={month}
            accessible
            accessibilityLabel={`${shortMonth(month)}: ${t("home.in")} ${money(income)}, ${t("home.out")} ${money(expenses)}`}
            style={{ flex: 1, alignItems: "center", gap: 6 }}
          >
            <Text
              kind="small"
              tone="muted"
              numberOfLines={1}
              style={{ minHeight: 18 }}
            >
              {Number(income) ? shortMoney(income) : " "}
            </Text>
            <View
              style={{
                height: CHART,
                flexDirection: "row",
                alignItems: "flex-end",
                gap: 3,
              }}
            >
              <Bar share={Number(income) / top} color={theme.accent} />
              <Bar share={Number(expenses) / top} color={theme.waiting} />
            </View>
            <Text
              kind="small"
              tone={month === data.month ? "ink" : "muted"}
              style={month === data.month && { fontWeight: "600" }}
            >
              {shortMonth(month)}
            </Text>
          </View>
        ))}
      </View>
    </Panel>
  );
}

function Bar({ share, color }: { share: number; color: string }) {
  const height = useSmooth(Math.max(share * CHART, share ? 3 : 1));
  return (
    <Animated.View
      style={{
        width: 15,
        height,
        borderTopLeftRadius: 4,
        borderTopRightRadius: 4,
        backgroundColor: color,
      }}
    />
  );
}

/** From the largest to the smallest, with a bar to compare them. */
function Slices({
  title,
  slices,
  nameOf,
}: {
  title: string;
  slices: Slice[];
  nameOf: (key: string) => string;
}) {
  const theme = useTheme();
  if (!slices.length) return null;
  const top = Math.max(...slices.map(({ amount }) => Number(amount)), 1);
  return (
    <Panel>
      <Text kind="heading">{title}</Text>
      {slices.slice(0, 6).map(({ key, amount }) => (
        <View key={key} style={{ gap: 4 }}>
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
                backgroundColor: theme.accent,
              }}
            />
          </View>
        </View>
      ))}
    </Panel>
  );
}
