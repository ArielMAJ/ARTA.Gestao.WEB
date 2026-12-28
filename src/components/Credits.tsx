import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, Pressable, View } from "react-native";
import { AUTHOR } from "@/lib/about";
import { useCompany, useRights } from "@/lib/company";
import { hasBars, isShort, nearest, stopOf, worth } from "@/lib/credits";
import { useCreditHistory, useCredits } from "@/lib/data";
import { onlyOnce } from "@/lib/parts";
import { dateAndTime, untilThen } from "@/lib/dates";
import { useFeature } from "@/lib/me";
import { useTheme } from "@/lib/theme";
import type { CreditAction, CreditLine, Credits } from "@/lib/types";
import { Actions } from "./Actions";
import { More } from "./LongList";
import { SkeletonList, aligned } from "./Marks";
import { LimitBars, LimitReached } from "./PlanLimits";
import { Reveal } from "./motion";
import { Button, Fetched, Icon, Notice, Row, Sheet, Text } from "./ui";

/** From here on, what was used is said where it is spent */
const NEAR_THE_END = 80;

/**
 * Nothing while there is enough. Close to the limit, how much was used, and at the end,
 * how to go on.
 */
export function CreditsEnd() {
  const { t } = useTranslation();
  const { data } = useCredits();
  const hasPlans = useFeature("plans");
  if (!data) return null;
  if (hasPlans && hasBars(data)) return <PlanEnd credits={data} />;
  return (
    <Reveal open={isShort(data)} gap={16}>
      <Notice tone="late">
        {t(data.currency ? "credits.money.over" : "credits.over")}
      </Notice>
      <GetMore credits={data} />
    </Reveal>
  );
}

function PlanEnd({ credits }: { credits: Credits }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const { seesAll } = useRights();
  const [open, setOpen] = useState(false);
  const { limit, share, resets_at } = nearest(credits);
  const isOver = !!stopOf(credits);
  return (
    <>
      <LimitReached credits={credits} />
      <Reveal open={!isOver && share >= NEAR_THE_END} gap={16}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setOpen(true)}
          style={({ pressed }) => ({
            flexDirection: "row",
            alignItems: "center",
            gap: 8,
            minHeight: 44,
            opacity: pressed ? 0.6 : 1,
          })}
        >
          <Icon name="alert-triangle" size={14} color={theme.late} />
          <Text kind="small" tone="late" style={{ flex: 1 }}>
            {[
              t(`limits.near.${limit}`, { share }),
              resets_at && t("limits.renews", { when: untilThen(resets_at) }),
            ]
              .filter(Boolean)
              .map((line) => `${line}.`)
              .join(" ")}
          </Text>
        </Pressable>
      </Reveal>
      <Sheet
        open={open}
        title={t("limits.title")}
        onClose={() => setOpen(false)}
      >
        <View style={{ gap: 18 }}>
          <LimitBars credits={credits} />
          {seesAll && (
            <Button
              icon="bar-chart-2"
              label={t("usage.see")}
              onPress={() => {
                setOpen(false);
                router.navigate("/usage" as "/");
              }}
            />
          )}
        </View>
      </Sheet>
    </>
  );
}

export function GetMore({ credits }: { credits: Credits }) {
  const { t } = useTranslation();
  const { name } = useCompany();
  const { email, link } = credits.support;
  const write = () => {
    const subject = encodeURIComponent(
      t(credits.currency ? "credits.money.subject" : "credits.subject", {
        name,
      })
    );
    void Linking.openURL(`mailto:${email}?subject=${subject}`);
  };
  return (
    <View style={{ gap: 10 }}>
      <Text tone="muted">
        {t(credits.currency ? "credits.money.getMore" : "credits.getMore")}
      </Text>
      <Actions
        start
        others={[
          {
            icon: "github",
            label: t("credits.support"),
            onPress: () => Linking.openURL(link || AUTHOR.code),
          },
          !!email && {
            icon: "mail",
            label: t(credits.currency ? "credits.money.ask" : "credits.ask"),
            onPress: write,
          },
        ]}
      />
    </View>
  );
}

export function History({ currency }: Pick<Credits, "currency">) {
  const { t } = useTranslation();
  const history = useCreditHistory();
  return (
    <View style={{ gap: 10 }}>
      <Text kind="heading">{t("credits.history")}</Text>
      <Fetched
        query={history}
        placeholder={<SkeletonList rows={3} height={36} />}
      >
        {({ pages }) => {
          const lines = onlyOnce(pages);
          return (
            <>
              <CreditLines lines={lines} currency={currency} />
              <More pages={history} count={lines.length} height={36} />
            </>
          );
        }}
      </Fetched>
    </View>
  );
}

export function CreditLines({
  lines,
  currency,
}: {
  lines: CreditLine[];
  currency?: string | null;
}) {
  const { t } = useTranslation();
  if (!lines.length) return <Text tone="muted">{t("credits.noHistory")}</Text>;
  return (
    <View style={{ gap: 8 }}>
      {lines.map((line) => (
        <Row key={line.id}>
          <View style={{ flex: 1 }}>
            <Text>
              {line.reason === "use" && line.action
                ? t(`credits.actions.${line.action as CreditAction}`, {
                    defaultValue: line.action,
                  })
                : currency && line.reason === "welcome"
                  ? t("credits.money.welcome")
                  : t(`credits.reasons.${line.reason}`)}
            </Text>
            <Text kind="small" tone="muted">
              {dateAndTime(line.created_at)}
            </Text>
          </View>
          <Text kind="figure" style={aligned}>
            {line.amount > 0
              ? `+${worth(line.amount, currency)}`
              : worth(line.amount, currency)}
          </Text>
        </Row>
      ))}
    </View>
  );
}
