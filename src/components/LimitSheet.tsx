import { router } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useRights } from "@/lib/company";
import { usePlan, usePlans } from "@/lib/data";
import { plainDay } from "@/lib/dates";
import { type Reached, planLimit, usePlanLimit } from "@/lib/plan-limit";
import { planName } from "@/lib/plan-names";
import { comparedFor, isOpen, nextFor, nextMonth } from "@/lib/plans";
import { SkeletonList } from "./Marks";
import { Leaving } from "./motion";
import { LimitTable } from "./PlanParts";
import { Button, Sheet, Text } from "./ui";

/** Opens over any page, when the plan doesn't allow more of what was being added. */
export function LimitSheet() {
  const reached = usePlanLimit();
  // It doesn't go on to the page of another company
  useEffect(() => planLimit.close, []);
  return <Leaving>{reached && <Shown reached={reached} />}</Leaving>;
}

function Shown({ reached: { limit, allowed } }: { reached: Reached }) {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const mine = usePlan().data;
  const all = usePlans().data?.plans;
  const next = mine && all && nextFor(limit, mine.plan.id, all);
  const plan = mine ? planName(mine.plan) : "";
  const canMove = isAdmin && !!next && isOpen(mine);
  const includes =
    limit === "connections" && !allowed
      ? t("plans.reached.none", { plan })
      : t("plans.reached.includes", {
          plan,
          amount: t(`plans.count.${limit}`, { count: allowed }),
        });
  const whatNow = () => {
    if (limit === "records")
      return t("plans.reached.renews", { day: plainDay(nextMonth()) });
    if (!next) return t("plans.reached.top");
    if (limit === "forms" || limit === "payers")
      return `${t("plans.reached.stay")} ${t("plans.reached.archive")}`;
    return t("plans.reached.moveOn", { plan: planName(next) });
  };
  return (
    <Sheet
      open
      title={t(`plans.reached.${limit}`)}
      onClose={planLimit.close}
      footer={
        <>
          {canMove && (
            <Button
              kind="main"
              roomy
              label={t("plans.see")}
              onPress={() => {
                planLimit.close();
                router.navigate("/plans" as "/");
              }}
            />
          )}
          <Button
            roomy
            label={t("plans.reached.notNow")}
            onPress={planLimit.close}
          />
        </>
      }
    >
      {mine && all ? (
        <>
          <Text>{`${includes} ${whatNow()}`}</Text>
          {!isAdmin && !!next && <Text>{t("plans.reached.ask")}</Text>}
          {next && (
            <LimitTable
              plans={all}
              shown={[
                all.find(({ id }) => id === mine.plan.id) ?? mine.plan,
                next,
              ]}
              names={[...comparedFor(limit), "price"]}
            />
          )}
        </>
      ) : (
        <SkeletonList rows={2} height={60} />
      )}
    </Sheet>
  );
}
