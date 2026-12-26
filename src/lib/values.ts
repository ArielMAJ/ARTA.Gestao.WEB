import { readDay } from "./dates";
import { readMoney, readNumber } from "./money";
import type { Form, FormField, Partner, Values } from "./types";

export const isNumeric = ({ type }: Pick<FormField, "type">): boolean =>
  type === "number" || type === "money";

/** What is being written in each field, before knowing if it is right */
export type Written = Record<string, string | boolean>;

/** As the API wants it, and the codes of what isn't right. */
export function readWritten(
  fields: FormField[],
  written: Written
): { values: Values; problems: Record<string, string> } {
  const values: Values = {};
  const problems: Record<string, string> = {};
  for (const field of fields) {
    const text = written[field.key];
    let value: string | boolean | null = text ?? "";
    if (typeof text === "string") {
      if (isNumeric(field)) {
        value = field.type === "money" ? readMoney(text) : readNumber(text, 3);
        if (value === null) problems[field.key] = "BAD_NUMBER";
      } else if (field.type === "date" && text.trim()) {
        value = readDay(text);
        if (value === null) problems[field.key] = "BAD_DATE";
      } else value = text.trim();
    }
    if (value) values[field.key] = value;
    // Sent empty, so that what is usual doesn't take the place of a choice
    else if (value === "") {
      values[field.key] = "";
      if (field.required) problems[field.key] = "MISSING";
    }
  }
  return { values, problems };
}

/** What a new service begins with: the usual values, and what the partner pays. */
export function beginWith(
  form: Form,
  partner: Partner | null | undefined,
  /** What is already there wins */
  values: Values = {}
): Values {
  const usual = Object.fromEntries(
    form.fields
      .filter((field) => field.default && !field.archived)
      .map((field) => [field.key, field.default])
  );
  return { ...usual, ...(partner?.rates[form.id] ?? {}), ...values };
}

/** A name for the screen into a key for the database: "Km rodado" is "km_rodado". */
export function keyFrom(label: string, taken: string[]): string {
  const base =
    label
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "_")
      .replace(/^[^a-z]+|_+$/g, "")
      .slice(0, 34) || "field";
  let key = base;
  for (let index = 2; taken.includes(key); index++) key = `${base}_${index}`;
  return key;
}
