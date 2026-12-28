import { useSyncExternalStore } from "react";
import type { LimitName } from "./plans";

export interface Reached {
  limit: LimitName;
  allowed: number;
}

/** The AI, until when. Without a date, waiting isn't enough */
export interface Stopped {
  stopped: "session" | "week";
  resets_at: string | null;
}

/** The company isn't free, and is only to look until it has a plan again */
export interface Ended {
  ended: true;
}

/** The same in every answer of the server that has it */
export const stoppedBy = (error?: {
  code?: string;
  limit?: string | null;
  resets_at?: string | null;
}): Stopped | undefined =>
  error?.code === "NO_CREDITS"
    ? {
        stopped: error.limit === "session" ? "session" : "week",
        resets_at: error.resets_at ?? null,
      }
    : undefined;

/** What someone just tried to do, over what the plan allows. It opens over any page */
type Shown = Reached | Stopped | Ended;
let reached: Shown | null = null;
const listeners = new Set<() => void>();
const change = (next: Shown | null) => {
  reached = next;
  listeners.forEach((listener) => listener());
};

export const planLimit = {
  show: (next: Shown) => change(next),
  close: () => change(null),
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const read = () => reached;
export const usePlanLimit = () => useSyncExternalStore(subscribe, read, read);
