import { useEffect, useRef, useSyncExternalStore } from "react";
import { isKeyboard, useKeyboardArea } from "./in-sight";

/**
 * The browser only says that there is a keyboard when it finished opening, and then
 * everything would jump. As it always has the same size, the page goes to its place
 * together with it, and what the browser says after only confirms.
 */
type Phase = "opening" | "closing" | null;

/** Longer than a keyboard takes to come, and for the browser to say it */
const PHASE_MS = 700;
/** Until then its size can still be changing */
const SETTLED_MS = 300;
const KEY = "gestao.keyboard.size";

let phase: Phase = null;
let isTyping = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

const change = (next: Phase) => {
  phase = next;
  clearTimeout(timer);
  if (next) timer = setTimeout(() => change(null), PHASE_MS);
  listeners.forEach((listener) => listener());
};

export const typing = {
  begin: () => {
    isTyping = true;
    change("opening");
  },
  end: () => {
    isTyping = false;
    change("closing");
  },
};

/** Another one when the phone is turned */
const shape = () => `${innerWidth}x${document.documentElement.clientHeight}`;

function remembered(): number | null {
  try {
    const kept = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return kept?.shape === shape() ? Number(kept.seen) || null : null;
  } catch {
    return null;
  }
}
function remember(seen: number | null) {
  try {
    if (seen === null) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify({ shape: shape(), seen }));
  } catch {
    // It only moves later
  }
}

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

/** How much of the page is seen over the keyboard. Null without one. */
export function useRise(isOn: boolean): { top: number; seen: number } | null {
  const area = useKeyboardArea();
  const phase = useSyncExternalStore(subscribe, now, now);
  const height = area?.height;
  useEffect(() => {
    if (!isOn || !height || phase) return;
    const settled = setTimeout(() => remember(height), SETTLED_MS);
    return () => clearTimeout(settled);
  }, [isOn, height, phase]);
  useEffect(() => {
    if (!isOn || phase !== "opening") return;
    return () => {
      // Such as with a keyboard that isn't on the screen
      const seen = window.visualViewport?.height;
      if (now() === null && seen && !isKeyboard(seen)) remember(null);
    };
  }, [isOn, phase]);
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
  if (!isOn || phase === "closing") return null;
  const seen = (phase === "opening" && remembered()) || height;
  if (!seen) return null;
  // While the phone moves, it can say places that are out of the page
  const lowest = document.documentElement.clientHeight - seen;
  return { top: Math.max(0, Math.min(area?.top ?? 0, lowest)), seen };
}

/**
 * An iPhone moves the whole page to show a field that the keyboard will cover, at the same
 * time as the page makes room for it. It doesn't for one that can't be seen at the moment
 * when it is chosen, and nobody notices a single frame.
 */
export function stayStill(field: unknown): (() => void) | undefined {
  const element = field as HTMLElement | null;
  const isApple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!element || !isApple) return;
  const hide = () => {
    element.style.opacity = "0";
    setTimeout(() => (element.style.opacity = ""));
  };
  element.addEventListener("focus", hide);
  return () => element.removeEventListener("focus", hide);
}
