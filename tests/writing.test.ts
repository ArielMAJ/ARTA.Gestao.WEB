import i18n from "../src/i18n";
import { cleanCnpj, isCnpj, showCnpj } from "../src/lib/cnpj";
import { detectCurrency } from "../src/lib/currencies";
import {
  daysFrom,
  lastDay,
  maskDay,
  monthsFrom,
  readDay,
  weekDays,
  weeksOf,
} from "../src/lib/dates";
import { whatIsMissing } from "../src/lib/enough";
import {
  maskMoney,
  money,
  readMoney,
  readNumber,
  setCurrency,
  writeNumber,
} from "../src/lib/money";
import type { Form, FormField, Status } from "../src/lib/types";
import { keyFrom, readWritten } from "../src/lib/values";
import { toWav } from "../src/lib/wav";

beforeEach(() => i18n.changeLanguage("pt-BR"));

describe("A CNPJ", () => {
  it("is right with or without its marks, and with letters", () => {
    for (const one of ["11.222.333/0001-81", "11222333000181"]) {
      expect(isCnpj(one)).toBe(true);
    }
    // The example that the Receita Federal gives for the ones with letters
    expect(isCnpj("12.ABC.345/01DE-35")).toBe(true);
    for (const one of [
      "11222333000182",
      "11111111111111",
      "1122233300018",
      "",
    ]) {
      expect(isCnpj(one)).toBe(false);
    }
  });

  it("gets its marks while it is written", () => {
    expect(showCnpj("11222")).toBe("11.222");
    expect(showCnpj("1122233300")).toBe("11.222.333/00");
    expect(showCnpj("11222333000181")).toBe("11.222.333/0001-81");
    expect(cleanCnpj("12.abc.345/01de-35")).toBe("12ABC34501DE35");
  });
});

describe("Numbers", () => {
  it.each([
    ["1.250,50", "1250.50"],
    ["1,250.50", "1250.50"],
    ["R$ 1.250", "1250"],
    ["3,5", "3.5"],
    ["0,35", "0.35"],
    ["007", "7"],
    ["", ""],
    ["1.000.000", "1000000"],
    ["3,555", null],
    ["abc", null],
    ["-5", null],
    ["1e9", null],
  ])("%s", (text, value) => expect(readNumber(text)).toBe(value));

  it("are shown with the comma of the language", async () => {
    expect(writeNumber("3.50")).toBe("3,50");
    expect(writeNumber("200", true)).toBe("200,00");
    expect(writeNumber("", true)).toBe("");
    await i18n.changeLanguage("en");
    expect(writeNumber("3.50")).toBe("3.50");
  });
});

describe("Dates", () => {
  const now = new Date(2026, 11, 25);

  it("follow the order of the language", async () => {
    expect(readDay("13/12/2026", now)).toBe("2026-12-13");
    expect(readDay("13/12", now)).toBe("2026-12-13");
    expect(readDay("3-2-26", now)).toBe("2026-02-03");
    expect(readDay("2026-12-13", now)).toBe("2026-12-13");
    expect(readDay("31/02/2026", now)).toBeNull();
    expect(readDay("ontem", now)).toBeNull();
    await i18n.changeLanguage("en");
    expect(readDay("12/13/2026", now)).toBe("2026-12-13");
    expect(readDay("2026-12-13", now)).toBe("2026-12-13");
  });

  it("know the months", () => {
    expect(monthsFrom("2026-01", -1)).toBe("2025-12");
    expect(lastDay("2028-02")).toBe("2028-02-29");
  });
});

it("tells what is missing or wrong in a form", () => {
  const field = (key: string, type: FormField["type"], required = false) =>
    ({ key, type, required, options: [] }) as unknown as FormField;
  expect(
    readWritten(
      [
        field("km", "number", true),
        field("fee", "money"),
        field("day", "date"),
      ],
      { km: "1,2345", fee: "12,34", day: "13/12/2026" }
    )
  ).toEqual({
    values: { fee: "12.34", day: "2026-12-13" },
    problems: { km: "BAD_NUMBER" },
  });
});

