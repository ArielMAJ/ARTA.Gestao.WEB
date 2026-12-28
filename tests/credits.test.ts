import i18n from "../src/i18n";
import { plainDay, untilThen } from "../src/lib/dates";
import {
  availableOf,
  extrasOf,
  hasBars,
  isShort,
  meteredPrice,
  nearest,
  shown,
  percentUsed,
  readAmount,
  spendable,
  stopOf,
  writeAmount,
} from "../src/lib/credits";
import type { Credits } from "../src/lib/types";

const has = (more: Partial<Credits>): Credits => ({
  credits: 0,
  allowance: 0,
  allowance_left: 0,
  allowance_period: "day",
  allowance_resets_at: "2026-12-26T03:00:00Z",
  daily_limit: null,
  used_today: 0,
  day_resets_at: "2026-12-26T03:00:00Z",
  unlimited: false,
  prices: { photo: 3, audio: 2, audio_long: 3, question: 2, mcp: 1 },
  support: { name: "", email: "", link: "" },
  ...more,
});

it("counts the free ones, and stops at the limit of the day", () => {
  expect(availableOf(has({ credits: 5, allowance_left: 2 }))).toBe(7);
  const limited = { credits: 50, daily_limit: 10 };
  expect(availableOf(has({ ...limited, used_today: 6 }))).toBe(4);
  // The limit can be made smaller after it was used
  expect(availableOf(has({ ...limited, used_today: 12 }))).toBe(0);
});

it("is short when not even the cheapest thing can be done", () => {
  expect(isShort(has({ credits: 2 }))).toBe(false);
  expect(isShort(has({ credits: 1 }))).toBe(true);
  expect(isShort(has({}))).toBe(true);
  expect(isShort(has({ unlimited: true }))).toBe(false);
});

it("reads what is written in the settings", () => {
  expect(["", " ", "0", "30"].map((text) => readAmount(text))).toEqual([
    null,
    null,
    0,
    30,
  ]);
  for (const wrong of ["-1", "1.5", "abc", "1000001", "99999999"]) {
    expect(readAmount(wrong)).toBeUndefined();
  }
});

it("reads and writes money", () => {
  expect(
    ["", "0", "10", "10,5", "8,67", "1.250,00", "1,250.00"].map((text) =>
      readAmount(text, "BRL")
    )
  ).toEqual([null, 0, 1000, 1050, 867, 125_000, 125_000]);
  for (const wrong of ["-1", "abc", ",", "10000,01", "99999999"]) {
    expect(readAmount(wrong, "BRL")).toBeUndefined();
  }
  for (const amount of [0, 5, 867, 125_000]) {
    expect(readAmount(writeAmount(amount, "BRL"), "BRL")).toBe(amount);
  }
});

it("has the same prices as the server", () => {
  const rules = {
    currency: "BRL",
    rate: 5.5,
    times: 10,
    minimum: 5,
    step: 5,
    most: 1000,
  };
  expect([0, 0.001, 0.02, 1].map((cost) => meteredPrice(rules, cost))).toEqual([
    5, 15, 115, 1000,
  ]);
});

it("only says that it ended when it did", () => {
  const of = (left: number) => percentUsed(left, 1000);
  expect([1000, 999, 620, 1, 0, -5].map(of)).toEqual([0, 1, 38, 99, 100, 100]);
  expect(percentUsed(0, 0)).toBe(100);
});

const week = (more: Partial<Credits>): Credits =>
  has({
    allowance: 100,
    allowance_period: "week",
    allowance_left: 80,
    ...more,
  });
const session = (left: number) => ({
  allowance: 40,
  left,
  resets_at: "2026-12-26T19:40:00Z",
});

it("has bars only with something that comes back each week", () => {
  expect(hasBars(week({}))).toBe(true);
  expect(hasBars(week({ unlimited: true }))).toBe(false);
  expect(hasBars(week({ allowance: 0 }))).toBe(false);
  expect(hasBars(has({ allowance: 10 }))).toBe(false);
});

