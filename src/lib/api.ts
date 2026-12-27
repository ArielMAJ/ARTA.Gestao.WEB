import i18n from "@/i18n";
import en from "@/i18n/locales/en/errors.json";
import { trail } from "./trail";
import { type Reached, type Stopped, stoppedBy } from "./plan-limit";

export const API_URL = (
  process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:5001"
).replace(/\/$/, "");

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    /** The code of the problem of each field */
    readonly fields: Record<string, string> = {},
    /** How long to wait, when it was too much */
    readonly seconds = 0,
    /** What the plan of the company doesn't allow more of */
    readonly reached?: Reached,
    /** Which limit of the AI ended */
    readonly stopped?: Stopped
  ) {
    super(sayError(code, seconds));
  }
}

/** The server says a code, and the text is here, in the language of the person. */
export function sayError(code: string, seconds = 0): string {
  const known = (code in en ? code : "UNEXPECTED") as "UNEXPECTED";
  return i18n.t(`errors:${known}`, {
    count: seconds > 90 ? Math.ceil(seconds / 60) : seconds,
    unit: i18n.t(seconds > 90 ? "common.minutes" : "common.seconds"),
  });
}

type Query = Record<string, string | number | boolean | null | undefined>;

export interface Request {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  query?: Query;
  /** Sent as JSON, or as it is when it has files */
  body?: unknown;
}

const isForm = (body: unknown): body is FormData => body instanceof FormData;

export function urlOf(path: string, query: Query = {}): string {
  const search = new URLSearchParams();
  for (const [name, value] of Object.entries(query)) {
    if (value !== undefined && value !== null && value !== "") {
      search.set(name, String(value));
    }
  }
  const text = search.toString();
  return `${API_URL}${path}${text ? `?${text}` : ""}`;
}

export async function send(
  path: string,
  { method, query, body }: Request = {},
  token?: string | null
): Promise<Response> {
  const began = Date.now();
  const verb = method ?? (body === undefined ? "GET" : "POST");
  let response: Response;
  try {
    response = await fetch(urlOf(path, query), {
      method: verb,
      headers: {
        // The one that is on, chosen or found out, for the emails
        "Accept-Language": i18n.language,
        ...(body !== undefined && !isForm(body)
          ? { "Content-Type": "application/json" }
          : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body:
        body === undefined || isForm(body)
          ? (body as FormData | undefined)
          : JSON.stringify(body),
    });
  } catch {
    trail.asked(verb, path, 0, began);
    throw new ApiError("OFFLINE", 0);
  }
  trail.asked(verb, path, response.status, began);
  if (response.ok) return response;
  const error = (await response.json().catch(() => null))?.error;
  throw new ApiError(
    error?.code ?? "UNEXPECTED",
    response.status,
    error?.fields,
    error?.seconds,
    error?.code === "PLAN_LIMIT" && error.limit
      ? { limit: error.limit, allowed: error.allowed }
      : undefined,
    stoppedBy(error)
  );
}

export async function call<T>(
  path: string,
  request?: Request,
  token?: string | null
): Promise<T> {
  const response = await send(path, request, token);
  return (response.status === 204 ? undefined : await response.json()) as T;
}
