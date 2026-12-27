/**
 * What an assistant prepared and the person wants to correct in its own page, such as a
 * type of service. It is only in the memory: the card stays until this is saved.
 */
interface Proposed {
  value: unknown;
  onSaved: (saved: unknown) => void;
}
const waiting = new Map<string, Proposed>();

export const propose = (
  page: string,
  value: unknown,
  /** With what was saved, which can be something else */
  onSaved: Proposed["onSaved"]
) => waiting.set(page, { value, onSaved });

export const proposedFor = <T>(page: string): T | undefined =>
  waiting.get(page)?.value as T | undefined;

/** True when it was one of these, and the page goes back to where it came from */
export function savedProposed(page: string, saved: unknown): boolean {
  const one = waiting.get(page);
  waiting.delete(page);
  one?.onSaved(saved);
  return !!one;
}

export const forgetProposed = (page: string) => waiting.delete(page);
