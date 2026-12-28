import { Redirect, router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Linking, View } from "react-native";
import { ChoosePlan } from "@/components/ChoosePlan";
import { SkeletonList } from "@/components/Marks";
import { Reveal } from "@/components/motion";
import {
  Check,
  type Compared,
  LimitTable,
  usePerk,
} from "@/components/PlanParts";
import {
  Button,
  Choice,
  Fetched,
  Notice,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useCompany, useRights, useWords } from "@/lib/company";
import { useCredits, usePlan, usePlans } from "@/lib/data";
import { useFeature } from "@/lib/me";
import { planAbout, planName, price } from "@/lib/plan-names";
import {
  type Months,
  isFree,
  isOpen,
  monthsFree,
  moveTo,
  perksOf,
  priceOf,
  suggestedOf,
} from "@/lib/plans";
import { useIsWide, useTheme } from "@/lib/theme";
import type { MyPlan, Plan, Plans as AllPlans } from "@/lib/types";

const CARD = 230;

export default function PlansPage() {
  const { plan_state = "open" } = useCompany();
  const { isAdmin } = useRights();
  const has = useFeature("plans");
  if (!has) return <Redirect href="/settings" />;
  return plan_state === "open" || !isAdmin ? <Plans /> : <ChoosePlan />;
}

/** What each plan has, one card for each. */
function Plans() {
  const { t } = useTranslation();
  const has = useFeature("plans");
  const wide = useIsWide();
  const mine = usePlan(has);
  const all = usePlans(has);
  const [chosen, setChosen] = useState<Months | null>(null);
  const months = chosen ?? mine.data?.months ?? 1;
  const choice = (
    <Choice<Months>
      name={t("plans.title")}
      value={months}
      onChange={setChosen}
      options={[
        { value: 1, label: t("plans.monthly") },
        { value: 6, label: t("plans.semester") },
      ]}
    />
  );
  return (
    <Screen
      title={t("plans.title")}
      narrow={wide ? undefined : "panels"}
      actions={wide && <View style={{ width: 240 }}>{choice}</View>}
    >
      {!wide && choice}
      <Fetched query={all} placeholder={<SkeletonList rows={3} height={260} />}>
        {(offer) => (
          <Fetched
            query={mine}
            placeholder={<SkeletonList rows={3} height={260} />}
          >
            {(plan) => <Cards offer={offer} mine={plan} months={months} />}
          </Fetched>
        )}
      </Fetched>
    </Screen>
  );
}

function Cards({
  offer: { plans, currency },
  mine,
  months,
}: {
  offer: AllPlans;
  mine: MyPlan;
  months: Months;
}) {
  const { t } = useTranslation();
  const words = useWords();
  const wide = useIsWide();
  const { isAdmin } = useRights();
  const { name, kind, needs_plan } = useCompany();
  const suggested = suggestedOf(plans, kind)?.id;
  const [compares, setCompares] = useState(false);
  const support = useCredits().data?.support.email;
  const free = months === 6 ? monthsFree(plans) : 0;
  const most = Math.max(...plans.map(({ limits }) => limits.people ?? 0));
  const billed = [
    t(months === 6 ? "plans.billed6" : "plans.billed1", words),
    free > 0 && t("plans.free", { count: free }),
  ]
    .filter(Boolean)
    .join(" ");
  // The free one is the last on a phone, where what is sold comes first
  const paid = plans.filter((plan) => !isFree(plan));
  const shown = needs_plan
    ? paid
    : wide
      ? plans
      : [...paid, ...plans.filter(isFree)];
  const canChange = isAdmin && isOpen(mine);
  return (
    <View style={{ gap: 14 }}>
      {!isOpen(mine) ? (
        <Notice tone="late">{t("plans.closed")}</Notice>
      ) : (
        !isAdmin && <Text tone="muted">{t("plans.onlyAdmins")}</Text>
      )}
      <Text tone="muted" style={!wide && { textAlign: "center" }}>
        {billed}
      </Text>
      <View
        style={{
          flexDirection: wide ? "row" : "column",
          flexWrap: wide ? "wrap" : undefined,
          alignItems: "stretch",
          gap: 14,
        }}
      >
        {shown.map((plan) => (
          <Card
            key={plan.id}
            plan={plan}
            isSuggested={plan.id === suggested}
            plans={plans}
            mine={mine}
            months={months}
            currency={currency}
            canChange={canChange}
          />
        ))}
      </View>
      <Row style={{ justifyContent: "center" }}>
        <Button
          icon={compares ? "chevron-up" : "chevron-down"}
          label={t(compares ? "plans.compareLess" : "plans.compare")}
          onPress={() => setCompares(!compares)}
        />
      </Row>
      <Reveal open={compares} gap={14}>
        <Panel style={{ padding: wide ? 10 : 6 }}>
          <LimitTable
            plans={plans}
            shown={needs_plan ? paid : plans}
            marked={suggested}
            names={COMPARED}
          />
        </Panel>
      </Reveal>
      {!!support && (
        <Row wrap style={{ justifyContent: "center" }}>
          <Text tone="muted">{t("plans.bigger", { count: most })}</Text>
          <Button
            icon="mail"
            label={t("plans.contact")}
            onPress={() =>
              Linking.openURL(
                `mailto:${support}?subject=${encodeURIComponent(t("plans.contactSubject", { name }))}`
              )
            }
          />
        </Row>
      )}
    </View>
  );
}