it("makes keys that don't repeat", () => {
  expect(keyFrom("Km rodado", [])).toBe("km_rodado");
  expect(keyFrom("Saída", ["saida"])).toBe("saida_2");
  expect(keyFrom("2ª via", [])).toBe("via");
  expect(keyFrom("!!!", [])).toBe("field");
});

it("writes a sound that every player opens", () => {
  const file = new DataView(toWav(new Float32Array([0, 1, -2]), 16000));
  expect(file.byteLength).toBe(50);
  expect(file.getUint32(24, true)).toBe(16000);
  expect(file.getInt16(46, true)).toBe(32767);
  expect(file.getInt16(48, true)).toBe(-32767);
});

describe("Money while it is written", () => {
  afterEach(() => setCurrency("BRL"));

  it("comes in from the right", () => {
    let text = "";
    for (const digit of "125050") text = maskMoney(text + digit);
    expect(text).toBe("1.250,50");
    expect(readMoney(text)).toBe("1250.50");
    expect(maskMoney(text.slice(0, -1))).toBe("125,05");
    expect(maskMoney("0,00")).toBe("");
    expect(readMoney("")).toBe("");
  });

  it("follows the language and the currency", async () => {
    expect(writeNumber("1250.5", true)).toBe("1.250,50");
    setCurrency("PYG");
    expect(maskMoney("125000")).toBe("125.000");
    expect(readMoney("125.000")).toBe("125000.00");
    setCurrency("USD");
    await i18n.changeLanguage("en");
    expect(maskMoney("125050")).toBe("1,250.50");
    expect(money("1250.5")).toBe("$1,250.50");
    await i18n.changeLanguage("es");
    expect(readMoney(maskMoney("125050"))).toBe("1250.50");
  });

  it("is of where the device is, and reais when it isn't sure", () => {
    expect(detectCurrency("America/Bahia")).toBe("BRL");
    expect(detectCurrency("America/Argentina/Cordoba")).toBe("ARS");
    expect(detectCurrency("Europe/Lisbon")).toBe("EUR");
    expect(detectCurrency("Asia/Tokyo")).toBe("BRL");
    expect(detectCurrency("")).toBe("BRL");
  });
});

describe("A calendar", () => {
  it("has the slashes by itself", () => {
    let text = "";
    for (const digit of "13122026") text = maskDay(text + digit, text);
    expect(text).toBe("13/12/2026");
    expect(maskDay("13", "13/")).toBe("13");
    expect(maskDay("3/", "3")).toBe("3/");
    expect(maskDay("13122026", "")).toBe("13/12/2026");
  });

  it("begins on Sunday", () => {
    const weeks = weeksOf("2026-12");
    expect(weeks[0]).toEqual([
      null,
      null,
      "2026-12-01",
      "2026-12-02",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
    ]);
    expect(weeks.at(-1)![4]).toBe("2026-12-31");
    expect(daysFrom("2026-12-01", -1)).toBe("2026-11-30");
    expect(weekDays()[0].long).toBe("domingo");
  });
});

describe("A service that isn't empty", () => {
  const field = (key: string, type = "text", usual = "") =>
    ({ key, type, default: usual }) as FormField;
  const form = {
    fields: [field("who"), field("fee", "money"), field("size", "text", "P")],
    lines: [{ amount: "fee", quantity: null, rate: null, included: null }],
  } as unknown as Form;
  const service = {
    partner_id: null,
    notes: "",
    values: {},
    status: "done" as Status,
    agreed_total: null,
  };

  it("says which one it was, and how much", () => {
    expect(whatIsMissing(form, service, 0)).toEqual(["NO_LABEL", "NO_PRICE"]);
    const usual = { ...service, values: { size: "P", fee: "10.00" } };
    expect(whatIsMissing(form, usual, 10)).toEqual(["NO_LABEL"]);
    const named = { ...service, values: { who: "Seu Zé" } };
    expect(whatIsMissing(form, named, 10)).toEqual([]);
    expect(whatIsMissing(form, { ...named, status: "scheduled" }, 0)).toEqual(
      []
    );
    expect(whatIsMissing(form, { ...named, agreed_total: "0.00" }, 0)).toEqual(
      []
    );
  });
});
