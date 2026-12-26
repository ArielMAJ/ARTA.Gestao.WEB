import { useEffect, useRef, useState } from "react";
import { isStill } from "./motion";

/** Of what is left to show, in each frame. More of it goes faster, so it never lags */
const PART = 1 / 14;

/**
 * Text that is written while it arrives. The pieces come in jumps, and here they flow. What
 * was already there when it opened shows at once.
 */
export function useTyped(text: string): string {
  const [shown, setShown] = useState(text.length);
  const target = useRef(text);
  // Another text began
  const isOther = !text.startsWith(target.current.slice(0, shown));
  useEffect(() => {
    target.current = text;
  }, [text]);
  const now = isOther ? 0 : Math.min(shown, text.length);
  useEffect(() => {
    if (now >= text.length) {
      if (now !== shown) setShown(now);
      return;
    }
    if (isStill()) {
      setShown(text.length);
      return;
    }
    const frame = requestAnimationFrame(() =>
      setShown(now + Math.ceil((text.length - now) * PART))
    );
    return () => cancelAnimationFrame(frame);
  }, [now, shown, text]);
  return text.slice(0, now);
}
