const KEY = "gestao.session";
const ENDED = "gestao.ended";
/** Only in this tab, and empty after it ended */
const VISIT = "gestao.visit";

/** Browsers can refuse storage. The session then lasts until the page closes. */
const attempt = <T>(action: () => T): T | null => {
  try {
    return action();
  } catch {
    return null;
  }
};

const visit = () => attempt(() => sessionStorage.getItem(VISIT));

/**
 * A tab where support opened the app as a user never touches the login of who uses this
 * browser, and doesn't fall into it when the visit ends.
 */
export const tokenStorage = {
  isVisit: () => visit() !== null,
  read: async () => {
    const visiting = visit();
    if (visiting !== null) return visiting || null;
    return attempt(() => localStorage.getItem(KEY));
  },
  save: async (token: string) =>
    void attempt(() => {
      localStorage.setItem(KEY, token);
      localStorage.removeItem(ENDED);
      sessionStorage.removeItem(VISIT);
    }),
  saveVisit: async (token: string) =>
    void attempt(() => sessionStorage.setItem(VISIT, token)),
  /** With why it ended, to say it even after the page loads again */
  clear: async (why?: string) =>
    void attempt(() => {
      if (visit() !== null) return sessionStorage.setItem(VISIT, "");
      localStorage.removeItem(KEY);
      if (why) localStorage.setItem(ENDED, why);
    }),
  /** Why the last one ended. It is only told once. */
  takeEnding: async () =>
    attempt(() => {
      if (visit() !== null) return null;
      const why = localStorage.getItem(ENDED);
      localStorage.removeItem(ENDED);
      return why;
    }),
};
