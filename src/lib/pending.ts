import { useSyncExternalStore } from "react";
import type { Media } from "./media";

/** What was said or photographed in any page, for the one that reads it. */
let waiting: Media[] | null = null;
const listeners = new Set<() => void>();
const change = (next: Media[] | null) => {
  waiting = next;
  listeners.forEach((listener) => listener());
};
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};
const now = () => waiting;

export const askToRead = (media: Media[]) => change(media);
export const readingBegan = () => change(null);
export const useWaitingToBeRead = () =>
  useSyncExternalStore(subscribe, now, now);
