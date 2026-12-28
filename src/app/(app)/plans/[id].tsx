import { Redirect, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { SkeletonList } from "@/components/Marks";
import { Reveal } from "@/components/motion";
import { Failed } from "@/components/Toasts";
import {
  Button,
  Empty,
  Fetched,
  Field,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { sayError } from "@/lib/api";
import { useRights } from "@/lib/company";
import { useChange, usePlan, usePlans } from "@/lib/data";
import { plainDay } from "@/lib/dates";
import { type FromBrowser, fromBrowser } from "@/lib/from-browser";
import { leaveToPay } from "@/lib/leave-to-pay";
import { useFeature } from "@/lib/me";
import { planName, price } from "@/lib/plan-names";
import { type Months, isFree, isOpen, moveTo, priceOf } from "@/lib/plans";
import { useTheme } from "@/lib/theme";
import { toast } from "@/lib/toasts";
import type { MyPlan, Plan } from "@/lib/types";

/** What happens before anything is paid, and then the page of the payment. */
export default function OnePlan() {
  const { t } = useTranslation();
  const { id, months: asked } = useLocalSearchParams<{
    id: string;
    months?: string;
  }>();
  const has = useFeature("plans");
  const { isAdmin } = useRights();
  const mine = usePlan(has);
  const all = usePlans(has);
  const months: Months = asked === "6" ? 6 : 1;
  if (!has || !isAdmin) return <Redirect href="/settings" />;
  const plan = all.data?.plans.find((one) => one.id === id);
  const days = mine.data?.trial_days ?? 0;
  const isNew = mine.data?.status === "free";
  const name = plan ? planName(plan) : "";
  const title =
    !plan || !mine.data
      ? t("plans.title")
      : !isNew
        ? t("plans.begins.changeTitle", { plan: name })
        : days
          ? t("plans.begins.trialTitle", { count: days })
          : t("plans.begins.title", { plan: name });
  return (
    <Screen title={title} narrow="panels">
      <Fetched query={all} placeholder={<SkeletonList rows={3} height={150} />}>
        {() => (
          <Fetched
            query={mine}
            placeholder={<SkeletonList rows={3} height={150} />}
          >
            {(now) => {
              if (!plan || isFree(plan) || !priceOf(plan, months)) {
                return <Empty message={sayError("NOT_FOUND")} />;
              }
              if (!isOpen(now)) return <Empty message={t("plans.closed")} />;
              return now.status === "free" ? (
                <Begin plan={plan} months={months} mine={now} />
              ) : (
                <Change
                  plan={plan}
                  plans={all.data!.plans}
                  months={months}
                  mine={now}
                />
              );
            }}
          </Fetched>
        )}
      </Fetched>
    </Screen>
  );
}

function Title({
  plan,
  months,
  currency,
}: {
  plan: Plan;
  months: Months;
  currency: string;
}) {
  const { t } = useTranslation();
  const period = t(months === 6 ? "plans.each6" : "plans.eachMonth");
  return (
    <Row wrap style={{ justifyContent: "space-between" }}>
      <Text kind="heading">
        {t(months === 6 ? "plans.paidPlan6" : "plans.paidPlan1", {
          plan: planName(plan),
        })}
      </Text>
      <Text kind="figure">{`${price(priceOf(plan, months), currency)} ${period}`}</Text>
    </Row>
  );
}

const DAY_MS = 86_400_000;
const inDays = (days: number) =>
  new Date(Date.now() + days * DAY_MS).toISOString();
const inMonths = (months: number) => {
  const now = new Date();
  return new Date(
    now.getFullYear(),
    now.getMonth() + months,
    now.getDate()
  ).toISOString();
};

function Begin({
  plan,
  months,
  mine,
}: {
  plan: Plan;
  months: Months;
  mine: MyPlan;
}) {
  const { t, i18n } = useTranslation();
  const [coupon, setCoupon] = useState<{ code: string; percent: number }>();
  const pay = useChange<FromBrowser, { url: string }>((from) => [
    "plan/checkout",
    {
      body: {
        ...from,
        trial: mine.trial_days > 0,
        plan: plan.id,
        months,
        coupon: coupon?.code,
        language: i18n.language,
      },
    },
  ]);
  const days = mine.trial_days;
  const full = priceOf(plan, months);
  const percent = Math.max(coupon?.percent ?? 0, mine.discount?.percent ?? 0);
  const first = price(
    Math.round((full * (100 - percent)) / 100),
    mine.currency
  );
  const today = t("plans.begins.today", {
    day: plainDay(new Date().toISOString()),
  });
  const name = { plan: planName(plan) };
  const steps = days
    ? [
        {
          when: today,
          title: t("plans.begins.open"),
          text: t("plans.begins.openText", name),
        },
        {
          when: plainDay(inDays(days)),
          title: t("plans.begins.first", { amount: first }),
          text: t("plans.begins.firstText"),
        },
      ]
    : [
        {
          when: today,
          title: t("plans.begins.payToday", { amount: first }),
          text: t("plans.begins.payTodayText", name),
        },
        {
          when: plainDay(inMonths(months)),
          title: t("plans.begins.then", { amount: price(full, mine.currency) }),
          text: t("plans.begins.cancelAnyTime"),
        },
      ];
  return (
    <>
      <Panel style={{ gap: 16 }}>
        <Title plan={plan} months={months} currency={mine.currency} />
        <Steps steps={steps} />
      </Panel>
      <CouponPanel
        plan={plan}
        months={months}
        currency={mine.currency}
        applied={coupon}
        onApply={setCoupon}
      />
      <Panel style={{ gap: 4 }}>
        <Text kind="strong">
          {t(days ? "plans.begins.ifCancel" : "plans.begins.cancelAnyTime")}
        </Text>
        <Text tone="muted">
          {t(
            days
              ? "plans.begins.ifCancelText"
              : "plans.begins.cancelAnyTimeText"
          )}
        </Text>
      </Panel>
      <Failed error={pay.error} />
      <Button
        kind="main"
        roomy
        label={t("plans.begins.pay")}
        // It stays busy while the other page opens
        busy={pay.isPending || pay.isSuccess}
        onPress={() =>
          fromBrowser().then((from) =>
            pay.mutate(from, { onSuccess: ({ url }) => leaveToPay(url) })
          )
        }
      />
      <Text kind="small" tone="muted" style={{ textAlign: "center" }}>
        {[t("plans.begins.safe"), days > 0 && t("plans.begins.oneTrial")]
          .filter(Boolean)
          .join(" ")}
      </Text>
    </>
  );
}

/** What happens, one day after the other. */
function Steps({
  steps,
}: {
  steps: { when: string; title: string; text: string }[];
}) {
  const theme = useTheme();
  return (
    <View>
      {steps.map(({ when, title, text }, index) => {
        const isLast = index === steps.length - 1;
        return (
          <View key={title} style={{ flexDirection: "row", gap: 14 }}>
            <View aria-hidden style={{ width: 12, alignItems: "center" }}>
              <View
                style={{
                  width: 12,
                  height: 12,
                  marginTop: 3,
                  borderRadius: 6,
                  backgroundColor: theme.accent,
                }}
              />
              {!isLast && (
                <View
                  style={{
                    flex: 1,
                    width: 2,
                    marginTop: 4,
                    backgroundColor: theme.line,
                  }}
                />
              )}
            </View>
            <View style={{ flex: 1, paddingBottom: isLast ? 0 : 18, gap: 2 }}>
              <Text kind="small" tone="muted">
                {when}
              </Text>
              <Text kind="strong">{title}</Text>
              <Text tone="muted">{text}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}

function CouponPanel({
  plan,
  months,
  currency,
  applied,
  onApply,
}: {
  plan: Plan;
  months: Months;
  currency: string;
  applied?: { code: string; percent: number };
  onApply: (coupon?: { code: string; percent: number }) => void;
}) {
  const { t } = useTranslation();
  const [text, setText] = useState("");
  const code = text.trim().toUpperCase();
  const check = useChange<string, { percent: number }>((coupon) => [
    "plan/coupon",
    { body: { plan: plan.id, months, coupon } },
  ]);
  const send = () => {
    if (!code) return;
    check.mutate(code, {
      onSuccess: ({ percent }) => onApply({ code, percent }),
    });
  };
  const isRefused = check.isError && check.variables === code;
  return (
    <Panel style={{ gap: 10 }}>
      <Row style={{ alignItems: "flex-end" }}>
        <View style={{ flex: 1 }}>
          <Field
            label={t("plans.coupon.label")}
            placeholder={t("plans.coupon.optional")}
            autoCapitalize="characters"
            autoCorrect={false}
            maxLength={24}
            value={text}
            onChangeText={(next) => {
              setText(next);
              onApply(undefined);
            }}
            onSubmitEditing={send}
          />
        </View>
        <Button
          label={t("plans.coupon.apply")}
          disabled={!code || !!applied}
          busy={check.isPending}
          onPress={send}
        />
      </Row>
      <Reveal open={isRefused || !!applied} gap={10}>
        <Text
          kind="small"
          tone={isRefused ? "danger" : "accent"}
          accessibilityLiveRegion="polite"
        >
          {isRefused
            ? check.error?.message
            : applied &&
              t("plans.coupon.done", {
                percent: applied.percent,
                amount: price(
                  Math.round(
                    (priceOf(plan, months) * (100 - applied.percent)) / 100
                  ),
                  currency
                ),
              })}
        </Text>
      </Reveal>
    </Panel>
  );
}

/** For who already has a plan, which is paid in the same way as before. */
function Change({
  plan,
  plans,
  months,
  mine,
}: {
  plan: Plan;
  plans: Plan[];
  months: Months;
  mine: MyPlan;
}) {
  const { t } = useTranslation();
  const move = moveTo(plan, months, mine, plans);
  const change = useChange<void, MyPlan>(() => [
    "plan/change",
    { body: { plan: plan.id, months } },
  ]);
  if (move === "current" && !change.isSuccess)
    return <Redirect href={"/plan" as "/"} />;
  const isTrial = mine.status === "trial";
  const day = plainDay(
    (isTrial ? mine.trial_ends_at : mine.period_ends_at) ??
      new Date().toISOString()
  );
  const isSmaller = Object.entries(plan.limits).some(
    ([name, most]) =>
      name !== "support_days" && most < (mine.plan.limits[name] ?? 0)
  );
  return (
    <>
      <Panel style={{ gap: 12 }}>
        <Title plan={plan} months={months} currency={mine.currency} />
        <Text>
          {isTrial
            ? t("plans.begins.trialText", { day })
            : move === "less"
              ? t("plans.begins.lessText")
              : t("plans.begins.nowText")}
        </Text>
        {isSmaller && <Text tone="muted">{t("plans.begins.fewer")}</Text>}
      </Panel>
      <Failed error={change.error} />
      <Button
        kind="main"
        roomy
        label={t("plans.begins.confirm")}
        busy={change.isPending}
        onPress={() =>
          change.mutate(undefined, {
            onSuccess: () => {
              toast.show(t("plans.changed"), "info");
              router.replace("/plan" as "/");
            },
          })
        }
      />
    </>
  );
}