it("uses the credits only as the company chose", () => {
  const spending = { enabled: true, monthly_limit: null, used_this_month: 30 };
  expect(spendable(week({ credits: 50 }))).toBe(50);
  expect(spendable(week({ credits: 50, spending }))).toBe(50);
  const limited = { ...spending, monthly_limit: 40 };
  expect(spendable(week({ credits: 50, spending: limited }))).toBe(10);
  const over = { ...spending, monthly_limit: 20 };
  expect(spendable(week({ credits: 50, spending: over }))).toBe(0);
  const off = { ...spending, enabled: false };
  expect(spendable(week({ credits: 50, spending: off }))).toBe(0);
});

it("says what ended, and until when", () => {
  expect(stopOf(week({}))).toBeNull();
  expect(stopOf(week({ session: session(5) }))).toBeNull();
  expect(stopOf(week({ session: session(0) }))).toEqual({
    limit: "session",
    resets_at: "2026-12-26T19:40:00Z",
    hasCredits: false,
  });
  const ended = { allowance_left: 0, session: session(20) };
  expect(stopOf(week(ended))).toMatchObject({
    limit: "week",
    resets_at: "2026-12-26T03:00:00Z",
  });
  const off = { enabled: false, monthly_limit: null, used_this_month: 0 };
  const waiting = week({ ...ended, credits: 90, spending: off });
  expect(stopOf(waiting)?.hasCredits).toBe(true);
  expect(stopOf(week({ ...ended, credits: 90 }))).toBeNull();
});

it("says which limit is closer to its end", () => {
  expect(nearest(week({ allowance_left: 10, session: null }))).toMatchObject({
    limit: "week",
    resets_at: "2026-12-26T03:00:00Z",
  });
  const almost = { allowance_left: 1000, session: session(1) };
  expect(nearest(week(almost))).toMatchObject({
    limit: "session",
    resets_at: "2026-12-26T19:40:00Z",
  });
});

it("puts together the credits of the same kind", () => {
  const grant = (kind: string, left: number, day: number) => ({
    kind,
    left,
    amount: 10,
    expires_at: `2027-01-${day}T00:00:00Z`,
  });
  const grants = [
    grant("bonus", 0, 10),
    grant("referral", 4, 11),
    grant("bought", 10, 12),
    grant("referral", 6, 13),
  ];
  expect(extrasOf(week({ credits: 25, grants }))).toEqual({
    groups: [
      { ...grant("referral", 10, 11), amount: 20 },
      grant("bought", 10, 12),
    ],
    rest: 5,
  });
  // They aren't changed, as they are also in the memory of the app
  expect(grants[1].left).toBe(4);
  expect(extrasOf(week({}))).toEqual({ groups: [], rest: 0 });
});

it("says when something comes back", async () => {
  await i18n.changeLanguage("pt-BR");
  const now = new Date("2026-12-26T12:00:00Z");
  const after = (minutes: number) =>
    untilThen(new Date(now.getTime() + minutes * 60_000).toISOString(), now);
  expect([-3, 5, 60, 130].map(after)).toEqual([
    "em 1 min",
    "em 5 min",
    "em 1 h",
    "em 2 h 10 min",
  ]);
  expect(after(48 * 60)).toMatch(/^segunda-feira, \d\d:\d\d$/);
  expect(plainDay("2027-01-26T12:00:00Z", now)).toBe("26 de janeiro de 2027");
  expect(plainDay("2026-12-30T12:00:00Z", now)).toBe("30 de dezembro");
});

it("never says what the AI costs, only how much of it was used", () => {
  expect(shown(25, 100, "BRL")).toBe("25%");
  expect(shown(0, 100, "BRL")).toBe("0%");
  expect(shown(25, 100)).toBe("25");
});