const COMPARED: Compared[] = [
  "people",
  "ai",
  "forms",
  "payers",
  "records",
  "history",
  "connections",
  "support",
];

function Card({
  plan,
  isSuggested,
  plans,
  mine,
  months,
  currency,
  canChange,
}: {
  plan: Plan;
  isSuggested: boolean;
  plans: Plan[];
  mine: MyPlan;
  months: Months;
  currency: string;
  canChange: boolean;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const wide = useIsWide();
  const say = usePerk(plans);
  const move = moveTo(plan, months, mine, plans);
  const name = planName(plan);
  const before = plans[plans.indexOf(plan) - 1];
  const isMain = isSuggested && move !== "current";
  const label =
    move === "current"
      ? t("plans.current")
      : move === "begin"
        ? t(mine.trial_days ? "plans.try" : "plans.begin", { plan: name })
        : t("plans.moveTo", { plan: name });
  const button = (move === "current" || canChange) && (
    <Button
      isLink={move !== "current"}
      kind={isMain ? "main" : "quiet"}
      roomy
      label={label}
      disabled={move === "current"}
      onPress={() =>
        router.navigate(
          (move === "cancel"
            ? "/plan"
            : `/plans/${plan.id}?months=${months}`) as "/"
        )
      }
    />
  );
  return (
    <Panel
      style={[
        { gap: 12, padding: 18 },
        wide && { flexGrow: 1, flexBasis: CARD },
        isSuggested && { borderColor: theme.accent, borderWidth: 2 },
      ]}
    >
      <View>
        <Text kind="heading" accessibilityRole="header" aria-level={2}>
          {name}
        </Text>
        {/* Two lines in all of them, so that the prices are in line */}
        <Text tone="muted" style={wide && { minHeight: 42 }}>
          {planAbout(plan)}
        </Text>
      </View>
      <Row wrap gap={6} style={{ alignItems: "baseline" }}>
        <Text kind="figure" style={{ fontSize: 32, lineHeight: 38 }}>
          {price(isFree(plan) ? 0 : priceOf(plan, months), currency)}
        </Text>
        <Text tone="muted">
          {t(months === 6 && !isFree(plan) ? "plans.each6" : "plans.eachMonth")}
        </Text>
      </Row>
      {button}
      <View style={{ gap: 9 }}>
        {before && (
          <Text kind="strong">
            {t("plans.everythingOf", { plan: planName(before) })}
          </Text>
        )}
        {perksOf(plan, plans).map((perk) => (
          <Check key={perk.is}>{say(perk)}</Check>
        ))}
      </View>
    </Panel>
  );
}
