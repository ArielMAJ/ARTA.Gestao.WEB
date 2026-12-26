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
import { Platform } from "react-native";
import { ApiError, sayError } from "./api";
import { useCompany } from "./company";
import { today } from "./dates";
import { type Job, leftOf, readJobs } from "./jobs";
import { type Media, fitTogether } from "./media";
import { useSession } from "./session";
import { settings } from "./settings-storage";
import { toast } from "./toasts";
import type { Capture, Draft } from "./types";

/** The page that is open, such as `services/{id}` or `team`, or what waits for a yes */
export interface Target {
  about?: string;
  /** What is being filled in by hand, for the AI to go on from there */
  begun?: Pick<Draft, "kind" | "fields">;
  replaces?: Job["replaces"];
}

interface Readings {
  jobs: Job[];
  /** `of` is what changes, when it isn't something new */
  start: (media: Media[], note: string, of?: Target) => string;
  /** Who is looking at this one doesn't need to be told that it is ready */
  watch: (id: string | null) => void;
  retry: (id: string) => void;
  /** It was sent in this visit, and can be sent again */
  canRetry: (id: string) => boolean;
  /** The photo, while it is known */
  photoOf: (id: string) => string | undefined;
  /** One that was prepared somewhere else, such as by an app connected by MCP */
  open: (id: string) => void;
  finish: (id: string, position: number) => void;
  forget: (id: string) => void;
  /** The ones with nothing left */
  tidy: () => void;
}

interface Sent {
  media: Media[];
  note: string;
  of?: Target;
}

const Context = createContext<Readings | null>(null);

export function useReadings(): Readings {
  const readings = useContext(Context);
  if (!readings) throw new Error("useReadings needs a ReadingsProvider");
  return readings;
}

/** The server gives up before this */
const LONGEST_MS = 4 * 60_000;
const ASK_AGAIN_MS = 4000;

const newId = () =>
  globalThis.crypto?.randomUUID?.() ??
  "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (digit) =>
    (Number(digit) ^ ((Math.random() * 16) >> (Number(digit) / 4))).toString(16)
  );

/** Of one person in one company. They go on when the page changes, and also when the app
 * is closed: the server finishes, and the answer is asked for by its id. */
