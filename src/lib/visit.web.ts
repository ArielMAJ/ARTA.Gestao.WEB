let taken: string | null = null;

/**
 * The code that the backoffice gives to open the app as one of its users. It leaves the
 * address at once, and is remembered because React can make the page twice, until it is
 * used.
 */
export function takeVisitCode(): string | null {
  const { hash, pathname } = window.location;
  const code = new URLSearchParams(hash.slice(1)).get("code");
  if (code) {
    taken = code;
    window.history.replaceState(window.history.state, "", pathname);
  }
  return taken;
}

/** So that the same page can say, later, that the visit is over */
export const forgetVisitCode = () => {
  taken = null;
};
