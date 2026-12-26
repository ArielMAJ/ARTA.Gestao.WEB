import i18n from "@/i18n";

/** Of the company that is open. The page begins again when it changes */
let currency: string = "BRL";
export const setCurrency = (next: string) => void (currency = next);

const inCurrency = (digits?: number) =>
  new Intl.NumberFormat(i18n.language, {
    style: "currency",
    currency,
    // Spanish would write BRL
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: digits,
  });

/** Some have no cents, such as the guarani */
const placesOf = () => inCurrency().resolvedOptions().maximumFractionDigits!;

/** The least that can be paid: one cent, or 1 */
export const smallestMoney = (): number => 1 / 10 ** placesOf();

export const symbol = (): string =>
  inCurrency()
    .formatToParts(0)
    .find(({ type }) => type === "currency")?.value ?? currency;

export const money = (value: string | number): string =>
  inCurrency().format(Number(value));

/** Of a currency that isn't the one of the company */
export const cents = (amount: number, of: string): string =>
  new Intl.NumberFormat(i18n.language, {
    style: "currency",
    currency: of,
    currencyDisplay: "narrowSymbol",
  }).format(amount / 100);

/**
 * For the scale of a chart, where all of them are round: "R$ 1,5 mil". The symbol is left
 * out where there is no room.
 */
export const shortMoney = (value: number, withSymbol = true): string => {
  // 1.5 is money with cents, and 1500 is a short number
  const hasCents = !Number.isInteger(value);
  return new Intl.NumberFormat(i18n.language, {
    ...(withSymbol && {
      style: "currency",
      currency,
      currencyDisplay: "narrowSymbol",
    }),
    notation: hasCents ? "standard" : "compact",
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(value);
};

export const number = (value: string | number): string =>
  Number(value).toLocaleString(i18n.language, { maximumFractionDigits: 3 });

/** Money as it is written by hand, without the symbol */
export const figure = (value: number, places = 2): string =>
  value.toLocaleString(i18n.language, {
    minimumFractionDigits: places,
    maximumFractionDigits: places,
    // Spanish leaves it out of 1.250
    useGrouping: "always" as unknown as boolean,
  });

/** More than this isn't a price */
const MOST_DIGITS = 9;
const digitsOf = (text: string) =>
  text.replace(/\D/g, "").replace(/^0+/, "").slice(0, MOST_DIGITS);

/** While it is written, the numbers come in from the right: 1, 12, 125 is 1,25. */
export function maskMoney(text: string): string {
  const digits = digitsOf(text);
  const places = placesOf();
  return digits ? figure(Number(digits) / 10 ** places, places) : "";
}

/** What `maskMoney` wrote, as the API wants it. */
export function readMoney(text: string): string {
  const digits = digitsOf(text);
  return digits ? (Number(digits) / 10 ** placesOf()).toFixed(2) : "";
}

/**
 * What someone wrote, as the API wants it: "1.250,50", "1250,5" and "1,250.50" are all
 * 1250.5. Null when it isn't a number.
 */
export function readNumber(text: string, places = 2): string | null {
  const written = text.replace(/[\sR$]/g, "");
  if (!written) return "";
  if (!/^[\d.,]+$/.test(written)) return null;
  const last = Math.max(written.lastIndexOf(","), written.lastIndexOf("."));
  const marks = written.match(/[.,]/g) ?? [];
  // One mark followed by three digits separates thousands: "1.250". So do many equal ones
  const isThousands =
    last >= 0 &&
    ((marks.length === 1 &&
      written[last] === "." &&
      /^[1-9]\d{0,2}\.\d{3}$/.test(written)) ||
      (marks.length > 1 && new Set(marks).size === 1));
  const whole = isThousands || last < 0 ? written : written.slice(0, last);
  const rest = isThousands || last < 0 ? "" : written.slice(last + 1);
  if (/[.,]/.test(rest) || rest.length > places) return null;
  const digits = whole.replace(/[.,]/g, "").replace(/^0+(?=\d)/, "") || "0";
  return rest ? `${digits}.${rest}` : digits;
}

/**
 * As people write it, to change it: "1250.50" is "1250,50" in Portuguese. Money always has
 * its cents.
 */
export function writeNumber(
  written: string | boolean | undefined,
  isMoney = false
): string {
  if (typeof written !== "string" || !written) return "";
  if (isMoney) return figure(Number(written), placesOf());
  const value = written;
  const usesComma = i18n.language !== "en";
  return usesComma ? value.replace(".", ",") : value;
}
