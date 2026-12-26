import type { CreditAction, Credits } from "./types";

export const CREDIT_ACTIONS: CreditAction[] = [
  "photo",
  "audio",
  "audio_long",
  "text",
  "question",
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

/** An empty field is for "the usual one", or for no limit. Undefined when it is wrong */
export function readAmount(text: string): number | null | undefined {
  const written = text.trim();
  if (!written) return null;
  if (!/^\d{1,7}$/.test(written)) return undefined;
  const amount = Number(written);
  return amount <= 1_000_000 ? amount : undefined;
}
