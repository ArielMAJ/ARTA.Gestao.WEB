import { useQueryClient } from "@tanstack/react-query";
import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { Actions } from "@/components/Actions";
import { EndedPlan } from "@/components/EndedPlan";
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
  Icon,
  Notice,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useCompany, useHasEnded, useRights, useWords } from "@/lib/company";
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
import { useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import type { MyPlan, Payment } from "@/lib/types";

/** Longer than this, and it is said that it may take a while */
const CONFIRMS_IN = 45_000;

export default function PlanPage() {
  const { paid } = useLocalSearchParams<{ paid?: string }>();
  const { plan_state } = useCompany();
  if (paid === "new") return <NewOne />;
  if (plan_state === "unpaid") return <Redirect href={"/plans" as "/"} />;
  return <Plan />;
}

/** After the first payment of a company that isn't free. */
function NewOne() {
  const { t } = useTranslation();
  const theme = useTheme();
  const words = useWords();
  const { name } = useCompany();
  const queries = useQueryClient();
  const [isLate, setIsLate] = useState(false);
  const [opens, setOpens] = useState(false);
  const plan = usePlan(true, true).data;
  const isPaid = !!plan && plan.status !== "free";
  useEffect(() => {
    if (isPaid) return;
    const timer = setTimeout(() => setIsLate(true), CONFIRMS_IN);
    return () => clearTimeout(timer);
  }, [isPaid]);
  if (!isPaid) {
    return (
      <Screen
        title={t("company.planOf", { name })}
        narrow="panels"
        onBack={null}
      >
        <Notice tone="late">
          {t(isLate ? "plans.slow" : "plans.confirming")}
        </Notice>
        <SkeletonList rows={2} height={90} />
      </Screen>
    );
  }
  return (
    <View
      style={{
        flex: 1,
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        gap: 14,
        backgroundColor: theme.ground,
      }}
    >
      <Icon name="check-circle" size={56} color={theme.income} />
      <Text
        kind="title"
        accessibilityRole="header"
        style={{ textAlign: "center" }}
      >
        {t("company.ready", { name, ...words })}
      </Text>
      <Text tone="muted" style={{ textAlign: "center", maxWidth: 420 }}>
        {t("company.readyText", {
          plan: planName(plan.plan),
          day: plainDay(plan.period_ends_at ?? new Date().toISOString()),
          amount: price(nextPayment(plan), plan.currency),
        })}
      </Text>
      <View style={{ width: "100%", maxWidth: 420, paddingTop: 8 }}>
        <Button
          kind="main"
          roomy
          label={t("company.openIt", words)}
          busy={opens}
          onPress={async () => {
            setOpens(true);
            // Until it is known as paid, only its plans open
            await queries.invalidateQueries({ queryKey: ["me"] });
            router.replace("/");
          }}
        />
      </View>
    </View>
  );
}

/** What the company has, how much of it is used, and the payments. */
function Plan() {
  const { t } = useTranslation();
  const has = useFeature("plans");
  const { seesAll, isAdmin } = useRights();
  const { paid } = useLocalSearchParams<{ paid?: string }>();
  const [isLate, setIsLate] = useState(false);
  const isBack = paid === "yes";
  const hasEnded = useHasEnded();
  const queries = useQueryClient();
  const mine = usePlan(has, isBack && !isLate);
  const status = mine.data?.status;
  const refused = mine.data?.refused_trial;
  const isWaiting = isBack && status === "free" && !refused;
  const name = mine.data ? planName(mine.data.plan) : "";
  useEffect(() => {
    if (!isBack || !status) return;
    if (status !== "free") {
      toast.show(t("plans.confirmed", { plan: name }), "info");
      // One that was only to look can be used again
      void queries.invalidateQueries({ queryKey: ["me"] });
      // So that it isn't said again when the page is opened again
      router.setParams({ paid: undefined });
      return;
    }
    const timer = setTimeout(() => setIsLate(true), CONFIRMS_IN);
    return () => clearTimeout(timer);
  }, [isBack, status, name, t, queries]);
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
            {plan.refused_trial && isAdmin && (
              <Refused trial={plan.refused_trial} />
            )}
            {hasEnded ? (
              <EndedPlan />
            ) : (
              <>
                <Now mine={plan} />
                <Limits mine={plan} />
              </>
            )}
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

/** Whoever comes back from the payment has to know why there is no trial. */
function Refused({ trial }: { trial: NonNullable<MyPlan["refused_trial"]> }) {
  const { t } = useTranslation();
  const plans = usePlans().data?.plans ?? [];
  const known = plans.find(({ id }) => id === trial.plan);
  return (
    <Notice tone="late">
      {t(trial.reason === "card" ? "plans.usedCard" : "plans.usedTrial", {
        plan: known ? planName(known) : trial.plan,
      })}
    </Notice>
  );
}

function Now({ mine }: { mine: MyPlan }) {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const { needs_plan } = useCompany();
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
  const amount = price(nextPayment(mine), mine.currency);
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
  const see = {
    isLink: true,
    label: t(isPaid && isOpen(mine) ? "plans.change" : "plans.see"),
    onPress: () => router.navigate("/plans" as "/"),
  };
  const pay = isPaid && {
    label: t("plans.payment"),
    busy: portal.isPending || portal.isSuccess,
    onPress: () =>
      portal.mutate(undefined, {
        onSuccess: ({ url }: { url: string }) => leaveToPay(url),
      }),
  };
  /** The first one is what is expected now */
  const ways = [
    mine.ends_at_period
      ? {
          label: t("plans.resume"),
          busy: act.isPending,
          onPress: () => go("resume"),
        }
      : isTrial && {
          label: t("plans.startNow"),
          onPress: () => setAsking("start"),
        },
    ...(status === "late" ? [pay, see] : [see, pay]),
    isPaid &&
      !mine.ends_at_period && {
        label: t("plans.cancel"),
        tone: "muted" as const,
        onPress: () => setAsking("cancel"),
      },
  ].filter((one) => !!one);
  return (
    <Panel style={{ gap: 14 }}>
      <Row wrap style={{ justifyContent: "space-between" }}>
        <Text kind="heading">{planName(mine.plan)}</Text>
        {isAdmin && isPaid && (
          <Text kind="figure">
            {`${price(mine.price ?? 0, mine.currency)} ${t(months === 6 ? "plans.each6" : "plans.eachMonth")}`}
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
      {isAdmin && <Actions start main={ways[0]} others={ways.slice(1)} />}
      <ConfirmSheet
        open={asking === "cancel"}
        title={t("plans.cancelTitle")}
        message={t(
          isTrial
            ? "plans.cancelTrial"
            : needs_plan
              ? "plans.cancelTextPlan"
              : "plans.cancelText",
          { day }
        )}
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
          <Text kind="figure">{price(one.amount, one.currency)}</Text>
        </Row>
      ))}
    </Panel>
  );
}
