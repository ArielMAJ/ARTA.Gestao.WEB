import type { Kind, MyPlan, Plan } from "./types";

/** What the limits of a plan count, in the order that they are shown */
export const COUNTED = [
  "people",
  "forms",
  "payers",
  "records",
  "connections",
] as const;
export type LimitName = (typeof COUNTED)[number];
export type Months = 1 | 6;

const limitOf = (plan: Plan, name: string) => plan.limits[name] ?? 0;
export const isFree = (plan: Plan) => !Object.keys(plan.prices).length;
export const priceOf = (plan: Plan, months: Months): number =>
  plan.prices[months] ?? 0;

/** The first paid one, which the use of the AI of the others is compared to */
const baseOf = (plans: Plan[]) => plans.find((plan) => !isFree(plan));

/** The one that stands out: for one person, the first paid one. Any of them can be bought */
export const suggestedOf = (plans: Plan[], kind: Kind): Plan | undefined =>
  kind === "personal"
    ? baseOf(plans)
    : plans.find((plan) => plan.is_highlighted);

/** "4" times the use of the first paid plan. Null in the free one, which has almost none */
export function timesOf(plan: Plan, plans: Plan[]): number | null {
  const base = baseOf(plans)?.week;
  if (isFree(plan) || !base) return null;
  return Math.round((plan.week / base) * 10) / 10;
}

/** How many months aren't paid when six are paid at once. Zero when it isn't a whole one */
export function monthsFree(plans: Plan[]): number {
  const free = plans
    .filter((plan) => !isFree(plan))
    .map((plan) => 6 - priceOf(plan, 6) / priceOf(plan, 1));
  const [first] = free;
  return first > 0 &&
    Number.isInteger(first) &&
    free.every((one) => one === first)
    ? first
    : 0;
}

export type Perk =
  | { is: "aiLittle" | "aiWeekly" | "data" }
  | { is: "aiTimes"; times: number; base: string }
  | { is: "people" | "connections" | "history" | "support"; count: number }
  | { is: "kinds"; forms: number; payers: number }
  | { is: "size"; people: number; forms: number; payers: number };

/** What a plan has that the one before doesn't, in a few lines. */
export function perksOf(plan: Plan, plans: Plan[]): Perk[] {
  const [forms, payers, people] = ["forms", "payers", "people"].map((name) =>
    limitOf(plan, name)
  );
  if (isFree(plan)) {
    return [
      { is: "size", people, forms, payers },
      { is: "aiLittle" },
      { is: "data" },
    ];
  }
  const before = plans[plans.indexOf(plan) - 1];
  const more = (name: string) =>
    !before || limitOf(plan, name) > limitOf(before, name);
  const times = timesOf(plan, plans) ?? 1;
  const perks: Perk[] = [
    times > 1
      ? { is: "aiTimes", times, base: baseOf(plans)!.id }
      : { is: "aiWeekly" },
  ];
  if (more("people")) perks.push({ is: "people", count: people });
  perks.push({ is: "kinds", forms, payers });
  const connections = limitOf(plan, "connections");
  if (connections) perks.push({ is: "connections", count: connections });
  else perks.push({ is: "history", count: limitOf(plan, "history_days") });
  const days = limitOf(plan, "support_days");
  if (days) perks.push({ is: "support", count: days });
  return perks;
}

/** The first one, after the current one, that allows more of something. */
export function nextFor(
  name: LimitName,
  current: string,
  plans: Plan[]
): Plan | undefined {
  const now = plans.findIndex((plan) => plan.id === current);
  return plans
    .slice(now + 1)
    .find((plan) => limitOf(plan, name) > limitOf(plans[now], name));
}

/** The first one, after the current one, with more use of the AI. */
export function nextForAi(current: string, plans: Plan[]): Plan | undefined {
  const now = plans.findIndex((plan) => plan.id === current);
  return plans
    .slice(now + 1)
    .find((plan) => plan.week > (plans[now]?.week ?? 0));
}

/** How many times the use of the AI of one plan is in another, never rounded up */
export const moreAi = (from: Plan, to: Plan): number =>
  from.week ? Math.floor((to.week / from.week) * 2 + 1e-6) / 2 : 0;

/** The four lines that say the most about the difference, beginning with what ended */
export function comparedFor(name: LimitName): (LimitName | "ai")[] {
  const others: (LimitName | "ai")[] = ["payers", "ai", "forms", "people"];
  return [name, ...others.filter((one) => one !== name).slice(0, 2)];
}

/** What pressing the button of a plan does, for who is in another one. */
export function moveTo(
  plan: Plan,
  months: Months,
  mine: MyPlan,
  plans: Plan[]
): "current" | "begin" | "now" | "less" | "cancel" {
  if (
    mine.plan.id === plan.id &&
    (mine.status === "free" || mine.months === months)
  )
    return "current";
  if (mine.status === "free") return "begin";
  if (isFree(plan)) return "cancel";
  // The same rule of ARTA.Billing: something larger, or for longer, is paid today
  const rank = (id: string) => plans.findIndex((one) => one.id === id);
  const isMore =
    plan.id === mine.plan.id
      ? months > (mine.months ?? 1)
      : rank(plan.id) > rank(mine.plan.id);
  return isMore ? "now" : "less";
}

/** Whether something can be bought now */
export const isOpen = (mine: Pick<MyPlan, "mode" | "status">): boolean =>
  mine.mode === "on" || (mine.mode === "subscribers" && mine.status !== "free");

/** What the next payment is, with its discount */
export const nextPayment = ({ price, discount }: MyPlan): number =>
  Math.round(((price ?? 0) * (100 - (discount?.percent ?? 0))) / 100);

type Sold = { price: number; credits: number };

/** How much more use a pack gives for the same money than the one that gives the least */
export function extraOf(pack: Sold, packs: Sold[]): number {
  const gives = ({ price, credits }: Sold) => credits / price;
  const least = Math.min(...packs.map(gives));
  return Math.max(0, Math.round((gives(pack) / least - 1) * 100));
}

export const daysLeft = (iso: string, now = Date.now()): number =>
  Math.max(0, Math.ceil((new Date(iso).getTime() - now) / 86_400_000));

/** The day when the count of the month begins again */
export function nextMonth(now = new Date()): string {
  return new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString();
}
