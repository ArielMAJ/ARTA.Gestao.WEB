import { BAR, type Scrolled, afterScroll, markAt, placeUnder } from "@/lib/bar";

const END = 1000;
const through = (tops: number[], was: Scrolled) =>
  tops.reduce((now, top) => afterScroll(now, top, END), was);
const at = (top: number, isSmall = false): Scrolled => ({
  isSmall,
  top,
  moved: 0,
});

describe("getting small", () => {
  it("does it going down, and comes back with a little up", () => {
    const down = through([110, 120, 130], at(100));
    expect(down.isSmall).toBe(true);
    expect(through([125], down).isSmall).toBe(true);
    expect(through([125, 115], down).isSmall).toBe(false);
  });

  it("isn't bothered by a finger that trembles", () => {
    expect(through([110, 105, 115, 108, 118], at(100)).isSmall).toBe(false);
  });

  it("is always whole at the top", () => {
    expect(through([30], at(200, true)).isSmall).toBe(false);
    expect(through([20, 38], at(0)).isSmall).toBe(false);
  });

  it("stays as it is when an iPhone goes past the end and comes back", () => {
    const end = through([990, 1040, 1000], at(900));
    expect(end.isSmall).toBe(true);
    expect(through([1080, 1030, 1000], end).isSmall).toBe(true);
  });
});

describe("the mark", () => {
  it("goes with the pages", () => {
    const between = { from: 0, to: 1, share: 0.4, isSmooth: false };
    expect(markAt(between, 4)).toEqual({ at: 0.4, seen: 1 });
    expect(markAt({ ...between, from: 2, to: 1 }, 4)).toEqual({
      at: 1.6,
      seen: 1,
    });
  });

  it("fades where the assistant is, which has no place in it", () => {
    const between = { from: 1, to: 4, share: 0.75, isSmooth: true };
    expect(markAt(between, 4)).toEqual({ at: 1, seen: 0.25 });
    expect(markAt({ ...between, from: 4, to: 2 }, 4)).toEqual({
      at: 2,
      seen: 0.75,
    });
  });
});

it("knows what a finger is over, and stops at the ends", () => {
  const width = 4 * 90 + 2 * BAR.around;
  expect(placeUnder(BAR.around + 45, width, 4)).toBe(0);
  expect(placeUnder(BAR.around + 135, width, 4)).toBe(1);
  expect(placeUnder(BAR.around + 90, width, 4)).toBe(0.5);
  expect(placeUnder(-50, width, 4)).toBe(0);
  expect(placeUnder(900, width, 4)).toBe(3);
});
