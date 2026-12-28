import i18n from "@/i18n";
import { cents } from "./money";
import type { Plan } from "./types";

const KNOWN = ["free", "essential", "team", "company"] as const;
type Known = (typeof KNOWN)[number];
const isKnown = (id: string): id is Known => KNOWN.includes(id as Known);

/** In the language of the person. The ones that this app doesn't know keep their own */
export const planName = ({ id, name }: Pick<Plan, "id" | "name">): string =>
  isKnown(id) ? i18n.t(`plans.names.${id}`) : name;

export const planAbout = ({ id }: Pick<Plan, "id">): string =>
  isKnown(id) ? i18n.t(`plans.about.${id}`) : "";

/** Many countries write only "$" for their own money */
const said = (text: string, currency: string) =>
  currency === "USD" ? text.replace(/(US)?\$/, "US$$") : text;

/** "R$ 149" or "US$ 49", and with cents only when there are some */
export const price = (amount: number, currency: string): string =>
  said(written(amount, currency), currency);

const written = (amount: number, currency: string): string =>
  amount % 100
    ? cents(amount, currency)
    : new Intl.NumberFormat(i18n.language, {
        style: "currency",
        currency,
        currencyDisplay: "narrowSymbol",
        maximumFractionDigits: 0,
      }).format(amount / 100);
