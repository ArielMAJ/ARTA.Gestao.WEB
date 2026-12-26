import type { Form, FormField, ServiceIn, Values } from "./types";
import { isNumeric } from "./values";

/**
 * What a service can't be without: something that says which one it was, and a price. The
 * same rule of the server.
 */
export function whatIsMissing(
  form: Pick<Form, "fields" | "lines">,
  service: Pick<
    ServiceIn,
    "partner_id" | "notes" | "values" | "status" | "agreed_total"
  >,
  total: number
): ("NO_LABEL" | "NO_PRICE")[] {
  const prices = pricesOf(form);
  const saysWhich = form.fields.some((field) => {
    const value = service.values[field.key];
    return (
      !!value &&
      !prices.has(field.key) &&
      !isNumeric(field) &&
      field.type !== "yes_no" &&
      value !== field.default
    );
  });
  const canWait =
    service.status === "scheduled" || service.status === "cancelled";
  return [
    ...(service.partner_id || service.notes || saysWhich
      ? []
      : (["NO_LABEL"] as const)),
    ...(canWait || total > 0 || service.agreed_total !== null
      ? []
      : (["NO_PRICE"] as const)),
  ];
}

const pricesOf = (form: Pick<Form, "lines">) =>
  new Set(
    form.lines.flatMap(({ amount, quantity, rate, included }) => [
      amount,
      quantity,
      rate,
      included,
    ])
  );

/** The one that says which service it was, for who has no payer: the customer. */
export function whoField(
  form: Pick<Form, "fields" | "lines">
): FormField | undefined {
  const prices = pricesOf(form);
  const all = form.fields.filter(
    (field) =>
      !field.archived &&
      !prices.has(field.key) &&
      !isNumeric(field) &&
      field.type !== "yes_no"
  );
  return all.find(({ key }) => key === "customer_name") ?? all[0];
}

/** Which fields would make the price: the other half of a line that was begun, or else
 * the fixed ones. */
export function priceFields(
  form: Pick<Form, "lines">,
  values: Values
): string[] {
  const has = (key: string | null) => !!key && Number(values[key]) > 0;
  const lines = form.lines.filter(({ subtract }) => !subtract);
  const units = lines.filter(({ kind }) => kind === "per_unit");
  const begun = units.flatMap(({ quantity, rate }) =>
    has(quantity) === has(rate) ? [] : [has(quantity) ? rate! : quantity!]
  );
  if (begun.length) return begun;
  const fixed = lines
    .filter(({ kind }) => kind === "fixed")
    .map(({ amount }) => amount!);
  if (fixed.length) return fixed;
  return units.slice(0, 1).flatMap(({ quantity, rate }) => [quantity!, rate!]);
}
