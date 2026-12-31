import { useEffect, useRef, useSyncExternalStore } from "react";
import { isKeyboard, useKeyboardArea } from "./in-sight";
import { resizesPage } from "./resizes-page";

/**
 * When a field is chosen, an iPhone moves the whole page up together with the keyboard, and
 * says the final places before it finishes. Anything that the page does by itself meanwhile
 * is added to that movement, and everything goes up and down. So the page waits, and only
 * then takes the size that is left, without the message leaving its place.
 *
 * An Android makes the page smaller at once, after its keyboard is open. There, everything
 * changes in that moment, and slides from where it was (`slideWithPage`).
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
    if (resizesPage) return remain();
    // From one field to another, it is already there
    const seen = window.visualViewport?.height;
    change(seen && isKeyboard(seen) ? null : "opening");
  },
  end: () => {
    if (!isTyping) return;
    // The page still has to come back to its size
    if (resizesPage && isSmaller) return;
    isTyping = false;
    letGo();
    change("closing");
  },
};

/** The parts of a conversation that change place, and where they were */
const MOVES = "[data-moves], [data-ways] > *";
let places = new Map<Element, number>();
const topOf = (one: Element) => one.getBoundingClientRect().top;
function remain() {
  places = new Map(
    [...document.querySelectorAll(MOVES)].map((one) => [one, topOf(one)])
  );
}

let isSmaller = false;
if (resizesPage) {
  window.visualViewport?.addEventListener("resize", () => {
    const { height } = window.visualViewport!;
    if (isKeyboard(height) === isSmaller) return;
    isSmaller = !isSmaller;
    // A field that was already chosen says nothing when it is pressed again
    if (document.activeElement?.closest("[data-moves]")) isTyping ||= isSmaller;
    if (!isSmaller && isTyping) {
      isTyping = false;
      // The button that closes a keyboard leaves the field chosen
      (document.activeElement as HTMLElement | null)?.blur();
    }
    listeners.forEach((listener) => listener());
  });
}

/** From further away the field would begin under the keyboard, and Chrome would scroll the
 * whole page to show it */
const FURTHEST = 40;
/** On an Android, right after the page takes another size */
export function slideWithPage(): void {
  if (!resizesPage || isStill()) return;
  for (const [one, before] of places) {
    const all = one.isConnected ? before - topOf(one) : 0;
    const moved = Math.max(-FURTHEST, Math.min(FURTHEST, all));
    if (Math.abs(moved) < 1) continue;
    one.animate(
      [{ transform: `translateY(${moved}px)` }, { transform: "none" }],
      { duration: 220, easing: "cubic-bezier(0.32, 0.72, 0, 1)" }
    );
  }
  // For when it goes back. Measured now, it would be in the middle of the way
  setTimeout(remain, 260);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const now = () => phase;

const typingNow = () =>
  isTyping &&
  (!resizesPage || isSmaller) &&
  matchMedia("(pointer: coarse)").matches;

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
  useEffect(() => {
    if (!isOn || phase !== "opening") return;
    return () => {
      const seen = window.visualViewport?.height;
      if (now() !== null || !seen || isKeyboard(seen)) return;
      // Such as with a keyboard that isn't on the screen
      letGo();
      remember(null);
    };
  }, [isOn, phase]);
  if (!isOn || phase || !height || resizesPage) return 0;
  return Math.max(0, document.documentElement.clientHeight - height);
}

/** How an iPhone moves the page, measured in recordings of one */
const PHONE = {
  delay: 50,
  duration: 265,
  easing: "cubic-bezier(0.487, 0.537, 0.68, 1.076)",
};
/** For what goes a part of that way: never before the phone, nor much after it */
const WITH_PHONE = { delay: 85, duration: 230, easing: PHONE.easing };
const CLOSING = {
  duration: 340,
  easing: "cubic-bezier(0.38, 0.7, 0.125, 1)",
};
/** When it begins changes a little each time. This is after the end of any of them */
const FADE = { until: 330, all: 480 };

const isStill = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** How far the phone moves the page, which is always the same */
const KEY = "gestao.keyboard.moves";
const shape = () => `${innerWidth}x${document.documentElement.clientHeight}`;
function remembered(): number | null {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return kept?.shape === shape() ? Number(kept.moves) || null : null;
  } catch {
    return null;
  }
}
function remember(moves: number | null) {
  try {
    if (moves) {
      localStorage.setItem(KEY, JSON.stringify({ shape: shape(), moves }));
    } else localStorage.removeItem(KEY);
  } catch {
    // It only comes back later
  }
}

