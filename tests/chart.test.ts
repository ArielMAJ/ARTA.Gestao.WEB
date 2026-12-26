import i18n from "../src/i18n";
import {
  STEPS,
  canGoBack,
  latestEnd,
  moveWindow,
  stepFor,
  windowWith,
} from "../src/lib/chart";
import { periodTitle } from "../src/lib/dates";
import { setCurrency, shortMoney, smallestMoney } from "../src/lib/money";

beforeEach(() => {
  setCurrency("BRL");
  return i18n.changeLanguage("pt-BR");
});

describe("The scale", () => {
  it.each([
    [13650.55, 4000],
    [16000, 4000],
    [16000.01, 5000],
    [6951, 2000],
    [950, 250],
    [2, 0.5],
    [0.05, 0.02],
    [0.01, 0.01],
    [12_345_678.9, 4_000_000],
    [999_999_999.99, 250_000_000],
  ])("of %d goes by %d", (most, step) => {
    expect(stepFor(most)).toBe(step);
  });

  it("has nothing to measure when nothing happened", () => {
    expect(stepFor(0)).toBe(0);
    expect(stepFor(NaN)).toBe(0);
  });

  it("fits everything, without being much taller than it", () => {
    for (let most = 0.04; most < 1e10; most *= 1.13) {
      const top = stepFor(most) * STEPS;
      expect(top).toBeGreaterThanOrEqual(most - 1e-6);
      expect(top).toBeLessThanOrEqual(Math.max(most * 1.7, 0.08));
    }
  });

  it("has no parts of the smallest money", () => {
    setCurrency("PYG");
    expect(smallestMoney()).toBe(1);
    expect(stepFor(5, smallestMoney())).toBe(2);
    expect(stepFor(9, smallestMoney())).toBe(3);
  });

  it("is written in short", () => {
    const plain = (value: number, withSymbol?: boolean) =>
      shortMoney(value, withSymbol).replace(/\s/g, " ");
    expect(plain(0)).toBe("R$ 0");
    expect(plain(750)).toBe("R$ 750");
    expect(plain(4500)).toBe("R$ 4,5 mil");
    expect(plain(4500, false)).toBe("4,5 mil");
    expect(plain(12_000_000)).toBe("R$ 12 mi");
    expect(plain(0.5)).toBe("R$ 0,50");
  });
});

describe("The window of months", () => {
  const NOW = "2026-12";

  it("goes six months at a time, and ends at the latest one", () => {
    expect(moveWindow(NOW, -1, NOW)).toBe("2026-06");
    expect(moveWindow("2026-06", -1, NOW)).toBe("2025-12");
    expect(moveWindow("2026-06", 1, NOW)).toBe(NOW);
    expect(moveWindow("2026-09", 1, NOW)).toBe(NOW);
  });

  it("begins at 2000-01 at the earliest", () => {
    expect(moveWindow("2000-08", -1, NOW)).toBe("2000-06");
    expect(canGoBack("2000-07")).toBe(true);
    expect(canGoBack("2000-06")).toBe(false);
    expect(windowWith("1999-12", "2000-06", NOW)).toBe("2000-06");
  });

  it("can end at a month that is still to come, when it was chosen", () => {
    expect(latestEnd("2026-03", NOW)).toBe(NOW);
    expect(latestEnd("2027-02", NOW)).toBe("2027-02");
  });

  it("stays where it is while the month is in it", () => {
    for (const month of ["2026-01", "2026-03", "2026-06"]) {
      expect(windowWith(month, "2026-06", NOW)).toBe("2026-06");
    }
  });

  it("goes after a month that is out of it", () => {
    expect(windowWith("2025-12", "2026-06", NOW)).toBe("2025-12");
    expect(windowWith("2024-08", "2026-06", NOW)).toBe("2024-12");
    expect(windowWith("2026-07", "2026-06", NOW)).toBe(NOW);
    expect(windowWith("2027-01", NOW, "2027-01")).toBe("2027-01");
  });
});

describe("The period", () => {
  it.each([
    ["en", "Jul – Dec 2026", "Aug 2026 – Jan 2027"],
    ["pt-BR", "Jul – dez de 2026", "Ago de 2026 – jan de 2027"],
    ["es", "Jul – dic de 2026", "Ago de 2026 – ene de 2027"],
  ])("in %s says the years once, or both", async (language, one, two) => {
    await i18n.changeLanguage(language);
    expect(periodTitle("2026-07", "2026-12")).toBe(one);
    expect(periodTitle("2026-08", "2027-01")).toBe(two);
  });
});
