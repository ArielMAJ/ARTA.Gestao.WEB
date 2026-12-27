import { router } from "expo-router";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useRights } from "@/lib/company";
import { useCredits, usePlan, usePlans } from "@/lib/data";
import { plainDay, untilThen } from "@/lib/dates";
import {
  type Reached,
  type Stopped,
  planLimit,
  usePlanLimit,
} from "@/lib/plan-limit";
import { number } from "@/lib/money";
import { planName } from "@/lib/plan-names";
import {
  comparedFor,
  isOpen,
  moreAi,
  nextFor,
  nextForAi,
  nextMonth,
} from "@/lib/plans";
import { SkeletonList } from "./Marks";
import { Leaving } from "./motion";
import { useSpending } from "./PlanLimits";
import { LimitTable } from "./PlanParts";
import { Failed } from "./Toasts";
import { Button, Sheet, Text } from "./ui";

/** Opens over any page, when the plan doesn't allow more of what was being done. */
export function LimitSheet() {
  const reached = usePlanLimit();
  // It doesn't go on to the page of another company
  useEffect(() => planLimit.close, []);
  return (
    <Leaving>
      {reached &&
        ("stopped" in reached ? (
          <AiStopped now={reached} />
        ) : (
          <Shown reached={reached} />
        ))}
    </Leaving>
  );
}

const leaveTo = (path: "/plans" | "/credits") => {
  planLimit.close();
  router.navigate(path as "/");
};

/** The AI waits for the next session or week, unless there is a larger plan or credits. */
function AiStopped({ now: { stopped, resets_at } }: { now: Stopped }) {
  const { t } = useTranslation();
  const { isAdmin } = useRights();
  const mine = usePlan().data;
  const all = usePlans().data?.plans;
  const credits = useCredits().data;
  const spend = useSpending();
  const next = mine && all && nextForAi(mine.plan.id, all);
  const canBuy = isAdmin && !!mine && isOpen(mine);
  const canMove = canBuy && !!next;
  const isPaid = !!mine && mine.status !== "free";
  // It has some, and nobody said that they can be used
  const hasCredits =
    isAdmin && !!credits?.credits && credits.spending?.enabled === false;
  const when = resets_at
    ? t("limits.overText", { when: untilThen(resets_at) })
    : t("limits.overPlain");
  return (
    <Sheet
      open
      title={t(`limits.over.${stopped}`)}
      onClose={planLimit.close}
      footer={
        <>
          {canMove && (
            <Button
              kind="main"
              roomy
              label={t("plans.see")}
              onPress={() => leaveTo("/plans")}
            />
          )}
          {hasCredits ? (
            <Button
              kind={canMove ? undefined : "main"}
              roomy
              label={t("limits.goOn")}
              busy={spend.isPending}
              onPress={() =>
                spend.mutate(
                  {
                    enabled: true,
                    monthly_limit: credits.spending?.monthly_limit ?? null,
                  },
                  { onSuccess: planLimit.close }
                )
              }
            />
          ) : (
            canBuy &&
            isPaid && (
              <Button
                kind={canMove ? undefined : "main"}
                roomy
                label={t("limits.buy")}
                onPress={() => leaveTo("/credits")}
              />
            )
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
          <Text>
            {canMove
              ? `${when} ${t("limits.moveOn", {
                  plan: planName(next),
                  times: number(moreAi(mine.plan, next)),
                })}`
              : when}
          </Text>
          {!isAdmin && isOpen(mine) && <Text>{t("limits.askAdmin")}</Text>}
          {next && isOpen(mine) && (
            <LimitTable
              plans={all}
              shown={[
                all.find(({ id }) => id === mine.plan.id) ?? mine.plan,
                next,
              ]}
              names={["records", "forms", "payers", "price"]}
            />
          )}
          <Failed error={spend.error} />
        </>
      ) : (
        <SkeletonList rows={2} height={60} />
      )}
    </Sheet>
  );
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
              onPress={() => leaveTo("/plans")}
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
