import { usePathname } from "expo-router";
import { useState } from "react";
import { useCompany } from "./company";
import { isComingBack } from "./way-back";

/** Where a list was, for who opens something in it and comes back. */
export interface Place {
  y: number;
  /** Of each part of it, so that it has its size before being drawn */
  heights: number[];
}

const kept = new Map<string, { chosen: unknown; place: Place }>();

/** What is chosen in the page of a list. It begins again, except when coming back. */
export function useKeptList<T extends object>(
  start: T
): [chosen: T, choose: (some: Partial<T>) => void, place: Place] {
  const path = usePathname();
  const name = `${useCompany().id} ${path}`;
  const [first] = useState(() => {
    const before = isComingBack(path) ? kept.get(name) : undefined;
    const now = {
      chosen: (before?.chosen ?? start) as T,
      place: before?.place ?? { y: 0, heights: [] },
    };
    kept.set(name, now);
    return now;
  });
  const [chosen, setChosen] = useState(first.chosen);
  const choose = (some: Partial<T>) =>
    setChosen((now) => {
      const next = { ...now, ...some };
      kept.set(name, { chosen: next, place: first.place });
      return next;
    });
  return [chosen, choose, first.place];
}
