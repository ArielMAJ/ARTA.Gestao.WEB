import { COLOR_NAMES, THEMES, type Theme } from "../src/lib/colors";

const light = (hex: string) => {
  const [red, green, blue] = [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};
const contrast = (one: string, other: string) => {
  const [high, low] = [light(one), light(other)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
};

/** Texts, and what is behind each one */
const PAIRS: [keyof Theme, (keyof Theme)[]][] = [
  ["ink", ["ground", "surface", "sunken", "accentSoft"]],
  ["muted", ["ground", "surface", "sunken", "accentSoft"]],
  ["accent", ["ground", "surface", "sunken", "accentSoft"]],
  ["income", ["surface", "ground"]],
  ["late", ["surface", "ground"]],
  ["danger", ["surface", "ground"]],
  ["onFill", ["fill"]],
  ["onMarker", ["marker"]],
  ["onSide", ["side", "sideCell"]],
  ["onSideQuiet", ["side"]],
  ["onAction", ["action"]],
  // The small button that deletes
  ["surface", ["danger"]],
];

describe.each(["light", "dark"] as const)("In the %s mode", (mode) => {
  it.each(COLOR_NAMES)("everything can be read in %s", (color) => {
    const theme = THEMES[mode][color];
    const weak = PAIRS.flatMap(([text, grounds]) =>
      grounds
        .filter((ground) => contrast(theme[text], theme[ground]) < 4.5)
        .map((ground) => {
          const ratio = contrast(theme[text], theme[ground]).toFixed(2);
          return `${text} on ${ground}: ${ratio}`;
        })
    );
    expect(weak).toEqual([]);
  });

  // Of the chart of the months
  it.each(COLOR_NAMES)("the bars can be seen in %s", (color) => {
    const { accent, waiting, surface } = THEMES[mode][color];
    expect(contrast(accent, surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(waiting, surface)).toBeGreaterThanOrEqual(3);
    // One is always lighter, for who doesn't tell the colors apart
    expect(contrast(accent, waiting)).toBeGreaterThanOrEqual(1.4);
  });
});
