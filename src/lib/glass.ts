import { Platform, type ViewStyle } from "react-native";
import { GLASS } from "./colors";
import { type Theme, useMode, useTheme } from "./theme";

/** Who asked the device for less transparency, or for more contrast, gets none */
const isSolid = (): boolean =>
  Platform.OS !== "web" ||
  matchMedia("(prefers-reduced-transparency: reduce)").matches ||
  matchMedia("(prefers-contrast: more)").matches;

const EDGES = {
  light:
    "0 8px 30px rgba(20,30,45,0.15), 0 1px 3px rgba(20,30,45,0.09), inset 0 0 0 0.5px rgba(255,255,255,0.85), inset 1px 1.5px 1px -0.5px #FFFFFF, inset -1px -1.5px 1px -0.5px rgba(255,255,255,0.95), inset 0 0 12px rgba(20,30,45,0.05)",
  dark: "0 8px 30px rgba(0,0,0,0.38), 0 1px 3px rgba(0,0,0,0.25), inset 0 0 0 0.5px rgba(255,255,255,0.2), inset 1px 1.5px 1px -0.5px rgba(255,255,255,0.42), inset -1px -1.5px 1px -0.5px rgba(255,255,255,0.24), inset 0 0 12px rgba(255,255,255,0.05)",
};
const THROUGH = {
  light: "blur(12px) saturate(190%) brightness(1.04)",
  dark: "blur(12px) saturate(180%) brightness(1.05)",
};

/** What is behind it is seen, but never so much that a word over it is hard to read. */
export function useGlass(): {
  glass: ViewStyle;
  /** Behind the page that is open */
  mark: string;
  /** The same while a finger drags it: a drop of clearer glass */
  drop: { backgroundColor: string; boxShadow: string };
  theme: Theme;
} {
  const mode = useMode();
  const theme = useTheme();
  const isLight = mode === "light";
  const surface = isSolid()
    ? { backgroundColor: theme.surface }
    : ({
        backgroundColor: `${GLASS[mode].color}${Math.round(GLASS[mode].opacity * 255).toString(16)}`,
        backdropFilter: THROUGH[mode],
        WebkitBackdropFilter: THROUGH[mode],
      } as object);
  return {
    theme,
    glass: { ...surface, boxShadow: EDGES[mode] },
    mark: isLight ? "rgba(20,30,45,0.085)" : "rgba(255,255,255,0.15)",
    drop: {
      backgroundColor: isLight
        ? "rgba(255,255,255,0.3)"
        : "rgba(255,255,255,0.1)",
      boxShadow: isLight
        ? "0 6px 18px rgba(20,30,45,0.16), inset 0 0 0 0.5px #FFFFFF, inset 1px 2px 2px -1px #FFFFFF, inset -1px -2px 2px -1px rgba(20,30,45,0.12)"
        : "0 6px 18px rgba(0,0,0,0.3), inset 0 0 0 0.5px rgba(255,255,255,0.45), inset 1px 2px 2px -1px rgba(255,255,255,0.7), inset -1px -2px 2px -1px rgba(255,255,255,0.4)",
    },
  };
}
