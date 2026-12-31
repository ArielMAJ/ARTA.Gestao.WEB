import { createCell } from "./bar";
import { createPreference } from "./preference";

/** The menu on the side of a computer: with the names, or only the icons */
export const menuPreference = createPreference(
  "gestao.menu",
  ["open", "icons"],
  "open"
);
export const GLASS_MENU = { open: 236, icons: 66, around: 10 };
/** What the menu on the side takes. Null when it is the usual one */
export const menuWidth = createCell<number | null>(null);
