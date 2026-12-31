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

/** "Jul – dez de 2026", with both years when they differ */
export function periodTitle(start: string, end: string): string {
  const [from, to] = [start.slice(0, 4), end.slice(0, 4)];
  const dated = (month: string, year: string) =>
    i18n.t("month.dated", { month: shortMonth(month), year });
  const title = i18n.t("month.period", {
    start: from === to ? shortMonth(start) : dated(start, from),
    end: dated(end, to),
  });
  return title[0].toUpperCase() + title.slice(1);
}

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

/** The slashes come by themselves while someone writes, and not while they erase. */
export function maskDay(text: string, before: string): string {
  if (text.length <= before.length) return text;
  const clean = text.replace(/[^\d/]/g, "");
  if (/^\d{5,8}$/.test(clean)) {
    return [clean.slice(0, 2), clean.slice(2, 4), clean.slice(4)].join("/");
  }
  return /^(\d{2}|\d{1,2}\/\d{2})$/.test(clean) ? `${clean}/` : clean;
}

export function daysFrom(day: string, amount: number): string {
  const date = noon(day);
  date.setDate(date.getDate() + amount);
  return today(date);
}

/** The weeks of a month, from Sunday. The days of the other months are null. */
export function weeksOf(month: string): (string | null)[][] {
  const first = `${month}-01`;
  const empty = noon(first).getDay();
  const count = Number(lastDay(month).slice(8));
  const cells = Array.from({ length: Math.ceil((empty + count) / 7) * 7 });
  const days = cells.map((_, index) => {
    const day = index - empty + 1;
    return day >= 1 && day <= count ? `${month}-${pad(day)}` : null;
  });
  return Array.from({ length: days.length / 7 }, (_, week) =>
    days.slice(week * 7, week * 7 + 7)
  );
}

/** "D", "S", "T"…, and the whole name for screen readers */
export const weekDays = (): { short: string; long: string }[] =>
  // A Sunday
  Array.from({ length: 7 }, (_, index) => noon(`2026-11-0${index + 1}`)).map(
    (date) => ({
      short: date.toLocaleDateString(i18n.language, { weekday: "narrow" }),
      long: date.toLocaleDateString(i18n.language, { weekday: "long" }),
    })
  );

/** "1 h 5 min" when it is close, and "segunda-feira, 00:00" when it isn't */
export function untilThen(iso: string, now = new Date()): string {
  const then = new Date(iso);
  const minutes = Math.max(
    1,
    Math.ceil((then.getTime() - now.getTime()) / 6e4)
  );
  if (minutes < 60) return i18n.t("limits.in", { time: `${minutes} min` });
  if (minutes < 24 * 60) {
    const rest = minutes % 60;
    const hours = `${Math.floor(minutes / 60)} h`;
    return i18n.t("limits.in", {
      time: rest ? `${hours} ${rest} min` : hours,
    });
  }
  const day = then.toLocaleDateString(i18n.language, { weekday: "long" });
  return `${day}, ${timeOf(iso)}`;
}

/** "26 de janeiro", and the year when it is another one */
export const plainDay = (iso: string, now = new Date()): string => {
  const then = new Date(iso);
  return then.toLocaleDateString(i18n.language, {
    day: "numeric",
    month: "long",
    ...(then.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
  });
};

const isRecent = (iso: string, now: Date) =>
  today(new Date(iso)) >= daysFrom(today(now), -1);

/** "Hoje", "Ontem", and the date of what is older */
export function dayName(iso: string, now = new Date()): string {
  if (!isRecent(iso, now)) return plainDay(iso, now);
  const ago = today(new Date(iso)) < today(now) ? -1 : 0;
  const day = new Intl.RelativeTimeFormat(i18n.language, {
    numeric: "auto",
  }).format(ago, "day");
  return day[0].toUpperCase() + day.slice(1);
}

/** "Hoje, 09:12", "Ontem, 16:40", and only the day of what is older */
export const sameDay = (iso: string, now = new Date()): string =>
  isRecent(iso, now)
    ? `${dayName(iso, now)}, ${timeOf(iso)}`
    : dayName(iso, now);

/** In the middle of a sentence, always with the time */
export const saidAt = (iso: string, now = new Date()): string => {
  const day = dayName(iso, now);
  // "Hoje", but not "December 20"
  const said = isRecent(iso, now) ? day[0].toLowerCase() + day.slice(1) : day;
  return `${said}, ${timeOf(iso)}`;
};

/** Something of another day, or the first thing */
export const isNewDay = (iso: string, before?: string): boolean =>
  !before || today(new Date(iso)) !== today(new Date(before));

export const timeOf = (iso: string): string =>
  new Date(iso).toLocaleTimeString(i18n.language, { timeStyle: "short" });
