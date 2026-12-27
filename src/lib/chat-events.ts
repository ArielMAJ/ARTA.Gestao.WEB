import type { ChatMessage, ChatSummary } from "./types";

/** A draft, by the answer that prepared it */
export interface Waited {
  capture_id: string;
  position: number;
}

/** What the server says while the assistant answers */
export type ChatEvent =
  | { type: "text"; text: string }
  | { type: "clear" }
  | { type: "tool"; name: string }
  /** `said` is the question, with what was said in an audio. Another draft took the place
   * of the ones in `replaced` */
  | { type: "done"; message: ChatMessage; said?: string; replaced?: Waited[] }
  | { type: "title"; title: string }
  | {
      type: "failed";
      code: string;
      seconds?: number;
      /** Of the AI, when it was one of them */
      limit?: string | null;
      resets_at?: string | null;
    };

/** Puts together what comes in pieces, which can be cut anywhere. */
export function eventReader() {
  let rest = "";
  return (piece: string): ChatEvent[] => {
    const parts = (rest + piece).split("\n\n");
    rest = parts.pop() ?? "";
    return parts
      .filter((part) => part.startsWith("data: "))
      .map((part) => JSON.parse(part.slice(6)) as ChatEvent);
  };
}

export type Age = "today" | "yesterday" | "week" | "older";

const DAY = 24 * 3600_000;

/** In the order that they came, which is from the newest. */
export function byAge(
  chats: ChatSummary[],
  now = new Date()
): { age: Age; chats: ChatSummary[] }[] {
  const midnight = new Date(now).setHours(0, 0, 0, 0);
  const ageOf = ({ updated_at }: ChatSummary): Age => {
    const moment = new Date(updated_at).getTime();
    if (moment >= midnight) return "today";
    if (moment >= midnight - DAY) return "yesterday";
    return moment >= midnight - 7 * DAY ? "week" : "older";
  };
  return (["today", "yesterday", "week", "older"] as const)
    .map((age) => ({ age, chats: chats.filter((one) => ageOf(one) === age) }))
    .filter(({ chats }) => chats.length > 0);
}

/** The drafts that were corrected don't wait anymore */
export function without(
  replaced: Waited[] = [],
  messages: ChatMessage[]
): ChatMessage[] {
  return messages.map((one) => {
    const gone = replaced.filter(
      ({ capture_id }) => capture_id === one.capture_id
    );
    if (!gone.length) return one;
    const settled = { ...one.settled };
    for (const { position } of gone) settled[position] = "left";
    return { ...one, settled };
  });
}
