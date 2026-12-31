import { changeLanguage } from "i18next";
import { dayName, isNewDay, sameDay, saidAt } from "../src/lib/dates";
import "../src/i18n";

const now = new Date(2026, 11, 28, 9, 30);
const at = (day: number, hour = 14, month = 11) =>
  new Date(2026, month, day, hour, 20).toISOString();

beforeAll(() => changeLanguage("pt-BR"));

it("names the days that are close, and dates the others", () => {
  expect(dayName(at(28, 0), now)).toBe("Hoje");
  expect(dayName(at(27, 23), now)).toBe("Ontem");
  expect(dayName(at(26), now)).toBe("26 de dezembro");
});

it("only says the time of what is close, or of what someone said", () => {
  expect(sameDay(at(27), now)).toBe("Ontem, 14:20");
  expect(sameDay(at(3, 14, 0), now)).toBe("3 de janeiro");
  expect(saidAt(at(27), now)).toBe("ontem, 14:20");
  expect(saidAt(at(3, 14, 0), now)).toBe("3 de janeiro, 14:20");
});

it("a month keeps its capital letter in English", async () => {
  await changeLanguage("en");
  expect(saidAt(at(28), now)).toMatch(/^today, /);
  expect(saidAt(at(3), now)).toMatch(/^December 3, /);
  await changeLanguage("pt-BR");
});

it("a day begins at midnight where the person is", () => {
  expect(isNewDay(at(28, 0))).toBe(true);
  expect(isNewDay(at(28, 0), at(27, 23))).toBe(true);
  expect(isNewDay(at(28, 23), at(28, 0))).toBe(false);
});
