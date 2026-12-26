import type { Media } from "./media";
import type { Capture } from "./types";

const KEEP_MS = 7 * 24 * 3600_000;

/** One photo, audio or text that the AI reads while the person does something else. */
export interface Job {
  id: string;
  kind: Media["kind"] | "text";
  state: "reading" | "ready" | "failed";
  began: number;
  /** What was found, when it is ready */
  found?: Capture;
  /** Positions that were saved or left out */
  done: number[];
  problem?: string;
}

export const leftOf = ({ found, done }: Job): number =>
  (found?.drafts.length ?? 0) - done.length;

/** From the text that was kept. What doesn't make sense, or is old, isn't there. */
export function readJobs(text: string | null, now: number): Job[] {
  try {
    const all: unknown = JSON.parse(text || "[]");
    if (!Array.isArray(all)) return [];
    return (all as Job[]).filter(
      (job) =>
        now - job.began < KEEP_MS &&
        (job.state !== "ready" || (!!job.found && leftOf(job) > 0))
    );
  } catch {
    return [];
  }
}
