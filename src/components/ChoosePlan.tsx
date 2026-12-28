import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { useCompanies, useCompany } from "@/lib/company";
import { useChange, usePlan, usePlans } from "@/lib/data";
import { type FromBrowser, fromBrowser } from "@/lib/from-browser";
import { leaveToPay } from "@/lib/leave-to-pay";
import { useMe } from "@/lib/me";
import { planAbout, planName, price } from "@/lib/plan-names";
import {
  type Months,
  isFree,
  isOpen,
  perksOf,
  priceOf,
  suggestedOf,
} from "@/lib/plans";
import { useSession } from "@/lib/session";
import { RADIUS, useTheme } from "@/lib/theme";
import type { MyPlan, Plan, Plans } from "@/lib/types";
import { CouponPanel } from "./CouponPanel";
import { DiscardCompany } from "./DiscardCompany";
import { SkeletonList } from "./Marks";
import { Reveal, softColor } from "./motion";
import { Check, LimitTable, usePerk } from "./PlanParts";
import { Failed } from "./Toasts";
import { Button, Choice, Fetched, Notice, Panel, Screen, Text } from "./ui";

/** Of a company that isn't free and has none: the paid ones, and then the payment. */
export function ChoosePlan() {
  const { t } = useTranslation();
  const { logout } = useSession();
  const { open } = useCompanies();
  const { id, name, plan_state } = useCompany();
  const mine = usePlan();
  const all = usePlans();
  const isNew = plan_state === "unpaid";
  const other = useMe().data?.companies.find(
    (one) => one.id !== id && one.plan_state !== "unpaid"
  );
  // There is nothing of this one to go back to
  const back = isNew
    ? other
      ? () => {
          open(other.id);
          router.replace("/");
        }
      : null
    : undefined;
  return (
    <Screen title={t("company.planOf", { name })} narrow="panels" onBack={back}>
      <Fetched query={all} placeholder={<SkeletonList rows={3} height={90} />}>
        {(offer) => (
          <Fetched
            query={mine}
            placeholder={<SkeletonList rows={3} height={90} />}
          >
            {(now) =>
              isOpen(now) ? (
                <Choose offer={offer} mine={now} />
              ) : (
                <Notice tone="late">{t("plans.closed")}</Notice>
              )
            }
          </Fetched>
        )}
      </Fetched>
      {isNew && !other && (
        <>
          <DiscardCompany />
          <Button label={t("nav.logOut")} onPress={logout} />
        </>
      )}
    </Screen>
  );
}

function Choose({
  offer: { plans, currency },
  mine,
}: {
  offer: Plans;
  mine: MyPlan;
}) {
  const { t, i18n } = useTranslation();
  const { kind } = useCompany();
  const [months, setMonths] = useState<Months>(1);
  const paid = plans.filter((plan) => !isFree(plan));
  const [id, setId] = useState(suggestedOf(plans, kind)?.id ?? paid[0]?.id);
  const [compares, setCompares] = useState(false);
  const [coupon, setCoupon] = useState<{ code: string; percent: number }>();
  const plan = paid.find((one) => one.id === id);
  const pay = useChange<FromBrowser, { url: string }>((from) => [
    "plan/checkout",
    {
      body: {
        ...from,
        plan: id,
        months,
        coupon: coupon?.code,
        language: i18n.language,
      },
    },
  ]);
  if (!plan) return <Notice tone="late">{t("plans.closed")}</Notice>;
  const full = priceOf(plan, months);
  const percent = Math.max(coupon?.percent ?? 0, mine.discount?.percent ?? 0);
  const first = price(Math.round((full * (100 - percent)) / 100), currency);
  // A coupon can be only of one plan
  const change = (next: () => void) => {
    next();
    setCoupon(undefined);
  };
  return (
    <>
      <Choice<Months>
        name={t("plans.title")}
        value={months}
        onChange={(next) => change(() => setMonths(next))}
        options={[
          { value: 1, label: t("plans.monthly") },
          { value: 6, label: t("plans.semester") },
        ]}
      />
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t("company.choosePlan")}
        style={{ gap: 12 }}
      >
        {paid.map((one) => (
          <Option
            key={one.id}
            plan={one}
            plans={plans}
            months={months}
            currency={currency}
            isChosen={one.id === id}
            onPress={() => change(() => setId(one.id))}
          />
        ))}
      </View>
      <CouponPanel
        key={`${id} ${months}`}
        plan={plan}
        months={months}
        currency={currency}
        applied={coupon}
        onApply={setCoupon}
      />
      <Button
        icon={compares ? "chevron-up" : "chevron-down"}
        label={t(compares ? "plans.compareLess" : "plans.compare")}
        onPress={() => setCompares(!compares)}
      />
      <Reveal open={compares} gap={14}>
        <Panel style={{ padding: 8 }}>
          <LimitTable
            plans={plans}
            shown={paid}
            marked={id}
            names={[
              "people",
              "ai",
              "forms",
              "payers",
              "records",
              "history",
              "connections",
              "support",
            ]}
          />
        </Panel>
      </Reveal>
      <Text tone="muted" style={{ textAlign: "center" }}>
        {t(percent ? `company.todayLess${months}` : `company.today${months}`, {
          first,
          amount: price(full, currency),
        })}
      </Text>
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
        {t("plans.begins.safe")}
      </Text>
    </>
  );
}

function Option({
  plan,
  plans,
  months,
  currency,
  isChosen,
  onPress,
}: {
  plan: Plan;
  plans: Plan[];
  months: Months;
  currency: string;
  isChosen: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const say = usePerk(plans);
  const each = t(months === 6 ? "plans.each6" : "plans.eachMonth");
  const cost = price(priceOf(plan, months), currency);
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${planName(plan)}, ${cost} ${each}. ${planAbout(plan)}`}
      aria-checked={isChosen}
      onPress={onPress}
      style={[
        {
          padding: 14,
          borderRadius: RADIUS.panel,
          borderWidth: 2,
          borderColor: isChosen ? theme.accent : theme.edge,
          backgroundColor: isChosen ? theme.accentSoft : theme.surface,
        },
        softColor,
      ]}
    >
      <View style={{ flexDirection: "row", gap: 14 }}>
        <View
          style={{
            width: 20,
            height: 20,
            marginTop: 3,
            borderRadius: 10,
            borderWidth: 2,
            borderColor: isChosen ? theme.accent : theme.muted,
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {isChosen && (
            <View
              style={{
                width: 10,
                height: 10,
                borderRadius: 5,
                backgroundColor: theme.accent,
              }}
            />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <View
            style={{
              flexDirection: "row",
              flexWrap: "wrap",
              justifyContent: "space-between",
              alignItems: "baseline",
              columnGap: 8,
            }}
          >
            <Text kind="heading">{planName(plan)}</Text>
            <Text tone="muted">
              <Text kind="figure" style={{ fontSize: 20 }}>
                {cost}
              </Text>
              {` ${each}`}
            </Text>
          </View>
          <Text tone="muted">{planAbout(plan)}</Text>
          <Reveal open={isChosen} gap={0}>
            <View style={{ gap: 6, paddingTop: 10 }}>
              {perksOf(plan, plans).map((perk) => (
                <Check key={perk.is}>{say(perk)}</Check>
              ))}
            </View>
          </Reveal>
        </View>
      </View>
    </Pressable>
  );
}
