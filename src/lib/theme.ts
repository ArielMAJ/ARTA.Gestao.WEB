import { Platform, useColorScheme, useWindowDimensions } from "react-native";
import { createContext, useContext } from "react";
import { menuWidth } from "./side-menu";
import { type Color, THEMES, type Theme } from "./colors";
import { createPreference } from "./preference";

export type { Theme };

export type Mode = "light" | "dark";

export const themePreference = createPreference(
  "gestao.theme",
  ["device", "light", "dark"],
  "device"
);

/** How long the colours take to change. The rest of it is in public/index.html */
const CHANGE_MS = 400;

// Before anything else hears of it, so that no colour changes at once
if (Platform.OS === "web") {
  let timer: ReturnType<typeof setTimeout>;
  themePreference.subscribe(() => {
    const { classList } = document.documentElement;
    classList.add("changing");
    clearTimeout(timer);
    timer = setTimeout(() => classList.remove("changing"), CHANGE_MS + 50);
  });
}

export function useMode(): Mode {
  const ofDevice = useColorScheme() === "dark" ? "dark" : "light";
  const chosen = themePreference.use() ?? "device";
  return chosen === "device" ? ofDevice : chosen;
}

/** Of the company that is open. Before there is one, the one of ARTA */
export const ColorContext = createContext<Color>("blue");

export const useTheme = (): Theme =>
  THEMES[useMode()][useContext(ColorContext)];

/** What the browser draws on its own, such as scroll bars and the first moment. */
export function paintBrowser(mode: Mode): void {
  if (Platform.OS !== "web") return;
  // The first moment, before this runs, is in public/index.html
  document.documentElement.dataset.mode = mode;
  document.documentElement.style.colorScheme = mode;
  document.body.style.backgroundColor = THEMES[mode].blue.ground;
  ground = THEMES[mode].blue.ground;
  paintBar();
}

/** The color of the first moment, when it is opened from the home screen */
const OPENING = "#10243f";
const isOpening = (): boolean =>
  matchMedia("(display-mode: standalone)").matches &&
  !!document.querySelector("#opening:not(.gone)");

let ground = "";
let onTop: string | null = null;

/**
 * The bar with the time and the battery, in the color of what is under it: the one of a
 * page that says it, or the one of every page.
 */
export function paintBar(color: string | null = onTop): void {
  if (Platform.OS !== "web") return;
  onTop = color;
  document
    .querySelector("meta[name=theme-color]")
    ?.setAttribute("content", isOpening() ? OPENING : (onTop ?? ground));
}

export const WIDE = 900;
export const useIsWide = (): boolean => useWindowDimensions().width >= WIDE;

/** The width that a page has, without the menu on the side */
export const MENU_WIDTH = 236;
export const useRoom = (): number => {
  const menu = menuWidth.use() ?? MENU_WIDTH;
  return useWindowDimensions().width - (useIsWide() ? menu : 0);
};

/** Height of buttons and fields: fingers need more than a mouse. */
export const useControlHeight = (): number => (useIsWide() ? 36 : 44);

export const RADIUS = { control: 9, panel: 14 };

export const font = {
  regular: "Barlow_400Regular",
  medium: "Barlow_500Medium",
  bold: "Barlow_600SemiBold",
  /** What is still in the notebook */
  hand: "Caveat_600SemiBold",
  /** Prices, plates and distances, as in the signs of a road */
  figure: "BarlowSemiCondensed_600SemiBold",
};
