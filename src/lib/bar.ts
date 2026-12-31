/** What the glass bar of a phone, the pages and the menu on the side know of each other. */
import { createContext, useContext, useSyncExternalStore } from "react";

/** One value that is seen from many places. */
export function createCell<T>(first: T) {
  let value = first;
  const listeners = new Set<() => void>();
  const subscribe = (listener: () => void) => {
    listeners.add(listener);
    return () => void listeners.delete(listener);
  };
  const get = () => value;
  return {
    get,
    set: (next: T) => {
      if (Object.is(next, value)) return;
      value = next;
      listeners.forEach((listener) => listener());
    },
    use: () => useSyncExternalStore(subscribe, get, get),
  };
}

export const BAR = {
  /** From the borders of the screen */
  side: 18,
  /** It doesn't get wider than this, such as in a tablet */
  widest: 460,
  tabs: 62,
  /** The row of the assistant, and everything once it is small */
  row: 48,
  /** From one row to the other */
  between: 8,
  /** Inside of the bar, around what marks the page that is open */
  around: 4,
};
export const TALL = BAR.row + BAR.between + BAR.tabs;

/** Only the page that is open and the assistant, for the page to have more room */
export const isBarSmall = createCell(false);

/** Of a page that is under the bar. Null in the others */
export const BarContext = createContext<{
  gap: number;
  tallest: number;
  /** While someone writes, the keyboard has its place */
  isAway: boolean;
} | null>(null);
export const useIsUnderBar = (): boolean => !!useContext(BarContext);
/** What a page leaves empty at its end, so that nothing ends under the bar. */
export function useBarRoom(): number {
  const bar = useContext(BarContext);
  return bar && !bar.isAway ? bar.gap + bar.tallest : 0;
}
/** What the bar covers now, for what floats over it. */
export function useBarHeight(): number {
  const bar = useContext(BarContext);
  const isSmall = isBarSmall.use();
  return bar && !bar.isAway ? bar.gap + (isSmall ? BAR.row : TALL) : 0;
}

/** How far a finger goes before the bar follows it */
const DOWN_PX = 24;
const UP_PX = 12;
/** So close to the top it is always whole */
const TOP_PX = 40;

export interface Scrolled {
  isSmall: boolean;
  top: number;
  /** In the same direction, since it changed */
  moved: number;
}

/** Going down it gets small, and going up it comes back. */
export function afterScroll(was: Scrolled, y: number, end: number): Scrolled {
  // An iPhone goes past both ends and comes back by itself
  const top = Math.min(Math.max(y, 0), Math.max(end, 0));
  const step = top - was.top;
  const moved =
    Math.sign(step) === Math.sign(was.moved) ? was.moved + step : step;
  const isSmall =
    top <= TOP_PX
      ? false
      : moved > DOWN_PX
        ? true
        : moved < -UP_PX
          ? false
          : was.isSmall;
  return { isSmall, top, moved: step ? moved : was.moved };
}

/** Where the pages are: between which two, and how much of the way */
export interface Between {
  from: number;
  to: number;
  share: number;
  isSmooth: boolean;
}

/**
 * Where the mark is in the bar and how much of it is seen. The assistant is a page
 * without a place in it: the mark fades there, instead of going over the others.
 */
export function markAt({ from, to, share }: Between, tabs: number) {
  const part = Math.min(Math.max(share, 0), 1);
  if (from >= tabs) return { at: Math.min(to, tabs - 1), seen: part };
  if (to >= tabs) return { at: from, seen: 1 - part };
  return { at: from + (to - from) * part, seen: 1 };
}

/** Which place a finger is over, from 0 and with what is between two. */
export const placeUnder = (x: number, width: number, tabs: number): number => {
  const each = (width - 2 * BAR.around) / tabs;
  return Math.min(Math.max((x - BAR.around) / each - 0.5, 0), tabs - 1);
};

/** The pages say where they are, and the bar moves them */
export const slides = {
  heard: null as ((now: Between) => void) | null,
  pages: null as {
    to: (place: number) => void;
    leave: (place: number) => void;
  } | null,
};
