import { getLocales } from "expo-localization";
import { Dimensions } from "react-native";
import { newId } from "./new-id";
import { settings } from "./settings-storage";

export interface FromBrowser {
  browser: string;
  /** Its size, time zone and language */
  screen: string;
}

const KEY = "gestao.browser";
/** While it can't be kept, such as in a private window that refuses it */
let current: string | null = null;

/** A number made at random, the same for whoever uses this browser or phone. */
async function mark(): Promise<string> {
  const kept = await settings.read(KEY).catch(() => null);
  if (kept && /^[\w-]{16,80}$/.test(kept)) return kept;
  current ??= newId()
    .replace(/[^\w-]/g, "")
    .padEnd(16, "0");
  await settings.save(KEY, current).catch(() => null);
  return current;
}

/**
 * Goes only when someone creates a company or chooses a plan, to give one free trial to
 * each person. The server turns it into a code that nobody can read back.
 */
export async function fromBrowser(): Promise<FromBrowser> {
  const { width, height, scale } = Dimensions.get("screen");
  // The same with the phone on its side
  const size = [width, height]
    .sort((one, other) => one - other)
    .map(Math.round);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  const [locale] = getLocales();
  return {
    browser: await mark(),
    screen: [`${size.join("x")}x${scale}`, zone, locale?.languageTag ?? ""]
      .join("|")
      .slice(0, 80),
  };
}
