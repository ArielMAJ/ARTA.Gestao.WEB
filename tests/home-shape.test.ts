import { USUAL_SHAPE, readShape, shapeOf } from "../src/lib/home-shape";
import type { Overview } from "../src/lib/types";

const slice = (count: number) => ({ key: "a", amount: "10.00", count });
const month = (income: string) => ({ month: "2026-11", income, expenses: "0" });
const full: Overview = {
  month: "2026-12",
  income: "10.00",
  expenses: "0",
  services: 1,
  to_bill: slice(2),
  to_receive: slice(0),
  to_pay: slice(1),
  history: [month("10.00"), month("10.00")],
  by_partner: Array.from({ length: 9 }, () => slice(1)),
  by_form: [],
  by_category: [slice(1)],
};

it("counts what the page shows, and keeps nothing of what it says", () => {
  const shape = shapeOf(full);
  expect(shape).toEqual({
    waiting: 2,
    partners: 6,
    categories: 1,
    before: true,
    empty: false,
  });
  expect(readShape(JSON.stringify(shape))).toEqual(shape);
});

it("knows a company that didn't begin", () => {
  const nothing = [month("0"), month("0.00")];
  const quiet = { ...full, services: 0, history: nothing };
  // What waits can be of a month before these
  expect(shapeOf(quiet)).toMatchObject({ before: false, empty: false });
  const none = { to_bill: slice(0), to_pay: slice(0) };
  expect(shapeOf({ ...quiet, ...none })).toMatchObject({ empty: true });
});

it("uses the usual one when there is none, or a strange one", () => {
  for (const text of [
    null,
    "",
    "oi",
    "7",
    "{}",
    '{"waiting":-1,"partners":"9"}',
  ])
    expect(readShape(text)).toEqual(USUAL_SHAPE);
  expect(readShape('{"waiting":999,"partners":1e9}')).toMatchObject({
    waiting: 3,
    partners: 6,
  });
});
