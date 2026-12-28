const plain = (name: string) =>
  name.normalize("NFKC").toLowerCase().trim().replace(/\s+/g, " ");

/** Written again to confirm. Capitals and spaces don't matter, as in the API. */
export const isSameName = (one: string, other: string): boolean =>
  plain(one) === plain(other);
