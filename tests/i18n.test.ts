import { readFileSync, readdirSync } from "node:fs";
import { resources } from "../src/i18n";
import { detectLanguage } from "../src/i18n/detect";

type Texts = { [key: string]: string | Texts };
const flat = (texts: Texts, path = ""): [string, string][] =>
  Object.entries(texts).flatMap(([key, value]) =>
    typeof value === "string"
      ? [[`${path}${key}`, value] as [string, string]]
      : flat(value, `${path}${key}.`)
  );
/** Portuguese has one more form, for zero */
const isExtra = (key: string) => key.endsWith("_zero");
const holes = (text: string) => [...text.matchAll(/\{\{\w+\}\}/g)].map(String);

const english = new Map(flat(resources.en as unknown as Texts));
const others = Object.keys(resources).filter((language) => language !== "en");

describe.each(others)("%s", (language) => {
  const texts = new Map(flat(resources[language as "es"] as unknown as Texts));

  it("has every text, and nothing else", () => {
    const keys = [...texts.keys()].filter((key) => !isExtra(key));
    expect(keys.sort()).toEqual([...english.keys()].sort());
  });

  it("fills the same holes", () => {
    for (const [key, text] of texts) {
      if (isExtra(key)) continue;
      expect([key, ...holes(text).sort()]).toEqual([
        key,
        ...holes(english.get(key)!).sort(),
      ]);
    }
  });
});

describe("The language at the beginning", () => {
  const all = Object.keys(resources) as (keyof typeof resources)[];
  const of = (...tags: string[]) =>
    tags.map((tag) => {
      const [languageCode, regionCode = null] = tag.split("-");
      return { languageCode, regionCode };
    });

  it.each([
    [of("pt-BR", "en-US"), null, "pt-BR"],
    [of("pt-PT"), null, "pt-BR"],
    [of("es-MX"), "America/Sao_Paulo", "es"],
    // Someone in Brazil who prefers English
    [of("en-US"), "America/Bahia", "en"],
    [of("fr-FR", "es-ES"), null, "es"],
    [of("de-BR"), null, "pt-BR"],
    [of("de"), "America/Bahia", "pt-BR"],
    [of("de"), "America/Argentina/Cordoba", "es"],
    [of("ja-JP"), "Asia/Tokyo", "en"],
    [of(), null, "en"],
  ])("%j in %s is %s", (locales, timeZone, language) => {
    expect(detectLanguage(all, locales, timeZone)).toBe(language);
  });
});

/** A text that is missing would show its key on the screen. */
describe("The texts that the pages ask for", () => {
  const files = (folder: string): string[] =>
    readdirSync(folder, { withFileTypes: true }).flatMap((one) =>
      one.isDirectory()
        ? files(`${folder}/${one.name}`)
        : /\.tsx?$/.test(one.name)
          ? [`${folder}/${one.name}`]
          : []
    );
  const areas = Object.keys(resources.en.app).join("|");
  const asked = new Set(
    files("src").flatMap((file) =>
      [
        ...readFileSync(file, "utf8").matchAll(
          new RegExp(`["'\`]((?:${areas})\\.[A-Za-z_.]+)["'\`]`, "g")
        ),
      ].map(([, key]) => key)
    )
  );

  it("exist", () => {
    const missing = [...asked].filter(
      (key) => !english.has(`app.${key}`) && !english.has(`app.${key}_other`)
    );
    expect(asked.size).toBeGreaterThan(200);
    expect(missing).toEqual([]);
  });
});
