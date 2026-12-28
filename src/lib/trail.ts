/**
 * What happened in the app a moment ago, to find a problem that someone tells the support
 * about. It is only in the memory of this page: it goes with a ticket, or nowhere. What was
 * written, the answers, and anything that opens something are never in it.
 */
export interface Asked {
  at: string;
  method: string;
  path: string;
  status: number;
  ms: number;
}

const MOST = { requests: 30, errors: 20 };
const LONGEST = 400;
let requests: Asked[] = [];
let errors: string[] = [];
let pages: string[] = [];

const ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isPlain = (part: string) =>
  /^[a-z-]{0,24}$/.test(part) || /^\d{1,12}$/.test(part) || ID.test(part);

/** Without what comes after the "?", and without codes such as the one of an invitation */
export const safePath = (path: string): string =>
  path
    .split(/[?#]/)[0]
    .split("/")
    .map((part) => (isPlain(part) ? part : "…"))
    .join("/")
    .slice(0, 200);

/** The same for the addresses inside of a text, and without emails or long codes */
export const safeText = (text: string): string =>
  text
    .replace(/https?:\/\/[^\s"')]+/g, (address) => {
      const [, host, path = ""] =
        /^(https?:\/\/[^/?#]+)([^?#]*)/.exec(address) ?? [];
      const place = path.replace(/^.*\/(?=[^/]*\.js)/, "/");
      return `${host ?? ""}${place.includes(".js") ? place : safePath(place)}`;
    })
    .replace(/[^\s@"'<>]+@[^\s@"'<>]+\.[^\s@"'<>]+/g, "…")
    .replace(/\beyJ[\w.-]+/g, "…")
    .slice(0, LONGEST);

export const trail = {
  asked: (method: string, path: string, status: number, began: number) => {
    const at = new Date(began).toISOString();
    const one = { at, method, path: safePath(path), status };
    requests = [
      ...requests.slice(1 - MOST.requests),
      { ...one, ms: Math.min(Date.now() - began, 3_600_000) },
    ];
  },
  failed: (error: unknown) => {
    const text =
      error instanceof Error
        ? `${error.name}: ${error.message} ${error.stack?.split("\n").slice(1, 4).join(" ") ?? ""}`
        : String(error);
    const at = new Date().toISOString();
    errors = [...errors.slice(1 - MOST.errors), safeText(`${at} ${text}`)];
  },
  /** Where they were before going to ask for help */
  visited: (path: string) => {
    if (/^\/(support|more)(\/|$)/.test(path) || pages.at(-1) === path) return;
    pages = [...pages.slice(-2), safePath(path)];
  },
  read: () => ({ requests, errors, page: pages.join(" > ").slice(-200) }),
  /** What one person did isn't sent by the next one */
  clear: () => {
    requests = [];
    errors = [];
    pages = [];
  },
};

let isListening = false;
/** Only browsers say it */
export function listenToErrors() {
  if (isListening || typeof window === "undefined" || !window.addEventListener)
    return;
  isListening = true;
  window.addEventListener("error", ({ error, message }) =>
    trail.failed(error ?? message)
  );
  window.addEventListener("unhandledrejection", ({ reason }) =>
    trail.failed(reason)
  );
  const say = console.error;
  console.error = (...said: unknown[]) => {
    // Objects can have anything inside
    trail.failed(
      said
        .filter((one) => typeof one === "string" || one instanceof Error)
        .join(" ")
    );
    say(...said);
  };
}
