import { useQueryClient } from "@tanstack/react-query";
import {
  ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { accountOf } from "./account-of";
import { ApiError, type Request, call, sayError, send } from "./api";
import { emailWait } from "./email-wait";
import { planLimit } from "./plan-limit";
import { toast } from "./toasts";
import { trail } from "./trail";
import { tokenStorage } from "./token-storage";

type Ending = "expired" | "elsewhere";
const isEnding = (why: string | null): why is Ending =>
  why === "expired" || why === "elsewhere";

interface Login {
  access_token: string;
  /** Only of a new account */
  is_email_sent: boolean | null;
}

interface Session {
  /** undefined while the saved session is being read */
  token: string | null | undefined;
  /** Which account it is, only to keep apart what stays in this browser */
  account: string | null;
  /** Why the last login ended, when the person didn't ask for it */
  ended: Ending | null;
  /** Who was here before nobody was. Null when nobody was */
  left: string | null;
  /** If the link to confirm the email went out. Null when it isn't known */
  emailSent: boolean | null;
  setEmailSent: (sent: boolean) => void;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  /** With a login that came from somewhere else, and may be of a new account */
  enter: (token: string, emailSent?: boolean | null) => Promise<void>;
  /** As a user, in this tab only. It is support, and not the user */
  enterVisit: (token: string) => Promise<void>;
  logout: () => Promise<void>;
  /** Calls the API as the logged in user */
  request: <T>(path: string, request?: Request) => Promise<T>;
  /** The same, for what isn't JSON */
  download: (path: string, request?: Request) => Promise<Response>;
}

const SessionContext = createContext<Session | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null | undefined>(undefined);
  const [ended, setEnded] = useState<Ending | null>(null);
  const [left, setLeft] = useState<string | null>(null);
  const [emailSent, setEmailSent] = useState<boolean | null>(null);
  const queryClient = useQueryClient();
  /** The one in use now, for requests that started before it changed */
  const current = useRef<string | null>(null);

  const change = useCallback(
    (next: string | null) => {
      const before = accountOf(current.current);
      if (accountOf(next) !== before) {
        // Before someone enters there is nothing of anyone, and what is being asked for
        // would never arrive
        if (before) {
          queryClient.clear();
          trail.clear();
        }
        setEmailSent(null);
      }
      setLeft(before);
      current.current = next;
      setToken(next);
    },
    [queryClient]
  );

  useEffect(() => {
    const open = async () => {
      const saved = await tokenStorage.read().catch(() => null);
      const why = await tokenStorage.takeEnding().catch(() => null);
      if (!saved && isEnding(why)) setEnded(why);
      change(saved);
    };
    void open();
  }, [change]);

  const logout = useCallback(async () => {
    const leaving = current.current;
    setEnded(null);
    change(null);
    // Leaving doesn't wait for the server, or fail without it
    if (leaving) {
      call("/auth/logout", { method: "POST" }, leaving).catch(() => null);
    }
    await tokenStorage.clear();
  }, [change]);

  const enter = useCallback(
    async (next: string, sent: boolean | null = null) => {
      await tokenStorage.save(next);
      setEnded(null);
      change(next);
      if (sent === null) return;
      setEmailSent(sent);
      if (sent) emailWait.start("confirm", accountOf(next));
      if (!sent) toast.show(sayError("EMAIL_NOT_SENT"));
    },
    [change]
  );
  const enterVisit = useCallback(
    async (next: string) => {
      await tokenStorage.saveVisit(next);
      // It can be the same account that is open in this browser, with other rights
      queryClient.clear();
      setEnded(null);
      change(next);
    },
    [change, queryClient]
  );
  const ask = useCallback(
    async (path: string, body: Record<string, string>) => {
      const answer = await call<Login>(path, { body });
      await enter(answer.access_token, answer.is_email_sent);
    },
    [enter]
  );
  const login = useCallback(
    (email: string, password: string) =>
      ask("/auth/login", { email: email.trim(), password }),
    [ask]
  );
  const register = useCallback(
    (name: string, email: string, password: string) =>
      ask("/auth/register", {
        name: name.trim(),
        email: email.trim(),
        password,
      }),
    [ask]
  );

  const download = useCallback(
    async (path: string, request?: Request) => {
      try {
        return await send(path, request, token);
      } catch (error) {
        // Wherever it was, the same page says what the plan allows and what to do
        if (error instanceof ApiError && error.reached) {
          planLimit.show(error.reached);
        }
        if (!(error instanceof ApiError) || error.status !== 401) throw error;
        const saved = await tokenStorage.read().catch(() => null);
        if (saved && saved !== token) {
          // Someone logged in again in another tab of this browser
          change(saved);
          if (accountOf(saved) === accountOf(token)) {
            return send(path, request, saved);
          }
        } else if (token && current.current === token) {
          const why = error.code === "REPLACED" ? "elsewhere" : "expired";
          setEnded(why);
          change(null);
          await tokenStorage.clear(why);
        }
        throw error;
      }
    },
    [token, change]
  );
  const request = useCallback(
    async <T,>(path: string, options?: Request) => {
      const response = await download(path, options);
      return (response.status === 204 ? undefined : await response.json()) as T;
    },
    [download]
  );

  const session = useMemo(
    () => ({
      token,
      account: accountOf(token),
      ended,
      left,
      emailSent,
      setEmailSent,
      login,
      register,
      enter,
      enterVisit,
      logout,
      request,
      download,
    }),
    [
      token,
      ended,
      left,
      emailSent,
      login,
      register,
      enter,
      enterVisit,
      logout,
      request,
      download,
    ]
  );
  return (
    <SessionContext.Provider value={session}>
      {children}
    </SessionContext.Provider>
  );
}

export function useSession(): Session {
  const session = useContext(SessionContext);
  if (!session) throw new Error("useSession needs a SessionProvider");
  return session;
}
