/**
 * The colors that a company can choose. The app takes the one of the company that is open,
 * so that its people feel that it is theirs. `tests/colors.test.ts` checks the contrast.
 */
export const COLORS = {
  blue: { light: "#1F5FBF", dark: "#7DB0F7", side: "#10233F" },
  sky: { light: "#0B6A94", dark: "#6FCBF2", side: "#0A2A3A" },
  teal: { light: "#0B6E6E", dark: "#5CCBC6", side: "#0B2B2E" },
  green: { light: "#1E7340", dark: "#6CCF94", side: "#10291B" },
  lime: { light: "#4F6B0A", dark: "#B5D65A", side: "#1D270B" },
  yellow: { light: "#756200", dark: "#EDDB6B", side: "#28230A" },
  amber: { light: "#855600", dark: "#EDBB57", side: "#2C210D" },
  orange: { light: "#AD450B", dark: "#F7A370", side: "#321A0E" },
  brown: { light: "#7A4B2E", dark: "#CFA081", side: "#2B1D15" },
  red: { light: "#B0242C", dark: "#FF9A97", side: "#32141A" },
  pink: { light: "#B32262", dark: "#FF9CC4", side: "#341426" },
  magenta: { light: "#98309B", dark: "#EC9FEF", side: "#2E1433" },
  purple: { light: "#6641B3", dark: "#BBA3F5", side: "#221A3C" },
  indigo: { light: "#4149B8", dark: "#98A2FA", side: "#191C42" },
  stone: { light: "#645B50", dark: "#C4B9A9", side: "#24211C" },
  graphite: { light: "#3F4B5A", dark: "#B4C0CF", side: "#1B222B" },
} as const;

export type Color = keyof typeof COLORS;
export const COLOR_NAMES = Object.keys(COLORS) as Color[];

const NEUTRAL = {
  light: {
    ground: "#EFF2F5",
    surface: "#FFFFFF",
    sunken: "#F4F6F8",
    ink: "#1A2430",
    muted: "#566373",
    line: "#CBD3DB",
    /** Around panels and between rows, quieter than `line` */
    edge: "#DFE5EA",
    waiting: "#8793A0",
    /** The marker that is passed over what was billed in the notebook */
    marker: "#E8F265",
    onMarker: "#1A2430",
    income: "#1E7340",
    late: "#B4480C",
    danger: "#B3261E",
  },
  dark: {
    ground: "#10151B",
    surface: "#1A222B",
    sunken: "#141B22",
    ink: "#E9EEF3",
    muted: "#A3AFBC",
    line: "#36424F",
    edge: "#28323D",
    waiting: "#7E8B98",
    marker: "#D6E04E",
    onMarker: "#1A2430",
    income: "#6CCF94",
    late: "#F0915A",
    danger: "#FF8A80",
  },
};

/** One color over another, with some transparency, as a color without it. */
function mix(over: string, under: string, share: number): string {
  const part = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);
  return `#${[1, 3, 5]
    .map((at) =>
      Math.round(part(over, at) * share + part(under, at) * (1 - share))
        .toString(16)
        .padStart(2, "0")
    )
    .join("")}`;
}

function build(mode: "light" | "dark", color: Color) {
  const neutral = NEUTRAL[mode];
  const { dark: fill, side } = COLORS[color];
  return {
    ...neutral,
    /** Texts, icons and thin lines, which have to be read on the background */
    accent: COLORS[color][mode],
    /** Buttons and everything else that is filled: the same pastel in both modes */
    fill,
    onFill: "#10151B",
    accentSoft: mix(fill, neutral.surface, mode === "light" ? 0.26 : 0.18),
    /** The menu on the side, in both modes */
    side,
    onSide: "#F1F5F9",
    onSideQuiet: mix("#FFFFFF", side, 0.68),
    sideCell: mix("#FFFFFF", side, 0.13),
    /** Tips and dark buttons */
    action: neutral.ink,
    onAction: neutral.surface,
  };
}

export type Theme = ReturnType<typeof build>;

export const THEMES = {
  light: Object.fromEntries(
    COLOR_NAMES.map((color) => [color, build("light", color)])
  ) as Record<Color, Theme>,
  dark: Object.fromEntries(
    COLOR_NAMES.map((color) => [color, build("dark", color)])
  ) as Record<Color, Theme>,
};

/** Of the glass menu, and how much of it isn't see-through: words are read over any page */
export const GLASS = {
  light: { color: "#FAFBFC", opacity: 0.8 },
  dark: { color: "#242B33", opacity: 0.84 },
};
