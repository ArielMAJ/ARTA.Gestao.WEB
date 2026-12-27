import { closesAt, isDragDown } from "../src/lib/drag-down";

it("a press with a shaky hand, a swipe to the side and one up don't drag", () => {
  expect(isDragDown(1, 4)).toBe(false);
  expect(isDragDown(30, 12)).toBe(false);
  expect(isDragDown(0, -40)).toBe(false);
  expect(isDragDown(3, 12)).toBe(true);
});

it("closes past a third of the way, and goes back before it", () => {
  expect(closesAt(0.4, 0, 0)).toBe(true);
  expect(closesAt(0.3, 0, 0)).toBe(false);
});

it("a quick flick decides, whatever the place", () => {
  expect(closesAt(0.1, 0.8, 10)).toBe(true);
  expect(closesAt(0.7, -0.8, 10)).toBe(false);
});

it("who stopped before letting go didn't flick", () => {
  expect(closesAt(0.1, 0.8, 200)).toBe(false);
  expect(closesAt(0.7, -0.8, 200)).toBe(true);
});
