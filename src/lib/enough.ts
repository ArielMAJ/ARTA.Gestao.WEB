import type { Form, ServiceIn } from "./types";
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
  const prices = new Set(
    form.lines.flatMap(({ amount, quantity, rate, included }) => [
      amount,
      quantity,
      rate,
      included,
    ])
  );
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
