import i18n from "../src/i18n";
import { cleanCnpj, isCnpj, showCnpj } from "../src/lib/cnpj";
import { lastDay, monthsFrom, readDay } from "../src/lib/dates";
import { readNumber, writeNumber } from "../src/lib/money";
import type { FormField } from "../src/lib/types";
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
      { km: "", fee: "1,234", day: "13/12/2026" }
    )
  ).toEqual({
    values: { km: "", day: "2026-12-13" },
    problems: { km: "MISSING", fee: "BAD_NUMBER" },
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