/** Until the page takes its new size, or nobody writes anymore */
let held: Animation[] = [];
const letGo = () => {
  held.forEach((one) => one.cancel());
  held = [];
};
const hold = (
  element: Element,
  frames: Keyframe[],
  timing: KeyframeAnimationOptions
) => void held.push(element.animate(frames, { ...timing, fill: "both" }));

/**
 * It stays where it is while the phone moves the page, going the other way. Nothing says
 * exactly when the phone begins, so it isn't seen while that is fast.
 */
export function stayInPlace(what: unknown) {
  const element = what as HTMLElement | null;
  if (!element || phase !== "opening") return;
  const moves = remembered();
  if (!moves) {
    // The first time, it comes back when the page has its new size
    hold(element, [{ opacity: 1 }, { opacity: 0 }], { duration: 80 });
    element.dataset.comes = "";
    return;
  }
  hold(
    element,
    [{ transform: "none" }, { transform: `translateY(${moves}px)` }],
    PHONE
  );
  hold(
    element,
    [
      { opacity: 1, offset: 0 },
      { opacity: 0, offset: 80 / FADE.all },
      { opacity: 0, offset: FADE.until / FADE.all },
      { opacity: 1, offset: 1 },
    ],
    { duration: FADE.all }
  );
}

/**
 * The text of a conversation goes right to where it will be: over the message, or to the
 * same place when all of it fits over the keyboard.
 */
export function followMessage(what: unknown, list: unknown) {
  const text = what as HTMLElement | null;
  const around = list as HTMLElement | null;
  const last = text?.lastElementChild;
  if (!text || !around || !last || phase !== "opening" || isStill()) return;
  const menu = document.querySelector("[data-menu]")?.clientHeight ?? 0;
  const { paddingTop, paddingBottom } = getComputedStyle(text.parentElement!);
  const used =
    last.getBoundingClientRect().bottom -
    text.getBoundingClientRect().top +
    parseFloat(paddingTop) +
    parseFloat(paddingBottom);
  const left = around.clientHeight + menu - used;
  if (left < 1) return;
  const moves = remembered();
  // More than half of the page is never left without a keyboard
  if (left >= (moves ?? around.clientHeight * 0.4)) stayInPlace(text);
  else {
    hold(
      text,
      [{ transform: "none" }, { transform: `translateY(${left}px)` }],
      WITH_PHONE
    );
  }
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
  letGo();
  ends.forEach((keep) => keep());
  remember(moved > 1 ? moved : null);
  const comes = element.querySelectorAll<HTMLElement>("[data-comes]");
  comes.forEach((one) => delete one.dataset.comes);
  if (isStill()) return;
  const rest = covered - moved;
  if (Math.abs(rest) > 1) {
    const goes = (what: Element, from: number) =>
      what.animate(
        [{ transform: `translateY(${from}px)` }, { transform: "none" }],
        { duration: 260, easing: "cubic-bezier(0.32, 0.72, 0, 1)" }
      );
    goes(element, rest);
    element
      .querySelectorAll("[data-floats]")
      .forEach((one) => goes(one, -rest));
  }
  comes.forEach((one) =>
    one.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 240,
      easing: "ease-out",
    })
  );
}

/** What was in the middle of a page went to its end, or came back. */
export function slideFromMiddle(whole: unknown, isOpening: boolean) {
  const element = whole as HTMLElement | null;
  const first = element?.firstElementChild;
  const last = element?.lastElementChild;
  if (!element || !first || !last || isStill()) return;
  const used =
    last.getBoundingClientRect().bottom - first.getBoundingClientRect().top;
  const middle = (element.clientHeight - used) / 2;
  if (middle < 1 || resizesPage) return;
  for (const one of element.children) {
    one.animate(
      [
        { transform: `translateY(${isOpening ? -middle : middle}px)` },
        { transform: "none" },
      ],
      { ...(isOpening ? WITH_PHONE : CLOSING), fill: "backwards" }
    );
  }
}

const ends = new Set<() => void>();

/** What is at the end of a list stays there when its height changes, in the same frame. */
export function keepEnd(list: unknown): (() => void) | undefined {
  const element = list as HTMLElement | null;
  if (!element) return;
  let height = element.clientHeight;
  const keep = () => {
    const less = height - element.clientHeight;
    height = element.clientHeight;
    if (less) element.scrollTop += less;
  };
  const changes = new ResizeObserver(keep);
  changes.observe(element);
  ends.add(keep);
  return () => {
    changes.disconnect();
    ends.delete(keep);
  };
}
