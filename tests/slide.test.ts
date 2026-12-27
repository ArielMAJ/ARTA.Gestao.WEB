import { canBegin, goesOn, isSideways, placeOf } from "@/lib/slide";

it("only moves the pages when the finger goes sideways", () => {
  expect(isSideways(4, 3)).toBeNull();
  expect(isSideways(20, 3)).toBe(true);
  expect(isSideways(12, 30)).toBe(false);
  expect(isSideways(-20, 18)).toBe(false);
});

it("leaves the borders to the phone", () => {
  expect(canBegin(10, 390)).toBe(false);
  expect(canBegin(200, 390)).toBe(true);
  expect(canBegin(380, 390)).toBe(false);
});

it("resists where there is no other page", () => {
  expect(placeOf(-100, true)).toBe(-100);
  expect(Math.abs(placeOf(100, false))).toBeLessThan(30);
});

it("goes on after enough of the way, or quickly", () => {
  expect(goesOn(-170, 0, 390)).toBe(true);
  expect(goesOn(-100, 0, 390)).toBe(false);
  expect(goesOn(-40, -0.8, 390)).toBe(true);
  expect(goesOn(-200, 0.8, 390)).toBe(false);
});
