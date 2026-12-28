import { useQueryClient } from "@tanstack/react-query";
import { router, usePathname } from "expo-router";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { useAiLimit } from "./ai-limit";
import { ApiError, sayError } from "./api";
import { type ChatEvent, eventReader, without } from "./chat-events";
import { useCompany } from "./company";
import { today } from "./dates";
import { type Media, fitTogether } from "./media";
import { type Stopped, stoppedBy } from "./plan-limit";
import { useSession } from "./session";
import { toast } from "./toasts";
import type { How } from "./ended";
import type { Chat, ChatMessage, Draft } from "./types";

/** A question that was just sent, and what is written of its answer until now */
export interface Live {
  said: string;
  media: Media[];
  text: string;
  tools: string[];
  /** Why there is no answer */
  problem?: string;
  /** When it was a limit of the plan: the way to go on opens again with it */
  stopped?: Stopped;
  from?: From;
}

/** Where someone was when they asked */
export interface From {
  about: string;
  name: string;
  /** What is written in the form */
  draft?: Pick<Draft, "kind" | "fields">;
}

interface Chats {
  live: Record<string, Live>;
  say: (chat: string, said: string, media: Media[], from?: From) => void;
  /** Takes away one that failed, to be written again */
  drop: (chat: string) => void;
  /** The one that is on the screen, whose answer needs no notice */
  look: (chat: string | null) => void;
  /** The same, over another page */
  watch: (chat: string | null) => void;
  /** The last one that was open in this visit */
  last: () => string | null;
  /** Keeps how a card ended, and what was in it */
  settle: (capture: string, position: number, how: How, draft: Draft) => void;
}

const Context = createContext<Chats | null>(null);

export function useLiveChats(): Chats {
  const chats = useContext(Context);
  if (!chats) throw new Error("useLiveChats needs a ChatsProvider");
  return chats;
}

/** The server gives up before this */
const LONGEST_MS = 4 * 60_000;
const ASK_AGAIN_MS = 2000;

/** Of one person in one company. The answers go on when the page changes, and the server
 * finishes them when the app is closed. */
