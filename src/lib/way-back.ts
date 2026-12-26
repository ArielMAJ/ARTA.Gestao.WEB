import { router, usePathname } from "expo-router";
import { useEffect } from "react";

/** The pages opened since the login, the last one at the end */
let visited: string[] = [];

const PARENTS: [RegExp, string][] = [
  [/^\/services\/./, "/services"],
  [/^\/expenses\/./, "/expenses"],
  [/^\/partners\/./, "/partners"],
  [/^\/settings\/forms\/./, "/settings"],
  [/^\/about(\/|$)/, "/more"],
  [
    /^\/(partners|team|settings|connections|account|assistant|platform|history)$/,
    "/more",
  ],
];

/** The page that each one is inside of. The sections are in none. */
export const parentOf = (path: string): string | null =>
  PARENTS.find(([inside]) => inside.test(path))?.[1] ?? null;

/** Remembers where people go, while they are logged in. */
export function useVisits() {
  const path = usePathname();
  useEffect(() => {
    if (visited.at(-1) === path) return;
    if (visited.at(-2) === path) visited.pop();
    else visited = [...visited.slice(-30), path];
  }, [path]);
  useEffect(() => () => void (visited = []), []);
}

/** From something that was opened in this page, and not by the menu. It is asked while the
 * page opens. */
export function isComingBack(path: string): boolean {
  const inside = parentOf(visited.at(-1) ?? "");
  return visited.at(-2) === path && !!inside && inside !== "/more";
}

export function goBackTo(parent: string) {
  if (visited.length > 1 && router.canGoBack()) router.back();
  else router.replace(parent as "/");
}

/**
 * Goes to the page that was open before, and to the list when this one was opened by its
 * address. It never leaves the app. Null in the sections, which have their own buttons.
 */
export function useWayBack(isWide: boolean): (() => void) | null {
  const path = usePathname();
  const parent = parentOf(path);
  // With the menu on the side, these are sections too
  if (!parent || (isWide && parent === "/more")) return null;
  return () => goBackTo(parent);
}
