import {
  type ComponentRef,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useState,
} from "react";
import type { View } from "react-native";

/** Screens of distance at which the next part of a list is asked for */
const AHEAD = 3;
/** Screens of distance at which what was out of sight is drawn again */
const AROUND = 2.5;

/** What scrolls around something: its page or its sheet. */
function pageOf(node: Element): Element | null {
  for (let at = node.parentElement; at; at = at.parentElement) {
    if (/auto|scroll/.test(getComputedStyle(at).overflowY)) return at;
  }
  return null;
}

function useNear(
  ref: RefObject<ComponentRef<typeof View> | null>,
  screens: number,
  first: boolean
) {
  const [isNear, setIsNear] = useState(first);
  useEffect(() => {
    const node = ref.current as unknown as Element;
    const watch = new IntersectionObserver(
      (seen) => setIsNear(seen[seen.length - 1].isIntersecting),
      // The distance only counts from the element that really scrolls
      { root: pageOf(node), rootMargin: `${screens * 100}% 0%` }
    );
    watch.observe(node);
    return () => watch.disconnect();
  }, [ref, screens]);
  return isNear;
}

export const canLookAhead = true;

/** The end of the list is close, and it is time for the next part. */
export const useIsAhead = (
  ref: RefObject<ComponentRef<typeof View> | null>
): boolean => useNear(ref, AHEAD, false);

/** Close enough to be drawn. `first` is the answer until the browser gives one. */
export const useIsAround = (
  ref: RefObject<ComponentRef<typeof View> | null>,
  first: boolean
): boolean => useNear(ref, AROUND, first);

/** Tells where the page is, and puts it back where it was. */
export function useScroll(
  ref: RefObject<ComponentRef<typeof View> | null>,
  start: number,
  onMove: (y: number) => void
): void {
  useLayoutEffect(() => {
    const page = pageOf(ref.current as unknown as Element);
    if (!page) return;
    if (start) page.scrollTop = start;
    const tell = () => onMove(page.scrollTop);
    page.addEventListener("scroll", tell, { passive: true });
    return () => page.removeEventListener("scroll", tell);
    // Only when it opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}
