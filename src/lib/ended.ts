import type { Change, Draft } from "./types";

export type How = "saved" | "left";

/** How a card ended, to be seen again in the conversation */
export interface Ended {
  how: How;
  /** As it was saved or left out, and not as it was first read */
  draft?: Draft;
}

const isSame = (one: unknown, other: unknown) =>
  JSON.stringify(one) === JSON.stringify(other);

/** An answer or a result, with nothing to save or to leave out */
export const isAnswer = ({ kind }: Pick<Draft, "kind">) =>
  kind === "reply" || kind === "found";

/** What a service or an expense was when it was saved. What the AI said that would change
 * isn't said anymore if the person changed it again. */
export function asSaved(
  draft: Draft,
  sent: Draft["fields"],
  now: Draft["fields"]
): Pick<Draft, "fields" | "changes"> {
  const isAsRead = (Object.keys(now) as (keyof typeof now)[]).every(
    (key) => key === "capture" || isSame(sent[key], now[key])
  );
  const { capture: _, ...fields } = { ...draft.fields, ...now };
  return { fields, changes: isAsRead ? (draft.changes ?? []) : [] };
}

/** Where each change of the short cards is written */
const WRITTEN_IN = { vocabulary: "text" } as const;

/** The changes that a card says, with what the person corrected in it */
export function withCorrections(
  { kind, changes = [], fields: read }: Draft,
  fields: Draft["fields"]
): Change[] {
  // The parts of a type of service aren't told apart here
  if (!isSame(read.form, fields.form)) return [];
  return changes.map((change) => {
    const key = (
      kind === "category" && change.field === "name"
        ? "label"
        : (WRITTEN_IN[change.field as "vocabulary"] ?? change.field)
    ) as "label";
    // One that is too long only says that it changed
    return change.after === null || isSame(read[key], fields[key])
      ? change
      : { ...change, after: fields[key] ?? null };
  });
}
