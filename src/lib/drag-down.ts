/** Less than this is a press of someone whose hand moved a little */
const DRAG_PX = 5;
/** Pixels per millisecond: a quick flick is enough, without going far */
const FLICK = 0.3;
/** How much of a sheet has to go down for it to close when it is let go */
const THRESHOLD = 1 / 3;
/** After being still for this long, how fast it was before doesn't matter */
const PAUSE_MS = 80;

/** Mostly up or down, so that a press and a swipe to the side are still what they are. Null
 * while it isn't known. */
export function isUpOrDown(dx: number, dy: number): boolean | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) <= DRAG_PX) return null;
  return Math.abs(dy) > Math.abs(dx);
}

/** With less room than this over it, a sheet already has its whole size */
export const ROOM_PX = 48;

/** Whether a finger moves the sheet, and not what scrolls under it. */
export function movesSheet(
  dy: number,
  /** Of what scrolls there, if anything does */
  scrolled: number,
  /** How much taller the sheet can still get */
  room: number
): boolean {
  // Up, it first gets all of its size. Down, what is inside first goes to its beginning
  return dy < 0 ? room >= ROOM_PX : scrolled <= 0;
}

/** Whether it stays tall when it is let go. */
export function staysTall(
  /** How much taller it is, from 0 to 1 */
  share: number,
  speed: number,
  still: number
): boolean {
  if (still < PAUSE_MS && Math.abs(speed) > FLICK) return speed < 0;
  return share > 1 / 2;
}

/** Where it goes when it is let go: down, or back to its place. */
export function closesAt(
  /** From 0, in its place, to 1, out of sight */
  place: number,
  /** Pixels per millisecond, down */
  speed: number,
  /** Since the last movement */
  still: number
): boolean {
  if (still < PAUSE_MS && Math.abs(speed) > FLICK) return speed > 0;
  return place > THRESHOLD;
}
