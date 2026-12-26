/**
 * Who is writing a service and misses a payer or a type goes to its page, and comes back
 * with it already chosen.
 */
const picked: { partner?: string; form?: string } = {};

export const pick = (kind: keyof typeof picked, id: string) => {
  picked[kind] = id;
};

/** Only once */
export function takePicked(kind: keyof typeof picked): string | undefined {
  const id = picked[kind];
  delete picked[kind];
  return id;
}
