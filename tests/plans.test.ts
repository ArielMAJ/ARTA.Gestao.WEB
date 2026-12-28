import {
  comparedFor,
  daysLeft,
  extraOf,
  isOpen,
  moreAi,
  monthsFree,
  moveTo,
  nextFor,
  nextForAi,
  nextPayment,
  perksOf,
  suggestedOf,
  timesOf,
} from "../src/lib/plans";
import { price } from "../src/lib/plan-names";
import i18n from "../src/i18n";
import type { MyPlan, Plan } from "../src/lib/types";

const plan = (
  id: string,
  month: number,
  week: number,
  [people, forms, payers, records, connections, history_days, support_days]: [
    number,
    number,
    number,
    number,
    number,
    number,
    number,
  ]
): Plan => ({
  id,
  name: id,
  prices: month ? { 1: month, 6: month * 5 } : {},
  week,
  session: 1,
  limits: {
    people,
    forms,
    payers,
    records,
    connections,
    history_days,
    support_days,
  },
  referral_percent: 0,
  is_highlighted: id === "team",
});
const FREE = plan("free", 0, 0.15, [1, 1, 1, 30, 0, 3, 0]);
const ESSENTIAL = plan("essential", 5900, 1, [1, 2, 3, 100, 0, 7, 5]);
const TEAM = plan("team", 14900, 4, [3, 5, 15, 500, 1, 15, 3]);
const COMPANY = plan("company", 34900, 10, [10, 15, 60, 2000, 3, 30, 2]);
const PLANS = [FREE, ESSENTIAL, TEAM, COMPANY];

const mine = (
  now: Plan,
  months: 1 | 6 | null = null,
  more: Partial<MyPlan> = {}
): MyPlan => ({
  mode: "on",
  plan: now,
  status: months ? "active" : "free",
  months,
  price: months && now.prices[months]!,
  currency: "BRL",
  trial_ends_at: null,
  period_ends_at: null,
  ends_at_period: false,
  trial_days: 7,
  refused_trial: null,
  discount: null,
  code: "",
  invited: [],
  uses: {},
  ...more,
});

it("says what each plan has over the one before, as in the cards", () => {
  const names = (one: Plan) => perksOf(one, PLANS).map(({ is }) => is);
  expect(names(FREE)).toEqual(["size", "aiLittle", "data"]);
  expect(names(ESSENTIAL)).toEqual(["aiWeekly", "kinds", "history", "support"]);
  expect(names(TEAM)).toEqual([
    "aiTimes",
    "people",
    "kinds",
    "connections",
    "support",
  ]);
});

it("compares the use of the AI with the first paid plan", () => {
  expect(PLANS.map((one) => timesOf(one, PLANS))).toEqual([null, 1, 4, 10]);
});

it("says the free months only when they are whole and the same in all", () => {
  expect(monthsFree(PLANS)).toBe(1);
  expect(monthsFree([FREE, { ...TEAM, prices: { 1: 100, 6: 550 } }])).toBe(0);
  expect(
    monthsFree([FREE, ESSENTIAL, { ...TEAM, prices: { 1: 100, 6: 400 } }])
  ).toBe(0);
  expect(monthsFree([FREE])).toBe(0);
});

it("finds the first plan that allows more", () => {
  expect(nextFor("people", "free", PLANS)?.id).toBe("team");
  expect(nextFor("payers", "free", PLANS)?.id).toBe("essential");
  expect(nextFor("connections", "essential", PLANS)?.id).toBe("team");
  expect(nextFor("people", "company", PLANS)).toBeUndefined();
});

it("finds the first plan with more use of the AI", () => {
  expect(nextForAi("free", PLANS)?.id).toBe("essential");
  expect(nextForAi("team", PLANS)?.id).toBe("company");
  expect(nextForAi("company", PLANS)).toBeUndefined();
  expect(moreAi(FREE, ESSENTIAL)).toBe(6.5);
  expect(moreAi(ESSENTIAL, TEAM)).toBe(4);
  expect(moreAi(TEAM, COMPANY)).toBe(2.5);
});

