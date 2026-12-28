import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, View } from "react-native";
import { useRights } from "@/lib/company";
import {
  extrasOf,
  percentUsed,
  readAmount,
  type Stop,
  stopOf,
  worth,
  writeAmount,
} from "@/lib/credits";
import { useChange, useCreditPeople } from "@/lib/data";
import { plainDay, untilThen } from "@/lib/dates";
import { useTheme } from "@/lib/theme";
import type { Credits } from "@/lib/types";
import { Actions } from "./Actions";
import { gradient } from "./AiButton";
import { SkeletonList } from "./Marks";
import { Reveal, Swap, useSmooth } from "./motion";
import {
  Button,
  Fetched,
  Field,
  Label,
  Notice,
  Panel,
  Row,
  Sheet,
  Text,
  Toggle,
} from "./ui";

/** How much of something, from 0 to 100, with what it is and what comes next. */
export function Bar({
  label,
  value,
  share,
  note,
  isMain,
}: {
  label: string;
  value: string;
  share: number;
  note?: string;
  /** The ones of the AI have its colors */
  isMain?: boolean;
}) {
  const theme = useTheme();
  const width = useSmooth(share);
  const height = isMain ? 9 : 6;
  return (
    <View
      accessible
      role="meter"
      aria-label={label}
      aria-valuenow={share}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuetext={[value, note].filter(Boolean).join(". ")}
      style={{ gap: 6 }}
    >
      <Row style={{ justifyContent: "space-between" }}>
        <Text style={{ flex: 1 }}>{label}</Text>
        <Swap text={value}>
          {(shown) => <Text kind="strong">{shown}</Text>}
        </Swap>
      </Row>
      <View
        style={{
          height,
          borderRadius: height / 2,
          overflow: "hidden",
          backgroundColor: theme.edge,
        }}
      >
        <Animated.View
          style={[
            {
              width: width.interpolate({
                inputRange: [0, 100],
                outputRange: ["0%", "100%"],
              }),
              height,
              borderRadius: height / 2,
              backgroundColor: theme.fill,
            },
            isMain && gradient,
          ]}
        />
      </View>
      {!!note && (
        <Text kind="small" tone="muted">
          {note}
        </Text>
      )}
    </View>
  );
}

/** The session of who is looking, and the week of everyone. */
export function LimitBars({ credits }: { credits: Credits }) {
  const { t } = useTranslation();
  const { session } = credits;
  const renews = (iso: string) => t("limits.renews", { when: untilThen(iso) });
  const week = percentUsed(credits.allowance_left, credits.allowance);
  const own = session && percentUsed(session.left, session.allowance);
  return (
    <View style={{ gap: 16 }}>
      {session && (
        <Bar
          isMain
          label={t("limits.session")}
          share={own ?? 0}
          value={t("limits.used", { share: own })}
          note={
            session.resets_at ? renews(session.resets_at) : t("limits.begins")
          }
        />
      )}
      <Bar
        isMain
        label={t("limits.week")}
        share={week}
        value={t("limits.used", { share: week })}
        note={renews(credits.allowance_resets_at)}
      />
    </View>
  );
}

export function LimitsPanel({ credits }: { credits: Credits }) {
  const { t } = useTranslation();
  return (
    <Panel style={{ gap: 14 }}>
      <Label
        kind="heading"
        tip={{ title: t("limits.title"), text: t("limits.tip") }}
      >
        {t("limits.title")}
      </Label>
      <LimitBars credits={credits} />
    </Panel>
  );
}

interface Spending {
  enabled: boolean;
  monthly_limit: number | null;
}
export const useSpending = () =>
  useChange<Spending>((body) => ["credits/spending", { method: "PUT", body }]);

/** The credits that come after the limits, and if they are used. */
export function ExtraPanel({ credits }: { credits: Credits }) {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const save = useSpending();
  const [open, setOpen] = useState(false);
  const { groups, rest } = extrasOf(credits);
  const spending = credits.spending ?? { enabled: true, monthly_limit: null };
  // What was just pressed, while the server doesn't answer
  const isOn = save.isPending ? save.variables.enabled : spending.enabled;
  const limit = spending.monthly_limit;
  return (
    <Panel style={{ gap: 14 }}>
      {isAdmin ? (
        <Toggle
          label={t("limits.extra")}
          hint={t("limits.extraHint")}
          value={isOn}
          onChange={(enabled) => save.mutate({ enabled, monthly_limit: limit })}
        />
      ) : (
        <Label
          kind="heading"
          tip={{ title: t("limits.extra"), text: t("limits.onlyAdmins") }}
        >
          {t("limits.extra")}
        </Label>
      )}
      {groups.map((group) => {
        const share = 100 - percentUsed(group.left, group.amount);
        const kind = ["bonus", "bought", "referral"].includes(group.kind)
          ? (group.kind as "bonus")
          : "other";
        return (
          <Bar
            key={group.kind}
            label={t(`limits.kinds.${kind}`)}
            share={share}
            value={t("limits.left", { share })}
            note={t("limits.ends", { day: plainDay(group.expires_at) })}
          />
        );
      })}
      {rest > 0 && (
        <Row style={{ justifyContent: "space-between" }}>
          <Text>{t("limits.rest")}</Text>
          <Text kind="strong">{t("limits.available")}</Text>
        </Row>
      )}
      {!groups.length && !rest && <Text tone="muted">{t("limits.none")}</Text>}
      {isAdmin && (
        <Row>
          <Button
            isLink
            icon="plus"
            label={t("plans.credits.buy")}
            spoken={`${t("plans.credits.buy")}: ${t("plans.credits.title")}`}
            onPress={() => router.navigate("/credits" as "/")}
          />
        </Row>
      )}
      <Reveal open={isAdmin && isOn} gap={14}>
        <Row wrap>
          <Button
            icon="sliders"
            label={t("limits.limit")}
            onPress={() => setOpen(true)}
          />
          {limit !== null && (
            <Text kind="small" tone="muted" style={{ flexShrink: 1 }}>
              {t("limits.limitNow", {
                amount: worth(limit, credits.currency),
              })}
            </Text>
          )}
        </Row>
      </Reveal>
      <Sheet
        open={open}
        title={t("limits.limit")}
        onClose={() => setOpen(false)}
      >
        <LimitForm
          key={String(limit)}
          limit={limit}
          currency={credits.currency}
          onDone={() => setOpen(false)}
        />
      </Sheet>
    </Panel>
  );
}

