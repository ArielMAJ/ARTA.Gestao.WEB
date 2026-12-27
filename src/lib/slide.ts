/** Further than this, the finger is going somewhere */
export const STARTS_PX = 10;
/** From the borders, a phone goes back to the page before */
const BORDER_PX = 24;
/** Past this part of the page, it goes on to the other one */
const ENOUGH = 0.4;
/** px/ms of a quick movement, which is also enough */
const QUICK = 0.3;
/** What moves when there is no other page on that side */
const HARD = 0.22;

/** Sideways and not down, or null while it isn't known. */
export function isSideways(dx: number, dy: number): boolean | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < STARTS_PX) return null;
  return Math.abs(dx) > Math.abs(dy) * 1.3;
}

export const canBegin = (x: number, width: number): boolean =>
  x > BORDER_PX && x < width - BORDER_PX;

/** Where the pages are while a finger moves them. */
export const placeOf = (dx: number, hasOther: boolean): number =>
  hasOther ? dx : dx * HARD;

/** Whether it goes on to the other page when the finger leaves. */
export function goesOn(dx: number, speed: number, width: number): boolean {
  // Coming back at the end is changing one's mind
  if (Math.abs(speed) > QUICK) return Math.sign(speed) === Math.sign(dx);
  return Math.abs(dx) > width * ENOUGH;
}
