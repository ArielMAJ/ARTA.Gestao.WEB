const taken: Record<string, string> = {};

/**
 * The secret of a link, which comes after the "#". It leaves the address, so it isn't in
 * the history of the browser or in a screenshot. It is remembered while the person logs
 * in and comes back.
 */
export function takeLinkToken(name: "token" | "request" = "token") {
  const secret = new URLSearchParams(window.location.hash.slice(1)).get(name);
  if (secret) {
    taken[name + window.location.pathname] = secret;
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + window.location.search
    );
  }
  return taken[name + window.location.pathname] ?? null;
}
