import i18n from "@/i18n";

const pad = (value: number) => String(value).padStart(2, "0");

/** The day where the person is, as the API wants it */
export const today = (now = new Date()): string =>
  `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;

export const thisMonth = (now = new Date()): string => today(now).slice(0, 7);

export function monthsFrom(month: string, amount: number): string {
  const [year, index] = month.split("-").map(Number);
  const date = new Date(year, index - 1 + amount, 1);
  return thisMonth(date);
}

export function lastDay(month: string): string {
  const [year, index] = month.split("-").map(Number);
  return today(new Date(year, index, 0));
}

/** At noon, so that no time zone makes it another day */
const noon = (day: string) => new Date(`${day}T12:00:00`);

export const fullDay = (day: string): string =>
  noon(day).toLocaleDateString(i18n.language);

/** "13/12", or "12/13" in English */
export const shortDay = (day: string): string =>
  noon(day).toLocaleDateString(i18n.language, {
    day: "2-digit",
    month: "2-digit",
  });

/** "terça-feira, 13 de dezembro", and the year when it is another one */
export const longDay = (day: string): string =>
  noon(day).toLocaleDateString(i18n.language, {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(day.slice(0, 4) === today().slice(0, 4) ? {} : { year: "numeric" }),
  });

export const monthName = (month: string): string => {
  const name = noon(`${month}-01`).toLocaleDateString(i18n.language, {
    month: "long",
    year: "numeric",
  });
  return name[0].toUpperCase() + name.slice(1);
};

export const shortMonth = (month: string): string =>
  noon(`${month}-01`)
    .toLocaleDateString(i18n.language, { month: "short" })
    .replace(".", "");

export const dateAndTime = (iso: string): string =>
  new Date(iso).toLocaleString(i18n.language, {
    dateStyle: "short",
    timeStyle: "short",
  });

/** "13/12/2026" or "13/12", in the order of the language, to "2026-12-13" */
export function readDay(text: string, now = new Date()): string | null {
  const parts = text
    .trim()
    .split(/[^\d]+/)
    .filter(Boolean)
    .map(Number);
  if (/^\d{4}-/.test(text.trim())) parts.reverse();
  else if (i18n.language === "en") parts.splice(0, 2, parts[1], parts[0]);
  const [day, month, year = now.getFullYear()] = parts;
  const full = year < 100 ? 2000 + year : year;
  const date = new Date(full, month - 1, day);
  const isReal =
    date.getDate() === day &&
    date.getMonth() === month - 1 &&
    date.getFullYear() === full;
  return parts.length >= 2 && isReal ? today(date) : null;
}
