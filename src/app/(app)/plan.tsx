import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { SkeletonList } from "@/components/Marks";
import { Reveal } from "@/components/motion";
import { Entry } from "@/components/Places";
import { Bar } from "@/components/PlanLimits";
import { type Compared, useLimitText } from "@/components/PlanParts";
import { Failed } from "@/components/Toasts";
import {
  Button,
  ConfirmSheet,
  Fetched,
  Notice,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { useChange, usePayments, usePlan, usePlans } from "@/lib/data";
import { plainDay } from "@/lib/dates";
import { leaveToPay } from "@/lib/leave-to-pay";
import { useFeature } from "@/lib/me";
import { number } from "@/lib/money";
import { planName, price } from "@/lib/plan-names";
import {
  COUNTED,
  type LimitName,
  isOpen,
  nextFor,
  nextMonth,
  nextPayment,
} from "@/lib/plans";
import { toast } from "@/lib/toasts";
import type { MyPlan, Payment } from "@/lib/types";

/** Longer than this, and it is said that it may take a while */
const CONFIRMS_IN = 45_000;

/** What the company has, how much of it is used, and the payments. */
export default function Plan() {
  const { t } = useTranslation();
  const has = useFeature("plans");
  const { seesAll, isAdmin } = useRights();
  const { paid } = useLocalSearchParams<{ paid?: string }>();
  const [isLate, setIsLate] = useState(false);
  const isBack = paid === "yes";
  const mine = usePlan(has, isBack && !isLate);
  const status = mine.data?.status;
  const isWaiting = isBack && status === "free";
  const name = mine.data ? planName(mine.data.plan) : "";
  useEffect(() => {
    if (!isBack || !status) return;
    if (status !== "free") {
      toast.show(t("plans.confirmed", { plan: name }), "info");
      // So that it isn't said again when the page is opened again
      router.setParams({ paid: undefined });
      return;
    }
    const timer = setTimeout(() => setIsLate(true), CONFIRMS_IN);
    return () => clearTimeout(timer);
  }, [isBack, status, name, t]);
  if (!has || !seesAll) return <Redirect href="/settings" />;
  return (
    <Screen title={t("plans.mine")} narrow="panels">
      <Reveal open={isWaiting} gap={14}>
        <Notice tone="late">
          {t(isLate ? "plans.slow" : "plans.confirming")}
        </Notice>
      </Reveal>
      <Fetched
        query={mine}
        placeholder={<SkeletonList rows={3} height={170} />}
      >
        {(plan) => (
          <>
            <Now mine={plan} />
            <Limits mine={plan} />
            <Panel style={{ gap: 4 }}>
              <Entry
                href="/usage"
                icon="bar-chart-2"
                name={t("plans.aiUse")}
                text={t("plans.aiUseText")}
              />
              {isAdmin && plan.mode !== "off" && (
                <Entry
                  href="/referrals"
                  icon="gift"
                  name={t("referrals.title")}
                  text={t("plans.inviteText")}
                />
              )}
            </Panel>
            {isAdmin && <Payments />}
          </>
        )}
      </Fetched>
    </Screen>
  );
}

function Now({ mine }: { mine: MyPlan }) {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const [asking, setAsking] = useState<"cancel" | "start" | null>(null);
  const act = useChange<"cancel" | "resume" | "start", MyPlan>((what) => [
    `plan/${what}`,
    { method: "POST" },
  ]);
  const portal = useChange<void, { url: string }>(() => [
    "plan/portal",
    { method: "POST" },
  ]);
  const { status, months, discount } = mine;
  const isTrial = status === "trial";
  const isPaid = status !== "free";
  const day = plainDay(
    (isTrial ? mine.trial_ends_at : mine.period_ends_at) ??
      new Date().toISOString()
  );
  const amount = price(nextPayment(mine));
  const about =
    status === "free"
      ? t("plans.status.free")
      : status === "late"
        ? t("plans.status.late")
        : mine.ends_at_period
          ? t(isTrial ? "plans.status.trialEnds" : "plans.status.ends", { day })
          : t(isTrial ? "plans.status.trial" : "plans.status.next", {
              day,
              amount,
            });
  const say = {
    cancel: "cancelled",
    resume: "resumed",
    start: "started",
  } as const;
  const go = (what: "cancel" | "resume" | "start") =>
    act.mutate(what, {
      onSuccess: () => {
        setAsking(null);
        toast.show(t(`plans.${say[what]}`), "info");
      },
    });
  return (
    <Panel style={{ gap: 14 }}>
      <Row wrap style={{ justifyContent: "space-between" }}>
        <Text kind="heading">{planName(mine.plan)}</Text>
        {isAdmin && isPaid && (
          <Text kind="figure">
            {`${price(mine.price ?? 0)} ${t(months === 6 ? "plans.each6" : "plans.eachMonth")}`}
          </Text>
        )}
      </Row>
      {isAdmin ? (
        <View style={{ gap: 4 }}>
          <Text tone={status === "late" ? "late" : "muted"}>{about}</Text>
          {discount && isPaid && (
            <Text tone="accent">
              {t(`plans.discount.${discount.source}`, {
                percent: discount.percent,
              })}
            </Text>
          )}
        </View>
      ) : (
        <Text tone="muted">{t("plans.onlyAdmins")}</Text>
      )}
      <Failed error={act.error ?? portal.error} />
      {isAdmin && (
        <Row wrap>
          {mine.ends_at_period ? (
            <Button
              kind="main"
              label={t("plans.resume")}
              busy={act.isPending}
              onPress={() => go("resume")}
            />
          ) : isTrial ? (
            <Button
              kind="main"
              label={t("plans.startNow")}
              onPress={() => setAsking("start")}
            />
          ) : null}
          <Button
            isLink
            kind={status === "free" || status === "active" ? "main" : "quiet"}
            label={t(isPaid && isOpen(mine) ? "plans.change" : "plans.see")}
            onPress={() => router.navigate("/plans" as "/")}
          />
          {isPaid && (
            <Button
              kind={status === "late" ? "main" : "quiet"}
              icon="credit-card"
              label={t("plans.payment")}
              busy={portal.isPending || portal.isSuccess}
              onPress={() =>
                portal.mutate(undefined, {
                  onSuccess: ({ url }) => leaveToPay(url),
                })
              }
            />
          )}
          {isPaid && !mine.ends_at_period && (
            <Button
              label={t("plans.cancel")}
              onPress={() => setAsking("cancel")}
            />
          )}
        </Row>
      )}
      <ConfirmSheet
        open={asking === "cancel"}
        title={t("plans.cancelTitle")}
        message={t(isTrial ? "plans.cancelTrial" : "plans.cancelText", { day })}
        action={t("plans.cancel")}
        busy={act.isPending}
        onConfirm={() => go("cancel")}
        onClose={() => setAsking(null)}
      />
      <ConfirmSheet
        open={asking === "start"}
        title={t("plans.startTitle")}
        message={t("plans.startText", { amount })}
        action={t("plans.startAction", { amount })}
        busy={act.isPending}
        isSafe
        onConfirm={() => go("start")}
        onClose={() => setAsking(null)}
      />
    </Panel>
  );
}

function Limits({ mine }: { mine: MyPlan }) {
  const { t } = useTranslation();
  const { plan, uses } = mine;
  const plans = usePlans().data?.plans ?? [];
  const bars = COUNTED.filter((name) => uses[name]?.allowed);
  const others: (Compared & string)[] = ["history", "support"];
  const say = useLimitText(plans.length ? plans : [plan]);
  const fromWhere = (name: LimitName) => {
    const next = nextFor(name, plan.id, plans);
    return next ? t("plans.limits.from", { plan: planName(next) }) : "–";
  };
  return (
    <Panel style={{ gap: 14 }}>
      <Text kind="heading">
        {t("plans.limits.of", { plan: planName(plan) })}
      </Text>
      {bars.map((name) => {
        const { used, allowed } = uses[name]!;
        return (
          <Bar
            key={name}
            label={t(
              name === "records"
                ? "plans.limits.recordsNow"
                : `plans.limits.${name}`
            )}
            share={Math.min(100, (used / allowed) * 100)}
            value={t("plans.limits.use", {
              used: number(used),
              allowed: number(allowed),
            })}
            note={
              name === "records"
                ? t("plans.limits.renews", { day: plainDay(nextMonth()) })
                : undefined
            }
          />
        );
      })}
      {COUNTED.filter((name) => uses[name]?.allowed === 0).map((name) => (
        <Line
          key={name}
          label={t(`plans.limits.${name}`)}
          value={fromWhere(name)}
          isMuted
        />
      ))}
      {others.map((name) => (
        <Line
          key={name}
          label={t(`plans.limits.${name as "history"}`)}
          value={say(name, plan)}
        />
      ))}
    </Panel>
  );
}

function Line({
  label,
  value,
  isMuted,
}: {
  label: string;
  value: string;
  isMuted?: boolean;
}) {
  return (
    <Row style={{ justifyContent: "space-between" }}>
      <Text>{label}</Text>
      <Text kind={isMuted ? "body" : "strong"} tone={isMuted ? "muted" : "ink"}>
        {value}
      </Text>
    </Row>
  );
}

function Payments() {
  const { t } = useTranslation();
  const payments = usePayments(true);
  const plans = usePlans().data?.plans ?? [];
  const nameOf = ({ plan, months }: Payment) => {
    if (!plan) return t("plans.paidCredits");
    const known = plans.find(({ id }) => id === plan);
    return t(months === 6 ? "plans.paidPlan6" : "plans.paidPlan1", {
      plan: known ? planName(known) : plan,
    });
  };
  // Nothing to say to who never paid
  if (!payments.data?.length) return null;
  return (
    <Panel style={{ gap: 12 }}>
      <Text kind="heading">{t("plans.payments")}</Text>
      {payments.data.map((one, index) => (
        <Row key={`${one.paid_at} ${index}`}>
          <View style={{ flex: 1 }}>
            <Text>{nameOf(one)}</Text>
            <Text kind="small" tone="muted">
              {[plainDay(one.paid_at), one.refunded_at && t("plans.refunded")]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          </View>
          <Text kind="figure">{price(one.amount)}</Text>
        </Row>
      ))}
    </Panel>
  );
}
