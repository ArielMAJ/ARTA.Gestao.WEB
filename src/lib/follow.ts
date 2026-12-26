import { useCallback, useEffect, useRef, useState } from "react";

const same = (one: unknown, other: unknown) =>
  JSON.stringify(one) === JSON.stringify(other);

/**
 * What is written in a form that stays open after saving. It follows what the server says,
 * but never over something that the person wrote since then: an answer can arrive while
 * they are already writing the next thing.
 *
 * `settle` is for when what was written was saved. Without saying what, someone else saved
 * something, such as the AI, and what comes from there takes the place of it.
 */
export function useFollow<T>(
  known: T
): [value: T, set: (next: T) => void, settle: (saved?: T) => void] {
  const [value, setValue] = useState(known);
  const now = useRef(value);
  now.current = value;
  /** What was in the form without anyone writing */
  const base = useRef(known);
  const text = JSON.stringify(known);
  useEffect(() => {
    const next = JSON.parse(text) as T;
    if (same(next, base.current)) return;
    if (same(now.current, base.current)) setValue(next);
    base.current = next;
  }, [text]);
  const settle = useCallback(
    (saved?: T) => {
      const next = saved ?? (JSON.parse(text) as T);
      base.current = next;
      if (saved === undefined) setValue(next);
    },
    [text]
  );
  return [value, setValue, settle];
}
