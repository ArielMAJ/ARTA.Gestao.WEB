import { useLayoutEffect } from "react";
import { paintBar } from "@/lib/theme";

/** So that it doesn't blink when one part of the app waits right after another */
const BETWEEN_MS = 80;
let waiting = 0;
let leaving: ReturnType<typeof setTimeout> | undefined;

/**
 * The mark of the app, while there is nothing to show yet. It is in the page since before
 * the app loads (`public/index.html`), so it is the same one all the time.
 */
export function Opening() {
  useLayoutEffect(() => {
    const mark = document.getElementById("opening");
    waiting += 1;
    clearTimeout(leaving);
    mark?.classList.remove("gone");
    paintBar();
    return () => {
      waiting -= 1;
      leaving = setTimeout(() => {
        if (waiting) return;
        mark?.classList.add("gone");
        paintBar();
      }, BETWEEN_MS);
    };
  }, []);
  return null;
}
