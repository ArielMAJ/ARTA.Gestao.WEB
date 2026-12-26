import {
  availableOf,
  isShort,
  meteredPrice,
  readAmount,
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
  prices: { photo: 3, audio: 2, audio_long: 3, text: 1, question: 2, mcp: 1 },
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
  expect(isShort(has({ credits: 1 }), "capture")).toBe(false);
  expect(isShort(has({ credits: 1 }), "assistant")).toBe(true);
  expect(isShort(has({}), "capture")).toBe(true);
  expect(isShort(has({ unlimited: true }), "capture")).toBe(false);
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
