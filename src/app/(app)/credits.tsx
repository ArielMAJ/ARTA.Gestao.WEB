import { Redirect, router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { SkeletonList } from "@/components/Marks";
import { Bar } from "@/components/PlanLimits";
import { Check, RadioCard } from "@/components/PlanParts";
import { Failed } from "@/components/Toasts";
import {
  Button,
  Empty,
  Fetched,
  Panel,
  Row,
  Screen,
  Text,
} from "@/components/ui";
import { useRights } from "@/lib/company";
import { percentUsed } from "@/lib/credits";
import { useChange, useCredits, usePlan, usePlans } from "@/lib/data";
import { untilThen } from "@/lib/dates";
import { leaveToPay } from "@/lib/leave-to-pay";
import { useFeature } from "@/lib/me";
import { number } from "@/lib/money";
import { planName, price } from "@/lib/plan-names";
import { extraOf, isFree, isOpen, timesOf } from "@/lib/plans";
import type { MyPlan, Plans } from "@/lib/types";

/** Credits that are bought once, for when the limits end. */
export default function BuyCredits() {
  const { t } = useTranslation();
  const has = useFeature("plans");
  const { isAdmin } = useRights();
  const mine = usePlan(has);
  const all = usePlans(has);
  const credits = useCredits().data;
  if (!has || !isAdmin) return <Redirect href="/usage" />;
  const share =
    credits && percentUsed(credits.allowance_left, credits.allowance);
  return (
    <Screen title={t("plans.credits.title")} narrow="panels">
      {credits && credits.allowance > 0 && !credits.unlimited && (
        <Panel>
          <Bar
            isMain
            label={t("limits.week")}
            share={share ?? 0}
            value={t("limits.used", { share })}
            note={`${t("limits.renews", {
              when: untilThen(credits.allowance_resets_at),
            })}. ${t("plans.credits.goOn")}`}
          />
        </Panel>
      )}
      <Fetched query={all} placeholder={<SkeletonList rows={3} height={70} />}>
        {(offer) => (
          <Fetched
            query={mine}
            placeholder={<SkeletonList rows={3} height={70} />}
          >
            {(plan) => <Packs offer={offer} mine={plan} />}
          </Fetched>
        )}
      </Fetched>
    </Screen>
  );
}

function Packs({ offer, mine }: { offer: Plans; mine: MyPlan }) {
  const { t, i18n } = useTranslation();
  const { packs, currency, plans, bought_days: days } = offer;
  const [chosen, setChosen] = useState(
    packs[Math.min(1, packs.length - 1)]?.id
  );
  const buy = useChange<void, { url: string }>(() => [
    "plan/credits",
    { body: { pack: chosen, language: i18n.language } },
  ]);
  const pack = packs.find(({ id }) => id === chosen);
  const seePlans = (
    <Button
      isLink
      label={t("plans.see")}
      onPress={() => router.navigate("/plans" as "/")}
    />
  );
  if (!isOpen(mine) || !pack) return <Empty message={t("plans.closed")} />;
  if (mine.status === "free") {
    return (
      <Panel style={{ gap: 12 }}>
        <Text>{t("plans.credits.needsPlan")}</Text>
        <Row>{seePlans}</Row>
      </Panel>
    );
  }
  const base = plans.find((plan) => !isFree(plan));
  const now = plans.findIndex(({ id }) => id === mine.plan.id);
  const next = plans[now + 1];
  const times = next && timesOf(next, plans);
  return (
    <>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t("plans.credits.title")}
        style={{ gap: 10 }}
      >
        {packs.map((one) => {
          const extra = extraOf(one, packs);
          return (
            <RadioCard
              key={one.id}
              // Each credit is a cent of real, which says nothing to who pays in dollars
              title={
                currency === "BRL"
                  ? t("plans.credits.pack", {
                      amount: price(one.credits, currency),
                    })
                  : t("plans.credits.many", { amount: number(one.credits) })
              }
              text={
                extra
                  ? t("plans.credits.extra", { percent: extra })
                  : t("plans.credits.plain")
              }
              end={price(one.price, currency)}
              isChosen={one.id === chosen}
              onPress={() => setChosen(one.id)}
            />
          );
        })}
      </View>
      <Panel style={{ gap: 10 }}>
        {!!days && <Check>{t("plans.credits.lasts", { count: days })}</Check>}
        <Check>{t("plans.credits.after")}</Check>
        <Check>{t("plans.credits.once")}</Check>
      </Panel>
      <Failed error={buy.error} />
      <Button
        kind="main"
        roomy
        label={t("plans.credits.pay", { amount: price(pack.price, currency) })}
        busy={buy.isPending || buy.isSuccess}
        onPress={() =>
          buy.mutate(undefined, { onSuccess: ({ url }) => leaveToPay(url) })
        }
      />
      {next && base && !!times && (
        <Panel style={{ gap: 10 }}>
          <View>
            <Text kind="strong">{t("plans.credits.always")}</Text>
            <Text tone="muted">
              {t("plans.credits.alwaysText", {
                plan: planName(next),
                times: number(times),
                base: planName(base),
              })}
            </Text>
          </View>
          <Row>{seePlans}</Row>
        </Panel>
      )}
    </>
  );
}
