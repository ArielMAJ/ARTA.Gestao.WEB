import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Constants from "expo-constants";
import { Dimensions, Platform } from "react-native";
import i18n from "@/i18n";
import { useCompany } from "./company";
import { useFeature } from "./me";
import { type Media, fitTogether } from "./media";
import { newId } from "./new-id";
import { useSession } from "./session";
import { trail } from "./trail";
import type { Support, Ticket, WholeTicket } from "./types";

/** It is asked in every page, for the notice, so not often. Its own pages ask again */
const FRESH_MS = 5 * 60_000;
/** While someone looks at one, for the answers to arrive */
const LOOKING_MS = 30_000;

export const isOver = ({ status }: Pick<Ticket, "status">) =>
  status === "solved";
/** Solved, and the person didn't say yet if it is */
export const isToConfirm = (ticket: Ticket) =>
  isOver(ticket) && !ticket.is_closed;

/** Support isn't of the platform, which visits the companies of others */
export function useHasSupport(): boolean {
  const { role } = useCompany();
  return useFeature("support") && role !== "platform";
}

/** The tickets of this person. Not under "company", so that saving something else doesn't
 * ask for them again. */
export function useSupport(isPage = false) {
  const { id } = useCompany();
  const { request } = useSession();
  const enabled = useHasSupport();
  return useQuery({
    queryKey: ["support", id, "all"],
    enabled,
    staleTime: isPage ? 0 : FRESH_MS,
    refetchInterval: isPage ? LOOKING_MS * 2 : false,
    queryFn: () => request<Support>(`/companies/${id}/support`),
  });
}

export function useTicket(ticket: string) {
  const { id } = useCompany();
  const { request } = useSession();
  const queries = useQueryClient();
  return useQuery({
    queryKey: ["support", id, ticket],
    staleTime: 0,
    refetchInterval: LOOKING_MS,
    queryFn: async () => {
      const whole = await request<WholeTicket>(
        `/companies/${id}/support/tickets/${ticket}`
      );
      // Reading it is what makes its news old
      queries.setQueryData<Support>(["support", id, "all"], (all) =>
        withTicket(all, { ...whole, has_news: false })
      );
      return whole;
    },
  });
}

/** The newest first, as the server says */
export const withTicket = (
  all: Support | undefined,
  { messages: _, ...ticket }: WholeTicket
): Support | undefined =>
  all && {
    ...all,
    tickets: all.tickets.some(({ id }) => id === ticket.id)
      ? all.tickets.map((one) => (one.id === ticket.id ? ticket : one))
      : [ticket, ...all.tickets],
  };

/** What helps to find the problem. The form says that it is sent. */
export function deviceNow() {
  const { width, height, scale } = Dimensions.get("window");
  const isWeb = Platform.OS === "web";
  const browser = isWeb
    ? (navigator as Navigator & {
        standalone?: boolean;
        connection?: { effectiveType?: string };
      })
    : undefined;
  const has = (query: string) => isWeb && matchMedia(query).matches;
  return {
    ...trail.read(),
    version: Constants.expoConfig?.version ?? "",
    screen: `${Math.round(width)}x${Math.round(height)} @${Math.round(scale * 100) / 100}`,
    language: i18n.language,
    time_zone: Intl.DateTimeFormat().resolvedOptions().timeZone ?? "",
    theme: isWeb ? (document.documentElement.dataset.theme ?? "") : "",
    network: browser
      ? browser.onLine
        ? (browser.connection?.effectiveType ?? "")
        : "offline"
      : "",
    is_installed: !!browser?.standalone || has("(display-mode: standalone)"),
    is_touch: !isWeb || has("(pointer: coarse)"),
  };
}

export interface NewTicket {
  /** Chosen before, so that trying again doesn't open two */
  id: string;
  text: string;
  media?: Media[];
  /** Of the one that the assistant prepared, whose files already wait there */
  title?: string;
  file_ids?: string[];
}

function useSend<Input>(
  toRequest: (input: Input) => Promise<[string, "PUT" | "POST", FormData?]>
) {
  const { id } = useCompany();
  const { request } = useSession();
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async (input: Input) => {
      const [path, method, body] = await toRequest(input);
      return request<WholeTicket | undefined>(
        `/companies/${id}/support/tickets/${path}`,
        { method, body }
      );
    },
    onSuccess: (whole) => {
      if (!whole) {
        void queries.invalidateQueries({ queryKey: ["support", id] });
        return;
      }
      queries.setQueryData(["support", id, whole.id], whole);
      queries.setQueryData<Support>(["support", id, "all"], (all) =>
        withTicket(all, whole)
      );
    },
  });
}

async function withFiles(body: FormData, media: Media[] = []) {
  for (const { part } of await fitTogether(media)) {
    body.append("files", part as Blob, "file");
  }
  return body;
}

export const useOpenTicket = () =>
  useSend<NewTicket>(async ({ id, text, media, title, file_ids = [] }) => {
    const body = new FormData();
    body.append("text", text);
    body.append("device", JSON.stringify(deviceNow()));
    if (title) body.append("title", title);
    file_ids.forEach((one) => body.append("file_ids", one));
    return [id, "PUT", await withFiles(body, media)];
  });

export interface Reply {
  ticket: string;
  id: string;
  text: string;
  media: Media[];
}
export const useReply = () =>
  useSend<Reply>(async ({ ticket, id, text, media }) => {
    const body = new FormData();
    body.append("text", text);
    return [`${ticket}/replies/${id}`, "PUT", await withFiles(body, media)];
  });
export const useReopen = () =>
  useSend<string>(async (ticket) => [`${ticket}/reopen`, "POST"]);

/** The person said that it works. The notice goes away at once, whatever happens there. */
export function useClose() {
  const { id } = useCompany();
  const { request } = useSession();
  const queries = useQueryClient();
  return (ticket: string) => {
    const seen = { is_closed: true, has_news: false };
    queries.setQueryData<Support>(
      ["support", id, "all"],
      (all) =>
        all && {
          ...all,
          tickets: all.tickets.map((one) =>
            one.id === ticket ? { ...one, ...seen } : one
          ),
        }
    );
    queries.setQueryData<WholeTicket>(
      ["support", id, ticket],
      (one) => one && { ...one, ...seen }
    );
    void request(`/companies/${id}/support/tickets/${ticket}/close`, {
      method: "POST",
    }).catch(() => null);
  };
}

/** What is being written in each place, until it is sent. Closing the sheet keeps it */
const written: Record<string, NewTicket & { media: Media[] }> = {};
export const begun = {
  of: (company: string) =>
    (written[company] ??= { id: newId(), text: "", media: [] }),
  keep: (company: string, now: NewTicket & { media: Media[] }) =>
    void (written[company] = now),
  forget: (company: string) => void delete written[company],
};
