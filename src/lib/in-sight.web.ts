import { useEffect } from "react";
import { useVisibleArea } from "./visible-area";

/** Less than this is a bar of the browser, and not a keyboard */
const KEYBOARD_PX = 140;
const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The button to save follows the page, over what is under it */
const barOver = (one: Element) =>
  one.closest("[aria-modal=true]")
    ? 0
    : (document.querySelector("[data-bar]")?.getBoundingClientRect().height ??
        0) + 20;

function show(one: Element) {
  const { style } = one as HTMLElement;
  style.scrollMarginTop = "20px";
  style.scrollMarginBottom = `${barOver(one)}px`;
  one.scrollIntoView({
    behavior: isStill() ? "auto" : "smooth",
    block: "center",
  });
}

/**
 * Goes to the first field that is marked as wrong, once it is drawn. With a mouse, it is
 * also ready to be written. On a phone the keyboard would hide what is wrong with it.
 */
export function showFirstProblem(): void {
  setTimeout(() => {
    const sheets = document.querySelectorAll("[aria-modal=true]");
    const place = sheets[sheets.length - 1] ?? document;
    const first = place.querySelector("[data-problem]");
    if (!first) return;
    show(first);
    if (matchMedia("(pointer: fine)").matches) {
      first
        .querySelector<HTMLElement>("input, textarea, [role=button]")
        ?.focus({ preventScroll: true });
    }
  }, 60);
}

/** The part of its page or sheet that isn't under the keyboard or a bar. */
function isInSight(field: Element): boolean {
  const { top, bottom } = field.getBoundingClientRect();
  const area = window.visualViewport;
  let first = area?.offsetTop ?? 0;
  let last = first + (area?.height ?? innerHeight);
  for (let at = field.parentElement; at; at = at.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(at).overflowY)) {
      const around = at.getBoundingClientRect();
      first = Math.max(first, around.top);
      last = Math.min(last, around.bottom);
      break;
    }
  }
  last -= barOver(field);
  return top >= first && bottom <= last;
}

/** What is being written stays in sight when the keyboard opens over the page. */
export function useFocusInSight(): void {
  useEffect(() => {
    let timers: ReturnType<typeof setTimeout>[] = [];
    const look = () => {
      timers.forEach(clearTimeout);
      // Right after the page changes its size, and when the keyboard finished opening
      timers = [120, 420].map((ms) =>
        setTimeout(() => {
          const field = document.activeElement;
          if (
            field?.matches(
              "input:not([data-stays]), textarea:not([data-stays])"
            ) &&
            !isInSight(field)
          ) {
            show(field);
          }
        }, ms)
      );
    };
    document.addEventListener("focusin", look);
    window.visualViewport?.addEventListener("resize", look);
    return () => {
      timers.forEach(clearTimeout);
      document.removeEventListener("focusin", look);
      window.visualViewport?.removeEventListener("resize", look);
    };
  }, []);
}

/**
 * An iPhone moves the whole page up with the keyboard. An Android makes the page smaller,
 * as `public/index.html` asks, and nothing has to be moved back.
 */
export const resizesPage = /Android/.test(globalThis.navigator?.userAgent);

/** With the keyboard, `innerHeight` of an iPhone can get smaller too. This one doesn't */
const heightNow = () =>
  Math.max(document.documentElement.clientHeight, window.innerHeight);
/** Of an Android, before the keyboard took a part of the page */
let whole = { width: 0, height: 0 };
if (resizesPage) {
  const keep = () => {
    const height = heightNow();
    const isWriting = document.activeElement?.matches(
      "input, textarea, [contenteditable]"
    );
    // Turning the phone or sharing the screen with another app isn't a keyboard
    if (
      !isWriting ||
      window.innerWidth !== whole.width ||
      height > whole.height
    ) {
      whole = { width: window.innerWidth, height };
    }
  };
  keep();
  window.addEventListener("resize", keep);
}
const pageHeight = () => Math.max(heightNow(), whole.height);
export const isKeyboard = (seen: number): boolean =>
  pageHeight() - seen > KEYBOARD_PX;

/** What is left of the screen while the keyboard is open. Null while it isn't. */
export function useKeyboardArea() {
  const area = useVisibleArea(true);
  return area && isKeyboard(area.height) ? area : null;
}
