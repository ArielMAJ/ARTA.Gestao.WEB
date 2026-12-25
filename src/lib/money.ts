import i18n from "@/i18n";

/** Everything here is in Brazil, also for who reads the app in English */
const CURRENCY = "BRL";

export const money = (value: string | number): string =>
  Number(value).toLocaleString(i18n.language, {
    style: "currency",
    currency: CURRENCY,
    // Spanish would write BRL
    currencyDisplay: "narrowSymbol",
  });

/** Without the cents, for big numbers in small places */
export const shortMoney = (value: string | number): string =>
  Number(value).toLocaleString(i18n.language, {
    style: "currency",
    currency: CURRENCY,
    currencyDisplay: "narrowSymbol",
    maximumFractionDigits: 0,
  });

export const number = (value: string | number): string =>
  Number(value).toLocaleString(i18n.language, { maximumFractionDigits: 3 });

/** Money as it is written by hand, without the symbol */
export const figure = (value: number): string =>
  value.toLocaleString(i18n.language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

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
  const value = isMoney ? Number(written).toFixed(2) : written;
  const usesComma = i18n.language !== "en";
  return usesComma ? value.replace(".", ",") : value;
}
