import { router, usePathname } from "expo-router";
import { useEffect } from "react";
import { usePagePath } from "./page";
import { MORE, parentOf } from "./places";
import { trail } from "./trail";

/** The pages opened since the login, the last one at the end */
let visited: string[] = [];

/** Remembers where people go, while they are logged in. */
export function useVisits() {
  const path = usePathname();
  useEffect(() => {
    trail.visited(path);
    if (visited.at(-1) === path) return;
    if (visited.at(-2) === path) visited.pop();
    else visited = [...visited.slice(-30), path];
  }, [path]);
  useEffect(() => () => void (visited = []), []);
}

/** What opens by the menu isn't inside of another page */
const isSection = (parent: string) => parent === MORE || parent === "/";

/** From something that was opened in this page, and not by the menu. It is asked while the
 * page opens. */
export function isComingBack(path: string): boolean {
  const inside = parentOf(visited.at(-1) ?? "");
  return visited.at(-2) === path && !!inside && !isSection(inside);
}

export function goBackTo(parent: string) {
  if (visited.length > 1 && router.canGoBack()) router.back();
  else router.replace(parent as "/");
}

/**
 * To the list, once what was open in its own page is saved or deleted. Who came from there
 * goes back to it, so that the list isn't twice in the way back.
 */
export function leaveTo(list: string) {
  if (visited.at(-2) === list && router.canGoBack()) router.back();
  else router.replace(list as "/");
}

/**
 * Goes to the page that was open before, and to the list when this one was opened by its
 * address. It never leaves the app. Null in the sections, which have their own buttons.
 */
export function useWayBack(isWide: boolean): (() => void) | null {
  const path = usePagePath();
  const parent = parentOf(path);
  // With the menu on the side, these are sections too
  if (!parent || (isWide && isSection(parent))) return null;
  return () => goBackTo(parent);
}
