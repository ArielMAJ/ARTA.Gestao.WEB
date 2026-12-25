import { priceOf } from "../src/lib/price";
import type { FormLine, Values } from "../src/lib/types";

const line = (kind: FormLine["kind"], label: string, more: Partial<FormLine>) =>
  ({
    kind,
    label,
    amount: null,
    quantity: null,
    rate: null,
    included: null,
    subtract: false,
    ...more,
  }) as FormLine;

const TOWING = {
  lines: [
    line("fixed", "Saída", { amount: "exit_fee" }),
    line("per_unit", "Km excedente", {
      quantity: "km",
      rate: "km_rate",
      included: "included_km",
    }),
    line("per_unit", "Hora parada", { quantity: "idle", rate: "idle_rate" }),
  ],
};
const values = (km: string, exit_fee: string, km_rate: string): Values => ({
  km,
  exit_fee,
  km_rate,
  included_km: "40",
});

/** The same cases of the server, from a real notebook */
it.each([
  ["100", "200", "3.5", 410],
  ["340", "200", "3.5", 1250],
  ["340", "100", "1.95", 685],
  ["60", "180", "3.4", 248],
  ["300", "180", "3.4", 1064],
  ["39.9", "200", "3.5", 200],
  ["40", "200", "3.5", 200],
  ["40.1", "200", "3.5", 200.35],
])("%s km, exit %s, %s each km", (km, exit, rate, total) => {
  expect(priceOf(TOWING, values(km, exit, rate), [], null).total).toBe(total);
});

it("adds what is extra, also over a closed price", () => {
  const extras = [{ name: "Patins", amount: "250" }];
  const trip = { ...values("100", "200", "3.5"), idle: "2", idle_rate: "55" };
  expect(priceOf(TOWING, trip, extras, null).total).toBe(770);
  const closed = priceOf(TOWING, trip, extras, "500");
  expect(closed.total).toBe(750);
  expect(closed.lines.map(({ kind }) => kind)).toEqual(["agreed", "extra"]);
});

it("takes a part of what is above", () => {
  const form = {
    lines: [
      line("fixed", "Mão de obra", { amount: "work" }),
      line("percent", "Desconto", { rate: "off", subtract: true }),
      line("fixed", "Peças", { amount: "parts" }),
    ],
  };
  const { total } = priceOf(
    form,
    { work: "200", off: "10", parts: "33.33" },
    [],
    null
  );
  expect(total).toBe(213.33);
});
