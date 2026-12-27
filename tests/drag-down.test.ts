import {
  closesAt,
  isUpOrDown,
  movesSheet,
  staysTall,
} from "../src/lib/drag-down";

it("a press with a shaky hand and a swipe to the side don't drag", () => {
  expect(isUpOrDown(1, 4)).toBeNull();
  expect(isUpOrDown(30, 12)).toBe(false);
  expect(isUpOrDown(0, -40)).toBe(true);
  expect(isUpOrDown(3, 12)).toBe(true);
});

it("what is inside scrolls when the sheet has nothing to do with it", () => {
  // Down: only from the beginning of the list
  expect(movesSheet(10, 0, 200)).toBe(true);
  expect(movesSheet(10, 80, 200)).toBe(false);
  // Up: the sheet gets all of its size, and only then the list goes on
  expect(movesSheet(-10, 0, 200)).toBe(true);
  expect(movesSheet(-10, 0, 0)).toBe(false);
});

it("stays tall after half of the way, or with a flick", () => {
  expect(staysTall(0.6, 0, 200)).toBe(true);
  expect(staysTall(0.4, 0, 200)).toBe(false);
  expect(staysTall(0.1, -0.8, 10)).toBe(true);
  expect(staysTall(0.9, 0.8, 10)).toBe(false);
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
