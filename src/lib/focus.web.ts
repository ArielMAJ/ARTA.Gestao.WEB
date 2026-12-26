import { useCallback, useLayoutEffect, useRef } from "react";

/** Until the library has tried */
const TRY_MS = 100;

/**
 * What closes gives the focus back to what opened it. Someone can already be writing in
 * what opened after it, such as an expense that came from a menu, and would lose the
 * keyboard. Then it stays where it is. The answer is the `ref` of what closes.
 */
export function useOwnFocus(isPresent: boolean) {
  const own = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    if (!isPresent) return;
    const opener = document.activeElement as HTMLElement | null;
    return () => {
      const now = document.activeElement;
      const isElsewhere =
        now && now !== document.body && !own.current?.contains(now);
      if (!opener || opener === now || !isElsewhere) return;
      // Nothing gives it the focus while it is like this
      opener.inert = true;
      setTimeout(() => (opener.inert = false), TRY_MS);
    };
  }, [isPresent]);
  return useCallback((node: unknown) => {
    // Still known while it is taken out
    // With what is around it, which also takes the focus
    if (node) own.current = (node as HTMLElement).closest("[role=dialog]");
  }, []);
}