it("begins the comparison with what ended, once", () => {
  expect(comparedFor("payers")).toEqual(["payers", "ai", "forms"]);
  expect(comparedFor("records")).toEqual(["records", "payers", "ai"]);
});

describe("What the button of a plan does", () => {
  it.each([
    ["the free one, for who has it", FREE, 1, mine(FREE), "current"],
    ["the free one, in six months", FREE, 6, mine(FREE), "current"],
    ["the first plan", TEAM, 1, mine(FREE), "begin"],
    ["the same", TEAM, 1, mine(TEAM, 1), "current"],
    ["a larger one", COMPANY, 1, mine(TEAM, 1), "now"],
    ["a smaller one", ESSENTIAL, 1, mine(TEAM, 1), "less"],
    ["the same, for six months", TEAM, 6, mine(TEAM, 1), "now"],
    ["the same, each month again", TEAM, 1, mine(TEAM, 6), "less"],
    ["a larger one, for less time", COMPANY, 1, mine(TEAM, 6), "now"],
    ["a smaller one, for longer", ESSENTIAL, 6, mine(TEAM, 1), "less"],
    ["back to the free one", FREE, 1, mine(TEAM, 1), "cancel"],
  ] as const)("%s", (_, one, months, now, move) => {
    expect(moveTo(one, months, now, PLANS)).toBe(move);
  });
});

it("only sells to who already has a plan when it is closing", () => {
  expect(isOpen(mine(FREE))).toBe(true);
  expect(isOpen(mine(FREE, null, { mode: "subscribers" }))).toBe(false);
  expect(isOpen(mine(TEAM, 1, { mode: "subscribers" }))).toBe(true);
  expect(isOpen(mine(TEAM, 1, { mode: "off" }))).toBe(false);
});

it("takes the discount from the next payment", () => {
  expect(nextPayment(mine(TEAM, 1))).toBe(14900);
  const discount = { percent: 15, source: "referrals" as const };
  expect(nextPayment(mine(TEAM, 1, { discount }))).toBe(12665);
});

it("says how much more a pack gives", () => {
  const packs = (...prices: number[]) =>
    [2000, 5500, 12000].map((credits, at) => ({ credits, price: prices[at] }));
  const reais = packs(2000, 5000, 10000);
  expect(reais.map((one) => extraOf(one, reais))).toEqual([0, 10, 20]);
  // Against the smallest one, and not against what a real is worth
  const dollars = packs(700, 1500, 2900);
  expect(dollars.map((one) => extraOf(one, dollars))).toEqual([0, 28, 45]);
});

it("counts the days until something ends", () => {
  const now = Date.parse("2026-12-27T12:00:00Z");
  expect(daysLeft("2027-01-26T11:59:00Z", now)).toBe(30);
  expect(daysLeft("2026-12-27T13:00:00Z", now)).toBe(1);
  expect(daysLeft("2026-12-20T13:00:00Z", now)).toBe(0);
});

it("suggests the first paid plan to one person, and the highlighted to a company", () => {
  expect(suggestedOf(PLANS, "personal")?.id).toBe("essential");
  expect(suggestedOf(PLANS, "company")?.id).toBe("team");
  expect(suggestedOf([FREE], "personal")).toBeUndefined();
});

it.each([
  ["pt-BR", "US$ 49", "US$ 49,50", "R$ 149"],
  ["en", "US$49", "US$49.50", "R$149"],
  ["es", "49 US$", "49,50 US$", "149 R$"],
])("says which dollar it is in %s", async (language, whole, cents, reais) => {
  await i18n.changeLanguage(language);
  const plain = (text: string) => text.replace(/\s/g, " ");
  expect(plain(price(4900, "USD"))).toBe(whole);
  expect(plain(price(4950, "USD"))).toBe(cents);
  expect(plain(price(14900, "BRL"))).toBe(reais);
});
