import { useSyncExternalStore } from "react";
import type { LimitName } from "./plans";

export interface Reached {
  limit: LimitName;
  allowed: number;
}

/** What someone just tried to add, over what the plan allows. It opens over any page */
let reached: Reached | null = null;
const listeners = new Set<() => void>();
const change = (next: Reached | null) => {
  reached = next;
  listeners.forEach((listener) => listener());
};

export const planLimit = {
  show: (next: Reached) => change(next),
  close: () => change(null),
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const read = () => reached;
export const usePlanLimit = () => useSyncExternalStore(subscribe, read, read);
