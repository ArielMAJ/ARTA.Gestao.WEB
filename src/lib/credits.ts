import { cents, figure, number } from "./money";
import type { CreditAction, Credits, Grant, Metered } from "./types";

export const CREDIT_ACTIONS: CreditAction[] = [
  "photo",
  "audio",
  "audio_long",
  "question",
  "mcp",
];

/** The least that something said to the assistant costs */
const cheapestOf = ({ prices }: Credits) =>
  Math.min(prices.question, prices.photo);

/** The free ones too, which are used first, and never more than what is left of the day */
export function availableOf(credits: Credits): number {
  const has = credits.credits + credits.allowance_left;
  if (credits.daily_limit === null) return has;
  return Math.min(has, Math.max(0, credits.daily_limit - credits.used_today));
}

/** When not even the cheapest thing can be done */
export const isShort = (credits: Credits): boolean =>
  !credits.unlimited && availableOf(credits) < cheapestOf(credits);

/** Credits, or money when each one is a cent. */
export const worth = (amount: number, currency?: string | null): string =>
  currency ? cents(amount, currency) : number(amount);

/** In a field, as people write it */
export function writeAmount(
  amount: number | null,
  currency?: string | null
): string {
  if (amount === null) return "";
  return currency ? figure(amount / 100) : String(amount);
}

const MOST = 1_000_000;

/** An empty field is for "the usual one", or for no limit. Undefined when it is wrong */
export function readAmount(
  text: string,
  currency?: string | null
): number | null | undefined {
  const written = text.trim();
  if (!written) return null;
  if (currency) {
    // 1.250,00 and 1,250.00: only two numbers at the end are cents
    const [, whole, part = ""] =
      written.match(/^([\d.,]*?)(?:[.,](\d{1,2}))?$/) ?? [];
    const digits = whole?.replace(/[.,]/g, "");
    if (!digits || digits.length > 7) return undefined;
    const amount = Number(digits) * 100 + Number(part.padEnd(2, "0"));
    return amount <= MOST ? amount : undefined;
  }
  if (!/^\d{1,7}$/.test(written)) return undefined;
  const amount = Number(written);
  return amount <= MOST ? amount : undefined;
}

/** The same sum of ARTA.Credits, for the admin to see what it gives */
export function meteredPrice(rules: Metered, costUsd: number): number {
  const all = rules.minimum + costUsd * 100 * rules.rate * rules.times;
  // Without the dust of the sums, which would go up to the next step
  const steps = Math.ceil(Number((all / rules.step).toFixed(6)));
  return Math.min(steps * rules.step, rules.most);
}

/** From 0 to 100. Only what really ended is 100, and only what wasn't touched is 0 */
export function percentUsed(left: number, all: number): number {
  if (all <= 0 || left <= 0) return 100;
  if (left >= all) return 0;
  return Math.min(99, Math.max(1, Math.round((1 - left / all) * 100)));
}

/** What the AI costs is ours to know: with money, people see parts of what was used, and
 * with credits, how many. */
export const shown = (
  amount: number,
  all: number,
  currency?: string | null
): string => (currency ? `${percentUsed(all - amount, all)}%` : number(amount));

/** When what the company has is said in bars, and not in amounts */
export const hasBars = (credits: Credits): boolean =>
  !credits.unlimited &&
  credits.allowance > 0 &&
  credits.allowance_period === "week";

/** Of the credits, what the company lets the AI use now */
export function spendable(credits: Credits): number {
  const { spending } = credits;
  if (!spending) return credits.credits;
  if (!spending.enabled) return 0;
  if (spending.monthly_limit === null) return credits.credits;
  const left = spending.monthly_limit - spending.used_this_month;
  return Math.min(credits.credits, Math.max(0, left));
}

export interface Stop {
  limit: "session" | "week";
  resets_at: string | null;
  /** There are credits, and nobody said that they can be used */
  hasCredits: boolean;
}

/** The limit that ends first, and how much of it was used */
export function nearest({
  session,
  allowance,
  allowance_left,
  allowance_resets_at,
}: Credits): Pick<Stop, "limit" | "resets_at"> & { share: number } {
  const week = percentUsed(allowance_left, allowance);
  const own = session ? percentUsed(session.left, session.allowance) : 0;
  return session && own > week
    ? { limit: "session", share: own, resets_at: session.resets_at }
    : { limit: "week", share: week, resets_at: allowance_resets_at };
}

/** What ended, when nothing can be asked now */
export function stopOf(credits: Credits): Stop | null {
  const { session } = credits;
  const cheapest = cheapestOf(credits);
  const free = Math.min(
    credits.allowance_left,
    session?.left ?? credits.allowance_left
  );
  if (credits.unlimited || free + spendable(credits) >= cheapest) return null;
  const isSession = !!session && session.left < credits.allowance_left;
  return {
    limit: isSession ? "session" : "week",
    resets_at: isSession ? session.resets_at : credits.allowance_resets_at,
    hasCredits: credits.credits >= cheapest && !credits.spending?.enabled,
  };
}

/** One line for each kind, with the first of its dates. The rest never ends */
export function extrasOf(credits: Credits): { groups: Grant[]; rest: number } {
  const groups = new Map<string, Grant>();
  let ending = 0;
  for (const grant of credits.grants ?? []) {
    ending += grant.left;
    if (!grant.left) continue;
    const known = groups.get(grant.kind);
    if (known) {
      known.amount += grant.amount;
      known.left += grant.left;
    } else {
      groups.set(grant.kind, { ...grant });
    }
  }
  return {
    groups: [...groups.values()],
    rest: Math.max(0, credits.credits - ending),
  };
}
