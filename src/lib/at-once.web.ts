import { flushSync } from "react-dom";

/** What `change` changes is on the screen when this ends, and not in a frame after it. */
export const atOnce = (change: () => void): void => flushSync(change);
