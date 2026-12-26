import { monthsFrom } from "./dates";

/** How many months the API gives, and the chart shows */
export const MONTHS = 6;
/** Spaces between the lines. Always the same number, so that they never move */
export const STEPS = 4;
/** The API begins in 2000-01, which is the first month of this window */
const FIRST_END = "2000-06";

/** Easy to count with: 0, 15, 30, 45, 60 */
const ROUND = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/**
 * What each line of the scale is worth, so that `most` fits in it. Zero when there is
 * nothing to measure. `smallest` is one cent, or 1 where there are no cents.
 */
export function stepFor(most: number, smallest = 0.01): number {
  if (!(most > 0)) return 0;
  const least = Math.max(most / STEPS, smallest);
  // In the smallest unit, as 0.1 + 0.2 isn't 0.3
  const units = least / smallest;
  const size = 10 ** Math.floor(Math.log10(units));
  const step = ROUND.map((one) => one * size).find(
    (one) => Number.isInteger(one) && one >= units - 1e-6
  )!;
  return Number((step * smallest).toFixed(2));
}

const count = (month: string) => {
  const [year, index] = month.split("-").map(Number);
  return year * 12 + index;
};
const later = (one: string, other: string) => (one > other ? one : other);

/** The window can't end after this one: now, or the month that was chosen after it. */
export const latestEnd = (month: string, now: string) => later(month, now);

/** The window some pages before or after, without passing the first and the last. */
export function moveWindow(end: string, pages: number, latest: string): string {
  const next = monthsFrom(end, pages * MONTHS);
  return later(FIRST_END, next > latest ? latest : next);
}

export const canGoBack = (end: string) => end > FIRST_END;

/** Goes only as many pages as it takes to include the month, or stays where it is. */
export function windowWith(month: string, end: string, latest: string): string {
  const pages = Math.ceil((count(month) - count(end)) / MONTHS);
  return pages ? moveWindow(end, pages, latest) : end;
}
