import type { Fingers } from "./drag-anywhere";
import { isUpOrDown } from "./drag-down";

/** What is dragged by itself */
const OWN =
  "[role=slider], [role=switch], [role=radiogroup], [data-drags], input[type=range]";

/** What scrolls up and down under the finger, inside of the sheet */
function scrollerOf(from: Element, sheet: Element): Element | null {
  for (
    let at: Element | null = from;
    at && at !== sheet;
    at = at.parentElement
  ) {
    if (
      at.scrollHeight > at.clientHeight + 1 &&
      /auto|scroll/.test(getComputedStyle(at).overflowY)
    ) {
      return at;
    }
  }
  return null;
}

/** Moves a sheet with a finger over any part of it. */
export function dragsAnywhere(
  sheet: unknown,
  fingers: Fingers
): (() => void) | undefined {
  const element = sheet as HTMLElement;
  let begun: { x: number; y: number; scroller: Element | null } | null = null;
  let isMoving = false;
  let last = { y: 0, at: 0, speed: 0 };
  const start = ({ touches, target }: TouchEvent) => {
    fingers.onTouch(true);
    if (isMoving) return;
    const from = target as Element;
    const { clientX: x, clientY: y } = touches[0];
    // Another sheet can be open over this one, inside of it
    const isOwn = from.closest("[data-testid=sheet]") === element;
    begun =
      touches.length === 1 && isOwn && !from.closest(OWN)
        ? { x, y, scroller: scrollerOf(from, element) }
        : null;
    last = { y, at: performance.now(), speed: 0 };
  };
  const move = (event: TouchEvent) => {
    if (!begun) return;
    const { clientX: x, clientY: y } = event.touches[0];
    if (!isMoving) {
      const dy = y - begun.y;
      const goes = isUpOrDown(x - begun.x, dy);
      if (goes === null) return;
      if (!goes || !fingers.begins(dy, begun.scroller?.scrollTop ?? 0)) {
        begun = null;
        return;
      }
      isMoving = true;
      // From here, without a jump of what it took to know
      begun.y = y;
      fingers.begin();
    }
    if (event.cancelable) event.preventDefault();
    const at = performance.now();
    const speed = (y - last.y) / Math.max(1, at - last.at);
    last = { y, at, speed: last.speed * 0.4 + speed * 0.6 };
    fingers.move(y - begun.y);
  };
  const end = ({ touches }: TouchEvent) => {
    if (touches.length) return;
    // After it, the browser also says that a mouse was there
    setTimeout(() => fingers.onTouch(false), 400);
    begun = null;
    if (!isMoving) return;
    isMoving = false;
    fingers.letGo(last.speed);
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
}
