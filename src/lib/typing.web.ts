import { useEffect, useRef, useSyncExternalStore } from "react";
import { isKeyboard, useKeyboardArea } from "./in-sight";

/**
 * When a field is chosen, an iPhone moves the whole page up together with the keyboard, and
 * says the final places before it finishes. Anything that the page does by itself meanwhile
 * is added to that movement, and everything goes up and down. So the page waits, and only
 * then takes the size that is left, without the message leaving its place.
 */
type Phase = "opening" | "closing" | null;

/** Longer than a keyboard takes to come or to go */
const PHASE_MS = { opening: 550, closing: 700 };
/** Someone can be moving the page */
const SETTLED_MS = 300;

let phase: Phase = null;
let isTyping = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

const change = (next: Phase) => {
  phase = next;
  clearTimeout(timer);
  if (next) timer = setTimeout(() => change(null), PHASE_MS[next]);
  listeners.forEach((listener) => listener());
};

/** A phone only opens its keyboard for a field that was touched */
const TOUCH_MS = 1000;
let touchedAt = -Infinity;
for (const event of ["touchstart", "touchend"]) {
  globalThis.document?.addEventListener(
    event,
    () => void (touchedAt = performance.now()),
    { capture: true, passive: true }
  );
}

export const typing = {
  begin: () => {
    if (performance.now() - touchedAt > TOUCH_MS) return;
    isTyping = true;
    // From one field to another, it is already there
    const seen = window.visualViewport?.height;
    change(seen && isKeyboard(seen) ? null : "opening");
  },
  end: () => {
    if (!isTyping) return;
    isTyping = false;
    change("closing");
  },
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const now = () => phase;

const typingNow = () => isTyping && matchMedia("(pointer: coarse)").matches;

/** Whether someone is writing a message with their fingers, whatever the browser says about
 * the keyboard. */
export const useIsTyping = (): boolean =>
  useSyncExternalStore(subscribe, typingNow, typingNow);

/** How much of the page the keyboard covers, once it is in its place. */
export function useCovered(isOn: boolean): number {
  const area = useKeyboardArea();
  const phase = useSyncExternalStore(subscribe, now, now);
  const height = area?.height;
  const hadKeyboard = useRef(false);
  useEffect(() => {
    if (height) {
      hadKeyboard.current = true;
      return;
    }
    if (phase || !hadKeyboard.current) return;
    hadKeyboard.current = false;
    // The button that closes a keyboard leaves the field chosen. Then the next press
    // wouldn't say that someone begins to write, and the page would only follow it late
    if (isTyping) (document.activeElement as HTMLElement | null)?.blur();
  }, [height, phase]);
  const isMoved = (area?.top ?? 0) > 1;
  useEffect(() => {
    if (!isOn || phase || !isMoved) return;
    // All of the page fits over the keyboard, so there is nothing further down to see
    const back = setTimeout(() => window.scrollTo(0, 0), SETTLED_MS);
    return () => clearTimeout(back);
  }, [isOn, phase, isMoved]);
  if (!isOn || phase || !height) return 0;
  return Math.max(0, document.documentElement.clientHeight - height);
}

/**
 * Together with the page taking its new size, undoes what the phone moved: what is over the
 * keyboard stays where it was. If the phone moved it less than that, it goes the rest.
 */
export function takePlace(page: unknown, covered: number) {
  const element = page as HTMLElement | null;
  if (!element) return;
  const moved = window.visualViewport?.pageTop ?? window.scrollY;
  window.scrollTo(0, 0);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const rest = covered - moved;
  if (Math.abs(rest) > 1) {
    element.animate(
      [{ transform: `translateY(${rest}px)` }, { transform: "none" }],
      { duration: 260, easing: "cubic-bezier(0.32, 0.72, 0, 1)" }
    );
  }
  // What had gone out of the screen, or has another place now
  element.querySelectorAll("[data-comes]").forEach((one) =>
    one.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 240,
      easing: "ease-out",
    })
  );
}

/** What is at the end of a list stays there when its height changes, in the same frame. */
export function keepEnd(list: unknown): (() => void) | undefined {
  const element = list as HTMLElement | null;
  if (!element) return;
  let height = element.clientHeight;
  const changes = new ResizeObserver(() => {
    const less = height - element.clientHeight;
    height = element.clientHeight;
    if (less) element.scrollTop += less;
  });
  changes.observe(element);
  return () => changes.disconnect();
}