export function ChatsProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { id: company } = useCompany();
  const { download, request } = useSession();
  const queries = useQueryClient();
  const limitOf = useAiLimit();
  const [live, setLive] = useState<Record<string, Live>>({});
  const isHere = useRef(true);
  const open = useRef<string | null>(null);
  const looking = useRef<string | null>(null);
  const watched = useRef<string | null>(null);
  const isInPage = useRef(false);
  isInPage.current = usePathname() === "/assistant";

  useEffect(() => {
    isHere.current = true;
    return () => void (isHere.current = false);
  }, []);

  const update = useCallback(
    (chat: string, change: (now: Live) => Live | null) =>
      setLive((all) => {
        if (!all[chat]) return all;
        const { [chat]: now, ...others } = all;
        const next = change(now);
        return next ? { ...others, [chat]: next } : others;
      }),
    []
  );
  const tell = useCallback(
    (chat: string, text: string, tone: "info" | "danger") => {
      if (isInPage.current && looking.current === chat) return;
      if (watched.current === chat) return;
      toast.show(text, tone, {
        label: t("assistant.see"),
        onPress: () =>
          router.navigate({ pathname: "/assistant", params: { chat } }),
      });
    },
    [t]
  );
  const refresh = useCallback(
    () =>
      ["chats", "credits", "credits/usage", "credits/history"].forEach(
        (name) =>
          void queries.invalidateQueries({
            queryKey: ["company", company, name],
          })
      ),
    [queries, company]
  );
  const fail = useCallback(
    (chat: string, problem: string, stopped?: Stopped) => {
      update(chat, (now) => ({ ...now, text: "", problem, stopped }));
      // It already opened over the page
      if (!stopped) tell(chat, problem, "danger");
      refresh();
    },
    [update, tell, refresh]
  );

  /** For when the connection was lost in the middle */
  const wait = useCallback(
    async (chat: string, began: number) => {
      const key = ["company", company, `chats/${chat}`, {}];
      while (isHere.current) {
        try {
          const now = await request<Chat>(
            `/companies/${company}/chats/${chat}`
          );
          queries.setQueryData(key, now);
          const { state, text, used, problem } = now.messages.at(-1)!;
          if (state === "failed") {
            return fail(chat, sayError(problem ?? "UNEXPECTED"));
          }
          if (state === "done") {
            update(chat, () => null);
            tell(chat, t("assistant.arrived"), "info");
            return refresh();
          }
          update(chat, (live) => ({ ...live, text, tools: used }));
        } catch (error) {
          const { status, message } = error as ApiError;
          if (status === 401) return;
          // It never arrived there
          if (status === 404) return fail(chat, sayError("OFFLINE"));
          if (Date.now() - began > LONGEST_MS) return fail(chat, message);
        }
        await new Promise((next) => setTimeout(next, ASK_AGAIN_MS));
      }
    },
    [company, request, queries, update, tell, fail, refresh, t]
  );

  const send = useCallback(
    async (chat: string, said: string, media: Media[], from?: From) => {
      const key = ["company", company, `chats/${chat}`, {}];
      const began = Date.now();
      let isOver = false;
      const hear = (event: ChatEvent) => {
        if (event.type === "text") {
          update(chat, (now) => ({ ...now, text: now.text + event.text }));
        } else if (event.type === "clear") {
          update(chat, (now) => ({ ...now, text: "" }));
        } else if (event.type === "tool") {
          update(chat, (now) => ({
            ...now,
            tools: [...new Set([...now.tools, event.name])],
          }));
        } else if (event.type === "failed") {
          isOver = true;
          const stopped = stoppedBy(event);
          const limit = limitOf(stopped);
          fail(
            chat,
            limit ?? sayError(event.code, event.seconds),
            limit ? stopped : undefined
          );
        } else if (event.type === "done") {
          isOver = true;
          const question: ChatMessage = {
            ...event.message,
            id: `${event.message.id}.question`,
            role: "user",
            text: event.said ?? said,
            files: media.length,
            used: [],
            capture_id: null,
            drafts: [],
          };
          queries.setQueryData<Chat>(key, (now) => ({
            ...(now ?? {
              id: chat,
              title: said.slice(0, 60),
              about: from?.about,
              about_name: from?.name,
              updated_at: event.message.created_at,
            }),
            is_writing: false,
            messages: [
              ...without(event.replaced, answered(now?.messages)),
              question,
              event.message,
            ],
          }));
          update(chat, () => null);
          tell(chat, t("assistant.arrived"), "info");
        } else {
          queries.setQueryData<Chat>(
            key,
            (now) => now && { ...now, title: event.title }
          );
        }
      };
      try {
        const body = new FormData();
        body.append("text", said);
        body.append("today", today());
        if (from) {
          body.append("about", from.about);
          body.append("about_name", from.name.slice(0, 120));
        }
        if (from?.draft) {
          const draft = { ...from.draft, by_hand: true };
          body.append("draft", JSON.stringify(draft));
        }
        for (const { part } of await fitTogether(media)) {
          body.append("files", part as Blob, "file");
        }
        // What is on its way would bring the old one back
        await queries.cancelQueries({ queryKey: key });
        const response = await download(
          `/companies/${company}/chats/${chat}/messages`,
          { body }
        );
        const read = eventReader();
        const reader = response.body?.getReader();
        // Phones without a browser get all of it at the end
        if (!reader) read(await response.text()).forEach(hear);
        const decoder = new TextDecoder();
        while (reader) {
          const { done, value } = await reader.read();
          if (done) break;
          read(decoder.decode(value, { stream: true })).forEach(hear);
        }
      } catch (error) {
        if (error instanceof ApiError && error.code !== "OFFLINE") {
          const limit = limitOf(error.stopped);
          return fail(
            chat,
            limit ?? error.message,
            limit ? error.stopped : undefined
          );
        }
      }
      if (!isOver) return wait(chat, began);
      refresh();
    },
    [company, download, queries, update, fail, tell, wait, refresh, limitOf, t]
  );

  const value = useMemo<Chats>(
    () => ({
      live,
      say: (chat, said, media, from) => {
        setLive((all) => ({
          ...all,
          [chat]: { said, media, text: "", tools: [], from },
        }));
        void send(chat, said, media, from);
      },
      drop: (chat) => update(chat, () => null),
      look: (chat) => {
        looking.current = chat;
        open.current = chat;
      },
      watch: (chat) => void (watched.current = chat),
      last: () => open.current,
      settle: (capture, position, how, draft) => {
        const { kind, fields, changes, name, partner_name, saved_id } = draft;
        const put = (body: object) =>
          request(`/companies/${company}/drafts/${capture}/settled`, {
            method: "PUT",
            body: { position, how, ...body },
          });
        void put({
          draft: { kind, fields, changes, name, partner_name, saved_id },
        })
          // At least that it isn't offered again
          .catch(() => put({}))
          .catch(() => null);
      },
    }),
    [live, send, update, request, company]
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Without the last question, when it had no answer: the new one takes its place */
export function answered(messages: ChatMessage[] = []): ChatMessage[] {
  const last = messages.at(-1);
  return !last || last.state === "done" ? messages : messages.slice(0, -2);
}