export function ReadingsProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { id: company } = useCompany();
  const { account, request } = useSession();
  const queries = useQueryClient();
  const key = `gestao.readings.${account}.${company}`;
  const [jobs, setJobs] = useState<Job[]>([]);
  const all = useRef<Job[]>([]);
  const sent = useRef(new Map<string, Sent>());
  const isHere = useRef(true);
  /** Until then, saving would lose the ones that were kept */
  const isLoaded = useRef(false);
  const isClosing = useRef(false);
  const watched = useRef<string | null>(null);
  const path = usePathname();
  const isLooking = useRef(false);
  isLooking.current = path === "/capture";

  const change = useCallback(
    (next: (jobs: Job[]) => Job[]) => {
      all.current = next(all.current);
      setJobs(all.current);
      if (!isLoaded.current) return;
      settings.save(key, JSON.stringify(all.current)).catch(() => null);
    },
    [key]
  );
  const update = useCallback(
    (id: string, next: Partial<Job>) =>
      change((jobs) =>
        jobs.map((job) => (job.id === id ? { ...job, ...next } : job))
      ),
    [change]
  );

  const say = useCallback(
    (id: string, text: string, tone: "info" | "danger") => {
      if (isLooking.current || watched.current === id) return;
      toast.show(text, tone, {
        label: t("common.review"),
        onPress: () => router.navigate("/capture"),
      });
    },
    [t]
  );
  const arrived = useCallback(
    (id: string, found: Capture) => {
      update(id, { state: "ready", found });
      sent.current.delete(id);
      // A change shows where it was asked
      if (!all.current.find((job) => job.id === id)?.replaces) {
        say(id, t("capture.found", { count: found.drafts.length }), "info");
      }
      void queries.invalidateQueries({ queryKey: ["company", company] });
    },
    [update, say, t, queries, company]
  );
  const failed = useCallback(
    (id: string, problem: string) => {
      update(id, { state: "failed", problem });
      say(id, problem, "danger");
      void queries.invalidateQueries({
        queryKey: ["company", company, "credits"],
      });
    },
    [update, say, queries, company]
  );

  /** For when the connection was lost, or the app was closed, while it was read */
  const wait = useCallback(
    async (id: string, began: number) => {
      while (isHere.current && all.current.some((job) => job.id === id)) {
        try {
          return arrived(
            id,
            await request<Capture>(`/companies/${company}/captures/${id}`)
          );
        } catch (error) {
          const { status } = error as ApiError;
          if (status === 401) return;
          if (Date.now() - began > LONGEST_MS) {
            return failed(
              id,
              sayError(status === 404 ? "READING_LOST" : "OFFLINE")
            );
          }
        }
        await new Promise((next) => setTimeout(next, ASK_AGAIN_MS));
      }
    },
    [arrived, failed, request, company]
  );

  const read = useCallback(
    async (id: string, { media, note, of }: Sent) => {
      const body = new FormData();
      body.append("capture_id", id);
      body.append("today", today());
      body.append("note", note);
      if (of?.about) body.append("about", of.about);
      if (of?.begun) {
        body.append("draft", JSON.stringify({ ...of.begun, by_hand: true }));
      }
      if (of?.replaces) {
        const { kind, fields, changes } = of.replaces.draft;
        body.append(
          "draft",
          JSON.stringify({ kind, fields, changes: changes ?? [] })
        );
      }
      for (const { part } of await fitTogether(media)) {
        body.append("files", part as Blob, "file");
      }
      const began = Date.now();
      try {
        arrived(
          id,
          await request<Capture>(`/companies/${company}/captures`, { body })
        );
      } catch (error) {
        // The browser stops what is on its way when the page closes. It is asked for when
        // it opens again
        if (isClosing.current) return;
        const { code, message } = error as ApiError;
        // It may have arrived there. The server says when it doesn't know it
        if (code === "OFFLINE" && Date.now() - began > ASK_AGAIN_MS) {
          return wait(id, began);
        }
        failed(id, message);
      }
    },
    [arrived, failed, request, company, wait]
  );

  useEffect(() => {
    if (Platform.OS !== "web") return;
    const close = () => void (isClosing.current = true);
    const open = () => void (isClosing.current = false);
    window.addEventListener("pagehide", close);
    window.addEventListener("pageshow", open);
    return () => {
      window.removeEventListener("pagehide", close);
      window.removeEventListener("pageshow", open);
    };
  }, []);

  useEffect(() => {
    isHere.current = true;
    settings
      .read(key)
      .catch(() => null)
      .then((text) => {
        isLoaded.current = true;
        const known = new Set(all.current.map(({ id }) => id));
        const kept = readJobs(text, Date.now()).filter(
          ({ id }) => !known.has(id)
        );
        if (!kept.length && !known.size) return;
        change((jobs) => [...jobs, ...kept]);
        kept
          .filter(({ state }) => state === "reading")
          .forEach(({ id, began }) => void wait(id, began));
      });
    return () => {
      isHere.current = false;
    };
    // Only when it opens, as the company and the account of this one don't change
    // eslint-disable-next-line
  }, []);

  const value = useMemo<Readings>(() => {
    const begin = (what: Sent) => {
      const id = newId();
      const [first] = what.media;
      sent.current.set(id, what);
      change((jobs) => [
        {
          id,
          kind: first?.kind ?? "text",
          count: what.media.length,
          state: "reading",
          began: Date.now(),
          done: [],
          replaces: what.of?.replaces,
        },
        // Only the last change of each one
        ...jobs.filter(
          ({ replaces }) => !replaces || replaces.key !== what.of?.replaces?.key
        ),
      ]);
      void read(id, what);
      return id;
    };
    const forget = (id: string) => {
      sent.current.delete(id);
      change((jobs) => jobs.filter((job) => job.id !== id));
    };
    return {
      jobs,
      // Together, as an audio can explain a photo
      start: (media, note, of) => begin({ media, note, of }),
      watch: (id) => {
        watched.current = id;
      },
      canRetry: (id) => sent.current.has(id),
      photoOf: (id) => {
        const media = sent.current.get(id)?.media ?? [];
        return media.find(({ kind }) => kind === "image")?.uri;
      },
      retry: (id) => {
        const again = sent.current.get(id);
        forget(id);
        if (again) begin(again);
      },
      open: (id) => {
        if (all.current.some((job) => job.id === id)) return;
        change((jobs) => [
          { id, kind: "text", state: "reading", began: Date.now(), done: [] },
          ...jobs,
        ]);
        request<Capture>(`/companies/${company}/captures/${id}`).then(
          (found) => arrived(id, found),
          (error: ApiError) => failed(id, error.message)
        );
      },
      finish: (id, position) =>
        change((jobs) =>
          jobs
            .filter(({ replaces }) => replaces?.key !== `${id}.${position}`)
            .map((job) =>
              job.id === id ? { ...job, done: [...job.done, position] } : job
            )
        ),
      forget,
      tidy: () =>
        change((jobs) =>
          jobs.filter((job) => job.state !== "ready" || leftOf(job) > 0)
        ),
    };
  }, [jobs, change, read, arrived, failed, request, company]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
