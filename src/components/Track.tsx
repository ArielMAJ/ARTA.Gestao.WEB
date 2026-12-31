import { type Href, router, usePathname } from "expo-router";
import {
  type ComponentRef,
  type ComponentType,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Platform, View } from "react-native";
import { atOnce } from "@/lib/at-once";
import { type Between, slides } from "@/lib/bar";
import { BesideContext } from "@/lib/page";
import { MORE, hrefOf } from "@/lib/places";
import { useFeature } from "@/lib/me";
import { canBegin, goesOn, isSideways, placeOf } from "@/lib/slide";
import { useIsWide } from "@/lib/theme";
import { useIsTyping } from "@/lib/typing";
import Assistant from "@/pages/Assistant";
import Home from "@/pages/Home";
import More from "@/pages/More";
import Services from "@/pages/Services";
import { ExpenseList } from "./ExpenseList";
import { isStill } from "./motion";
import { IN_BAR, useSections } from "./Places";

const PAGES: Record<string, ComponentType> = {
  "/": Home,
  "/services": Services,
  "/assistant": Assistant,
  "/expenses": ExpenseList,
  [MORE]: More,
};

/** It is there, but isn't seen */
const AWAY = Platform.select({ web: { visibility: "hidden" } as object });

/** Of a page that a phone shows beside the others, in `Track`. */
export function besideOthers(Page: ComponentType) {
  return function Alone() {
    return useIsWide() ? <Page /> : null;
  };
}

/** In the order of the menu. */
function useOrder(): string[] {
  const sections = useSections();
  const isGlass = useFeature("glass-bar");
  return useMemo(() => {
    const paths = sections.slice(0, IN_BAR).map(hrefOf);
    if (isGlass) {
      // It isn't in the bar, but over it
      const last = sections.includes("assistant") ? [hrefOf("assistant")] : [];
      return [...paths, MORE, ...last];
    }
    // It has the place in the middle
    if (sections.includes("assistant")) paths.splice(2, 0, hrefOf("assistant"));
    return [...paths, MORE];
  }, [sections, isGlass]);
}

/** The page that is open, and the one that comes in or goes out beside it */
interface Shown {
  path: string;
  other?: {
    path: string;
    side: 1 | -1;
    /** It takes the place, and isn't only seen under a finger */
    goes?: boolean;
  };
  /** The bar is what moves them. Once it leaves them, until another page than this opens */
  byBar?: {
    left?: string;
    /** The finger can come back to them, so they aren't drawn again each time */
    seen?: string[];
  };
}

/** Pages that move by themselves, or have something that is dragged */
const OWN =
  "[role=slider], [role=switch], [role=radiogroup], input, [contenteditable], [data-drags]";

/** What scrolls sideways moves by itself, and not the page. */
function movesAlone(from: Element, until: Element): boolean {
  if (from.closest(OWN)) return true;
  for (
    let at: Element | null = from;
    at && at !== until;
    at = at.parentElement
  ) {
    if (
      at.scrollWidth > at.clientWidth + 1 &&
      /auto|scroll/.test(getComputedStyle(at).overflowX)
    ) {
      return true;
    }
  }
  return false;
}

/** A whole page goes further than anything else, so it takes longer */
const SLIDE_MS = 480;
/** It begins and ends slowly. What a finger let go is already moving, and only slows down */
const EASE = {
  begins: "cubic-bezier(0.45, 0.05, 0.15, 1)",
  goesOn: "cubic-bezier(0.22, 0.7, 0.2, 1)",
};

/**
 * On a phone, the pages of the menu are side by side: pressing one or dragging with a
 * finger goes from one to the other. Only the ones that can be seen are there.
 */
