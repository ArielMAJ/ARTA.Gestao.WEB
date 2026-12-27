import {
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useRef,
} from "react";
import type { CaptureRef, Draft } from "./types";

/** What was filled in, and where it came from, to learn from what is corrected */
export interface Filled {
  draft: Draft;
  capture: CaptureRef;
}

/** What is open in the page, for the assistant to begin from there. */
export interface Place {
  /** As the server calls it: `expenses/{id}`, `team`, `new/service`... */
  about: string;
  /** How the person knows it */
  name: string;
  details?: string;
  /** Something was changed by hand, and it starts from what is saved */
  hasUnsaved?: boolean;
  /** Over the page, where the button of the assistant can't be reached */
  isOver?: boolean;
  /** What is written in the form of something new */
  current?: () => Draft["fields"];
  /** True when what was found went to the form */
  onFill?: (found: Filled[]) => boolean;
  /** With what it was, as the item can also have been deleted */
  onSaved?: (kind: Draft["kind"]) => void;
  /** Corrects by hand what was prepared, in the page that is already open */
  onReview?: (draft: Draft) => void;
}

interface Places {
  put: (id: string, place: Place | null) => void;
  /** The one that opened last */
  top: () => Place | null;
  of: (about: string) => Place | null;
  /** The conversation of each one, in this visit */
  chats: Map<string, string>;
}

const Context = createContext<Places | null>(null);

export function PlacesProvider({ children }: { children: ReactNode }) {
  const all = useRef(new Map<string, Place>());
  const places = useMemo<Places>(() => {
    const list = () => [...all.current.values()];
    return {
      put: (id, place) => {
        if (place) all.current.set(id, place);
        else all.current.delete(id);
      },
      top: () => list().at(-1) ?? null,
      of: (about) => list().findLast((one) => one.about === about) ?? null,
      chats: new Map(),
    };
  }, []);
  return <Context.Provider value={places}>{children}</Context.Provider>;
}

export function usePlaces(): Places {
  const places = useContext(Context);
  if (!places) throw new Error("usePlaces needs a PlacesProvider");
  return places;
}

/** Says what is open, while it is. */
export function usePlace(place: Place | null) {
  const id = useId();
  const { put } = usePlaces();
  // The functions of the page are new each time
  useEffect(() => put(id, place));
  useEffect(() => () => put(id, null), [id, put]);
}
