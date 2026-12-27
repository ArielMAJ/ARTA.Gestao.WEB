import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, View } from "react-native";
import { AUTHOR } from "@/lib/about";
import { useCompany, useRights } from "@/lib/company";
import {
  actionsFor,
  availableOf,
  hasBars,
  isShort,
  percentUsed,
  worth,
} from "@/lib/credits";
import { useCreditHistory, useCredits } from "@/lib/data";
import { onlyOnce } from "@/lib/parts";
import { dateAndTime } from "@/lib/dates";
import { useFeature, useLimits } from "@/lib/me";
import type { CreditAction, CreditLine, Credits } from "@/lib/types";
import { More } from "./LongList";
import { SkeletonList, aligned } from "./Marks";
import { LimitBars, LimitReached } from "./PlanLimits";
import { Reveal, Swap } from "./motion";
import { Label, Button, Fetched, Notice, Row, Sheet, Text } from "./ui";

/**
 * What the company can still spend, where it is spent. It shows nothing when there are no
 * credits in this system, or when they can't be seen now.
 */
export function CreditsLeft({
  page,
  compact,
}: {
  page: "capture" | "assistant";
  /** Without the prices */
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const credits = useCredits();
  const { short_audio, longest_audio } = useLimits();
  const [open, setOpen] = useState(false);
  const hasPlans = useFeature("plans");
  const { data } = credits;
  if (!data) return null;
  if (hasPlans && hasBars(data))
    return (
      <PlanLeft
        credits={data}
        page={page}
        // Beside a button there is no room for it, and the form says it when it opens
        saysMore={!compact || page === "assistant"}
      />
    );
  const label = data.unlimited
    ? t("credits.unlimited")
    : data.currency
      ? worth(availableOf(data), data.currency)
      : t("credits.left", { count: availableOf(data) });
  return (
    <View style={{ gap: 10 }}>
      <Row wrap>
        <Swap text={label}>
          {(shown) => (
            <Button icon="zap" label={shown} onPress={() => setOpen(true)} />
          )}
        </Swap>
        {!compact && (
          <Text kind="small" tone="muted" style={{ flexShrink: 1 }}>
            {actionsFor(page)
              .map((action) =>
                data.currency
                  ? t("credits.near", {
                      what: t(`credits.actions.${action}`),
                      price: worth(data.prices[action], data.currency),
                    })
                  : t(`credits.costs.${action}`, {
                      count: data.prices[action],
                      seconds: action === "audio" ? short_audio : longest_audio,
                    })
              )
              .join(" · ")}
          </Text>
        )}
      </Row>
      <Reveal open={!compact && isShort(data, page)} gap={10}>
        <Notice tone="late">
          {t(data.currency ? "credits.money.over" : "credits.over")}
        </Notice>
        <GetMore credits={data} />
      </Reveal>
      <Sheet
        open={open}
        title={t(data.currency ? "credits.money.title" : "credits.title")}
        onClose={() => setOpen(false)}
      >
        <Details credits={data} onLeave={() => setOpen(false)} />
      </Sheet>
    </View>
  );
}

/** The same with a plan: only how much was used, and what to do when it ends. */
function PlanLeft({
  credits,
  page,
  saysMore,
}: {
  credits: Credits;
  page: "capture" | "assistant";
  saysMore: boolean;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const { session, allowance, allowance_left } = credits;
  // The one that ends first
  const share = Math.max(
    percentUsed(allowance_left, allowance),
    session ? percentUsed(session.left, session.allowance) : 0
  );
  return (
    <View style={{ gap: 10 }}>
      <Row wrap>
        <Swap text={t("limits.chip", { share })}>
          {(shown) => (
            <Button icon="zap" label={shown} onPress={() => setOpen(true)} />
          )}
        </Swap>
      </Row>
      {saysMore && <LimitReached credits={credits} page={page} />}
      <Sheet
        open={open}
        title={t("limits.title")}
        onClose={() => setOpen(false)}
      >
        <View style={{ gap: 18 }}>
          <LimitBars credits={credits} />
          <Button
            icon="bar-chart-2"
            label={t("usage.see")}
            onPress={() => {
              setOpen(false);
              router.navigate("/usage" as "/");
            }}
          />
        </View>
      </Sheet>
    </View>
  );
}

function Details({
  credits,
  onLeave,
}: {
  credits: Credits;
  onLeave?: () => void;
}) {
  const { t } = useTranslation();
  const { currency } = credits;
  const { isAdmin } = useRights();
  const times = { period: t(`credits.${credits.allowance_period}`) };
  return (
    <View style={{ gap: 14 }}>
      <View style={{ gap: 6 }}>
        <Row>
          <View style={{ flex: 1 }}>
            <Label
              tip={{
                title: t(currency ? "credits.money.title" : "credits.title"),
                text: t(currency ? "credits.money.what" : "credits.what"),
              }}
            >
              {t(currency ? "credits.money.own" : "credits.own")}
            </Label>
          </View>
          <Text kind="figure" style={aligned}>
            {worth(credits.credits, currency)}
          </Text>
        </Row>
        {credits.allowance > 0 && (
          <Row>
            <Text style={{ flex: 1 }}>{t("credits.free", times)}</Text>
            <Text kind="figure" style={aligned}>
              {`${worth(credits.allowance_left, currency)} / ${worth(credits.allowance, currency)}`}
            </Text>
          </Row>
        )}
        {credits.daily_limit !== null && (
          <Row>
            <Text style={{ flex: 1 }}>
              {t(currency ? "credits.money.today" : "credits.today")}
            </Text>
            <Text kind="figure" style={aligned}>
              {`${worth(credits.used_today, currency)} / ${worth(credits.daily_limit, currency)}`}
            </Text>
          </Row>
        )}
      </View>
      {credits.allowance > 0 && (
        <Text kind="small" tone="muted">
          {t("credits.comesBack", {
            when: dateAndTime(credits.allowance_resets_at),
          })}
        </Text>
      )}
      <Button
        icon="bar-chart-2"
        label={t("usage.see")}
        onPress={() => {
          onLeave?.();
          router.navigate("/usage" as "/");
        }}
      />
      <GetMore credits={credits} />
      {isAdmin && <History currency={currency} />}
    </View>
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
      <Row wrap>
        <Button
          icon="github"
          label={t("credits.support")}
          onPress={() => Linking.openURL(link || AUTHOR.code)}
        />
        {!!email && (
          <Button
            icon="mail"
            label={t(credits.currency ? "credits.money.ask" : "credits.ask")}
            onPress={write}
          />
        )}
      </Row>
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