export function Track({ children }: { children: ReactNode }) {
  const path = usePathname();
  const order = useOrder();
  const wide = useIsWide();
  const isTyping = useIsTyping();
  const isBeside = !wide && order.includes(path);
  const [shown, setShown] = useState<Shown>({ path });
  const track = useRef<ComponentRef<typeof View>>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** Where the pages are now, in px from the one that is open */
  const place = useRef(0);
  /** Where the bar wants them */
  const byBar = useRef(0);
  const now = useRef({ shown, order, path, isTyping });
  const node = () => track.current as unknown as HTMLElement | null;

  const put = (x: number, isSmooth: boolean) => {
    const ease = place.current ? EASE.goesOn : EASE.begins;
    place.current = x;
    const { style } = node() ?? {};
    if (!style) return;
    style.transition = isSmooth ? `transform ${SLIDE_MS}ms ${ease}` : "none";
    // At rest without any, so that something inside can cover the whole screen
    style.transform = x || isSmooth ? `translateX(${x}px)` : "none";
  };
  /** Where they are, for the mark in the bar to go with them */
  const say = (
    from: string,
    to: string | undefined,
    where: Partial<Between>
  ) => {
    const { order } = now.current;
    const at = order.indexOf(from);
    slides.heard?.({
      from: at,
      to: to === undefined ? at : order.indexOf(to),
      share: 0,
      isSmooth: false,
      ...where,
    });
  };
  const seenAt = () => {
    const now = getComputedStyle(node()!).transform;
    return now === "none" ? 0 : new DOMMatrix(now).m41;
  };

  // Another page was opened, by the menu, by a link or by the end of a movement
  if (shown.byBar?.left && shown.byBar.left !== path) {
    setShown({ ...shown, byBar: undefined });
  } else if (
    isBeside &&
    !shown.byBar &&
    (shown.other?.goes ? shown.other.path : shown.path) !== path
  ) {
    if (shown.other?.path === path) {
      setShown({ ...shown, other: { ...shown.other, goes: true } });
    } else {
      // In the middle of a movement, it goes on from the one that was coming in
      const from = shown.other?.goes ? shown.other.path : shown.path;
      const side = order.indexOf(path) > order.indexOf(from) ? 1 : -1;
      setShown(
        order.includes(from) && Platform.OS === "web" && !isStill()
          ? { path: from, other: { path, side, goes: true } }
          : { path }
      );
    }
  }
  if (!isBeside && shown.path !== path) setShown({ path });

  const { other } = shown;
  const goesTo = other?.goes ? other : null;
  useLayoutEffect(() => {
    if (!goesTo) return;
    const element = node();
    if (!element) return setShown({ path });
    // It begins where the finger, or the movement before it, left it
    put(place.current, false);
    say(shown.path, goesTo.path, {
      share: Math.abs(place.current) / element.clientWidth,
    });
    void element.offsetWidth;
    put(-goesTo.side * element.clientWidth, true);
    say(shown.path, goesTo.path, { share: 1, isSmooth: true });
    timer.current = setTimeout(
      () => setShown({ path: goesTo.path }),
      SLIDE_MS + 20
    );
    return () => {
      clearTimeout(timer.current);
      // From the one that came in: nothing at the end, and what is left in the middle
      place.current = isBeside
        ? seenAt() + goesTo.side * element.clientWidth
        : 0;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goesTo?.path]);
  // The one that came in is now the one that is open
  useLayoutEffect(() => {
    if (shown.byBar && !goesTo) put(byBar.current, false);
    else if (!other) put(0, false);
  }, [shown, other]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    now.current = { shown, order, path, isTyping };
  });
  useEffect(() => {
    if (!isBeside || Platform.OS !== "web") return;
    const element = node();
    if (!element) return;
    let begun: { x: number; y: number } | null = null;
    let isMoving = false;
    let last = { x: 0, at: 0, speed: 0 };
    const start = ({ touches, target }: TouchEvent) => {
      const { clientX: x, clientY: y } = touches[0];
      const { shown, isTyping } = now.current;
      isMoving = false;
      begun =
        touches.length === 1 &&
        !isTyping &&
        !shown.other &&
        canBegin(x, element.clientWidth) &&
        !movesAlone(target as Element, element)
          ? { x, y }
          : null;
      last = { x, at: performance.now(), speed: 0 };
    };
    const move = (event: TouchEvent) => {
      if (!begun) return;
      const { clientX: x, clientY: y } = event.touches[0];
      const dx = x - begun.x;
      if (!isMoving) {
        const sideways = isSideways(dx, y - begun.y);
        if (sideways === null) return;
        if (!sideways) {
          begun = null;
          return;
        }
        isMoving = true;
        // From here, and not with a jump of what it took to know
        begun.x = x;
      }
      if (event.cancelable) event.preventDefault();
      const { order, path } = now.current;
      const side = dx < 0 ? 1 : -1;
      const next = order[order.indexOf(path) + side];
      setShown((was) =>
        was.other?.path === next
          ? was
          : { path, other: next ? { path: next, side } : undefined }
      );
      const at = performance.now();
      const speed = (x - last.x) / Math.max(1, at - last.at);
      last = { x, at, speed: last.speed * 0.4 + speed * 0.6 };
      const moved = x - begun.x;
      const seen = placeOf(moved, !!next && Math.sign(moved || dx) === -side);
      put(seen, false);
      say(path, next, { share: Math.abs(seen) / element.clientWidth });
    };
    const end = () => {
      if (!begun || !isMoving) return;
      const moved = last.x - begun.x;
      begun = null;
      isMoving = false;
      const { order, path } = now.current;
      const next = order[order.indexOf(path) + (moved < 0 ? 1 : -1)];
      const speed = performance.now() - last.at > 80 ? 0 : last.speed;
      if (next && goesOn(moved, speed, element.clientWidth)) {
        router.navigate(next as Href);
        return;
      }
      put(0, !isStill());
      say(path, next, { isSmooth: !isStill() });
      timer.current = setTimeout(() => setShown({ path }), SLIDE_MS + 20);
    };
    element.addEventListener("touchstart", start, { passive: true });
    element.addEventListener("touchmove", move, { passive: false });
    element.addEventListener("touchend", end);
    element.addEventListener("touchcancel", end);
    return () => {
      element.removeEventListener("touchstart", start);
      element.removeEventListener("touchmove", move);
      element.removeEventListener("touchend", end);
      element.removeEventListener("touchcancel", end);
    };
  }, [isBeside]);

  // The bar takes them along with the finger that drags it, also over many of them
  useEffect(() => {
    if (!isBeside || Platform.OS !== "web") return;
    const width = () => node()?.clientWidth ?? 0;
    const show = (left: string, right: string | undefined) =>
      setShown((was) => {
        const isHeld = was.byBar && !was.byBar.left;
        if (isHeld && was.path === left && was.other?.path === right)
          return was;
        const seen = [
          ...((isHeld && was.byBar?.seen) || []),
          was.path,
          left,
          ...(right ? [right] : []),
        ];
        return {
          path: left,
          other: right ? { path: right, side: 1 } : undefined,
          byBar: { seen: [...new Set(seen)] },
        };
      });
    slides.pages = {
      to: (at) => {
        const { order } = now.current;
        const left = Math.floor(at);
        const part = at - left;
        clearTimeout(timer.current);
        byBar.current = -part * width();
        // In the same frame, or the page before this one is seen in the place of the next
        atOnce(() => show(order[left], part ? order[left + 1] : undefined));
        put(byBar.current, false);
      },
      leave: (at) => {
        const { order, path } = now.current;
        const left = Math.floor(at);
        const next = order[Math.round(at)];
        const byItself = next === path ? undefined : { left: path };
        if (at === left || isStill()) {
          put(0, false);
          setShown({ path: next, byBar: byItself });
        } else if (next === order[left]) {
          // It goes back to the one on the left, seen from the one on the right
          place.current = byBar.current + width();
          setShown({
            path: order[left + 1],
            other: { path: next, side: -1, goes: true },
            byBar: byItself,
          });
        } else {
          setShown({
            path: order[left],
            other: { path: next, side: 1, goes: true },
            byBar: byItself,
          });
        }
        if (next !== path) router.navigate(next as Href);
      },
    };
    return () => void (slides.pages = null);
  }, [isBeside]); // eslint-disable-line react-hooks/exhaustive-deps

  const pages = [
    { path: shown.path, side: 0 },
    ...(other ? [other] : []),
    ...(shown.byBar?.seen ?? [])
      .filter((one) => one !== shown.path && one !== other?.path)
      .map((path) => ({ path, side: null })),
    // One that changes its place among the others would begin again
  ].sort((a, b) => order.indexOf(a.path) - order.indexOf(b.path));
  return (
    <View style={{ flex: 1, overflow: "hidden" }}>
      {isBeside && (
        <View
          ref={track}
          {...{ dataSet: { track: "" } }}
          style={[
            { flex: 1 },
            Platform.select({ web: { touchAction: "pan-y" } as object }),
          ]}
        >
          {pages.map(({ path: one, side }) => {
            const Page = PAGES[one];
            return (
              Page && (
                <View
                  key={one}
                  aria-hidden={one !== path}
                  style={[
                    {
                      position: "absolute",
                      top: 0,
                      bottom: 0,
                      width: "100%",
                      left: `${(side ?? 0) * 100}%`,
                    },
                    side === null && AWAY,
                  ]}
                >
                  <BesideContext value={{ path: one, isOpen: one === path }}>
                    <Page />
                  </BesideContext>
                </View>
              )
            );
          })}
        </View>
      )}
      {/* It is what goes to the other pages, so it is always here */}
      <View style={isBeside ? { display: "none" } : { flex: 1 }}>
        {children}
      </View>
    </View>
  );
}
