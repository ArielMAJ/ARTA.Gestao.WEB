import { useEffect, useSyncExternalStore } from "react";
import { useKeyboardArea } from "./in-sight";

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
const KEY = "gestao.keyboard";

let phase: Phase = null;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

const change = (next: Phase) => {
  phase = next;
  clearTimeout(timer);
  if (next) timer = setTimeout(() => change(null), PHASE_MS);
  listeners.forEach((listener) => listener());
};

export const typing = {
  begin: () => change("opening"),
  end: () => change("closing"),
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
      const { height = innerHeight } = window.visualViewport ?? {};
      if (now() === null && innerHeight - height < 1) remember(null);
    };
  }, [isOn, phase]);
  if (!isOn || phase === "closing") return null;
  const seen = (phase === "opening" && remembered()) || height;
  return seen ? { top: area?.top ?? 0, seen } : null;
}

/** Further than this, the finger was moving the page */
const STILL_PX = 10;

/**
 * An iPhone moves the whole page to show a field that the keyboard will cover, at the same
 * time as the page makes room for it. It doesn't when the field is out of the way at the
 * moment when it is chosen.
 */
export function watchTouch(field: unknown): (() => void) | undefined {
  const element = field as HTMLElement | null;
  const isApple =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (!element || !isApple) return;
  let began = 0;
  const start = ({ touches }: TouchEvent) => void (began = touches[0].clientY);
  const end = (event: TouchEvent) => {
    const moved = Math.abs(event.changedTouches[0].clientY - began);
    if (document.activeElement === element || moved > STILL_PX) return;
    event.preventDefault();
    element.style.transform = "translateY(-2000px)";
    element.focus({ preventScroll: true });
    requestAnimationFrame(() => (element.style.transform = ""));
  };
  element.addEventListener("touchstart", start, { passive: true });
  element.addEventListener("touchend", end);
  return () => {
    element.removeEventListener("touchstart", start);
    element.removeEventListener("touchend", end);
  };
}
