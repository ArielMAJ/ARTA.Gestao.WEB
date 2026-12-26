import { PART, drawnAt, nextOf, onlyOnce, partsOf } from "@/lib/parts";

const some = (count: number, from = 0) =>
  Array.from({ length: count }, (_, index) => ({ id: from + index }));

test("a list is drawn in parts, without losing any", () => {
  const items = some(PART * 2 + 3);
  const parts = partsOf(items);
  expect(parts.map((part) => part.length)).toEqual([PART, PART, 3]);
  expect(parts.flat()).toEqual(items);
  expect(partsOf([])).toEqual([]);
});

test("only the parts around the screen are drawn when it opens", () => {
  const heights = Array<number>(10).fill(2000);
  expect(drawnAt(0, heights, 800).indexOf(false)).toBe(2);
  const middle = drawnAt(9000, heights, 800);
  expect(middle.flatMap((is, at) => (is ? [at] : []))).toEqual([3, 4, 5]);
});

test("what came in two pages shows once", () => {
  expect(onlyOnce([some(3), some(3, 2)]).map(({ id }) => id)).toEqual([
    0, 1, 2, 3, 4,
  ]);
});

test("the next page is after the ones that were seen, until one isn't full", () => {
  const next = nextOf(3);
  expect(next(some(3), [some(3)])).toBe(3);
  expect(next(some(3, 3), [some(3), some(3, 3)])).toBe(6);
  expect(next(some(2, 3), [some(3), some(2, 3)])).toBeUndefined();
  // A server that doesn't know about pages would answer the same forever
  expect(next(some(3), [some(3), some(3)])).toBeUndefined();
});
