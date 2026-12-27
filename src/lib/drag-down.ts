/** Less than this is a press of someone whose hand moved a little */
const DRAG_PX = 5;
/** Pixels per millisecond: a quick flick is enough, without going far */
const FLICK = 0.3;
/** How much of a sheet has to go down for it to close when it is let go */
const THRESHOLD = 1 / 3;
/** After being still for this long, how fast it was before doesn't matter */
const PAUSE_MS = 80;

/** Mostly down, so that a press and a swipe to the side are still what they are */
export const isDragDown = (dx: number, dy: number): boolean =>
  dy > DRAG_PX && dy > Math.abs(dx);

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
