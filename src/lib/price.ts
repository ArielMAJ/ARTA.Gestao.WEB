import type { BillLine, Extra, FormIn, FormLine, Values } from "./types";

/**
 * The same rule of the server, to show the total while someone writes. The one that counts
 * is always the server's. `tests/price.test.ts` has the cases of its tests.
 */
const cents = (amount: number) => Math.round(amount * 100 + 1e-7) / 100;

export function priceOf(
  form: Pick<FormIn, "lines">,
  values: Values,
  extras: Extra[],
  agreed: string | null
): { lines: BillLine[]; total: number } {
  const lines: (Omit<BillLine, "amount"> & { amount: number })[] = [];
  const sum = () => cents(lines.reduce((all, { amount }) => all + amount, 0));
  if (agreed) lines.push({ kind: "agreed", label: "", amount: Number(agreed) });
  else {
    for (const line of form.lines) {
      const priced = priceLine(line, values, sum());
      if (priced) lines.push(priced);
    }
  }
  for (const { name, amount } of extras) {
    if (Number(amount)) {
      lines.push({ kind: "extra", label: name, amount: Number(amount) });
    }
  }
  return {
    lines: lines.map((line) => ({ ...line, amount: line.amount.toFixed(2) })),
    total: sum(),
  };
}

function priceLine(line: FormLine, values: Values, before: number) {
  const number = (key: string | null) => (key && Number(values[key])) || 0;
  const sign = line.subtract ? -1 : 1;
  const { kind, label } = line;
  if (kind === "fixed") {
    const amount = number(line.amount);
    return amount ? { kind, label, amount: sign * amount } : null;
  }
  const rate = number(line.rate);
  if (kind === "percent") {
    const amount = cents((before * rate) / 100);
    return amount
      ? { kind, label, amount: sign * amount, rate: String(rate) }
      : null;
  }
  const included = number(line.included);
  // Without the crumbs of binary numbers, such as 40.1 - 40
  const quantity =
    Math.round(Math.max(0, number(line.quantity) - included) * 1000) / 1000;
  const amount = cents(quantity * rate);
  return amount
    ? {
        kind,
        label,
        amount: sign * amount,
        quantity: String(quantity),
        rate: String(rate),
        included: included ? String(included) : null,
      }
    : null;
}
