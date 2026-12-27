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
let reached: Reached | Stopped | null = null;
const listeners = new Set<() => void>();
const change = (next: Reached | Stopped | null) => {
  reached = next;
  listeners.forEach((listener) => listener());
};

export const planLimit = {
  show: (next: Reached | Stopped) => change(next),
  close: () => change(null),
};

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const read = () => reached;
export const usePlanLimit = () => useSyncExternalStore(subscribe, read, read);