function LimitForm({
  limit,
  currency,
  onDone,
}: {
  limit: number | null;
  currency?: string | null;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const save = useSpending();
  const [text, setText] = useState(writeAmount(limit, currency));
  const amount = readAmount(text, currency);
  const send = () => {
    if (amount === undefined) return;
    save.mutate(
      { enabled: true, monthly_limit: amount },
      { onSuccess: onDone }
    );
  };
  return (
    <View style={{ gap: 14 }}>
      <Field
        label={t("limits.limitLabel")}
        value={text}
        onChangeText={setText}
        onSubmitEditing={send}
        keyboardType={currency ? "decimal-pad" : "number-pad"}
        error={amount === undefined ? t("limits.wrong") : undefined}
      />
      <Text kind="small" tone="muted">
        {t("limits.limitHint")}
      </Text>
      <Button
        kind="main"
        label={t("common.save")}
        busy={save.isPending}
        onPress={send}
      />
    </View>
  );
}

/** How much of the week each one used, for the admins. */
export function PeoplePanel({ credits }: { credits: Credits }) {
  const { t } = useTranslation();
  const people = useCreditPeople();
  return (
    <Panel style={{ gap: 14 }}>
      <Label
        kind="heading"
        tip={{ title: t("limits.people"), text: t("limits.onlySeen") }}
      >
        {t("limits.people")}
      </Label>
      <Fetched
        query={people}
        placeholder={<SkeletonList rows={2} height={36} />}
      >
        {(all) => (
          <>
            {!all.length && <Text tone="muted">{t("limits.nobody")}</Text>}
            {all.map(({ name, used }, index) => {
              const share = percentUsed(
                credits.allowance - used,
                credits.allowance
              );
              return (
                <Bar
                  key={`${index}-${name}`}
                  label={name || t("limits.someone")}
                  share={share}
                  value={`${share}%`}
                />
              );
            })}
          </>
        )}
      </Fetched>
    </Panel>
  );
}

export function WhatUsesMore() {
  const { t } = useTranslation();
  return (
    <Panel style={{ gap: 4 }}>
      <Text kind="strong">{t("limits.more")}</Text>
      <Text tone="muted">{t("limits.moreText")}</Text>
    </Panel>
  );
}

/** What ended, until when, and how to go on. */
export function LimitReached({ credits }: { credits: Credits }) {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const save = useSpending();
  const now = stopOf(credits);
  // Keeps what it said while it closes
  const [last, setLast] = useState<Stop | null>(now);
  if (now && JSON.stringify(now) !== JSON.stringify(last)) setLast(now);
  const stop = now ?? last;
  return (
    <Reveal open={!!now} gap={16}>
      {stop && (
        <View style={{ gap: 10 }}>
          <Notice tone="late">
            {`${t(`limits.over.${stop.limit}`)}. ${
              stop.resets_at
                ? t("limits.overText", { when: untilThen(stop.resets_at) })
                : t("limits.overPlain")
            }`}
          </Notice>
          {!stop.hasCredits && isAdmin && (
            <Actions
              start
              main={{
                isLink: true,
                label: t("plans.see"),
                onPress: () => router.navigate("/plans" as "/"),
              }}
              others={[
                {
                  isLink: true,
                  label: t("plans.credits.buy"),
                  spoken: `${t("plans.credits.buy")}: ${t("plans.credits.title")}`,
                  onPress: () => router.navigate("/credits" as "/"),
                },
              ]}
            />
          )}
          {stop.hasCredits && isAdmin && (
            <Actions
              start
              main={{
                label: t("limits.goOn"),
                busy: save.isPending,
                onPress: () =>
                  save.mutate({
                    enabled: true,
                    monthly_limit: credits.spending?.monthly_limit ?? null,
                  }),
              }}
            />
          )}
        </View>
      )}
    </Reveal>
  );
}
