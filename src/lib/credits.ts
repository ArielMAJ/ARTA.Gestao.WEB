import { cents, figure, number } from "./money";
import type { CreditAction, Credits, Metered } from "./types";

export const CREDIT_ACTIONS: CreditAction[] = [
  "photo",
  "audio",
  "audio_long",
  "text",
  "question",
  "mcp",
];

/** What each page can spend */
export const actionsFor = (page: "capture" | "assistant"): CreditAction[] =>
  page === "capture"
    ? ["photo", "audio", "audio_long", "text"]
    : ["question", "photo"];

/** The free ones too, which are used first, and never more than what is left of the day */
export function availableOf(credits: Credits): number {
  const has = credits.credits + credits.allowance_left;
  if (credits.daily_limit === null) return has;
  return Math.min(has, Math.max(0, credits.daily_limit - credits.used_today));
}

/** When not even the cheapest thing of the page can be done */
export const isShort = (
  credits: Credits,
  page: "capture" | "assistant"
): boolean =>
  !credits.unlimited &&
  availableOf(credits) <
    Math.min(...actionsFor(page).map((action) => credits.prices[action]));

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
