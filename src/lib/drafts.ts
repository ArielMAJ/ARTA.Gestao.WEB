import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";
import { useSession } from "./session";
import { settings } from "./settings-storage";

/** Of each account, as others can use the same browser. The number changes when old ones
 * would be read in another way */
const keyOf = (account: string, id: string) =>
  `gestao.draft.2.${account}.${id}`;
// What phones have for this is only for small things
const CAN_KEEP = Platform.OS === "web";
const KEEP_AFTER_MS = 500;

/**
 * What wasn't saved the last time. Undefined until it is read, and null for none. `base`
 * is the version it was changed from: with another one now, it is of no use.
 */
export function useDraft<T>(id: string, base: string): T | null | undefined {
  const { account } = useSession();
  const key = account && keyOf(account, id);
  const [draft, setDraft] = useState<T | null>();
  useEffect(() => {
    if (!CAN_KEEP || !key) {
      setDraft(null);
      return;
    }
    settings
      .read(key)
      .then((text) => {
        const kept = text ? JSON.parse(text) : null;
        setDraft(kept?.base === base ? kept.value : null);
      })
      .catch(() => setDraft(null));
  }, [key, base]);
  return draft;
}

/**
 * Keeps what is being changed in this browser, for when the page closes or the login ends
 * before it is saved. Null when there is nothing to keep. `isKept` is null until it tries.
 */
export function useKeepDraft<T>(id: string, base: string, value: T | null) {
  const { account } = useSession();
  // The login can end while this is open, and it is still of who was writing
  const [owner] = useState(account);
  const key = owner && keyOf(owner, id);
  /** Not written yet */
  const pending = useRef<(() => void) | null>(null);
  const forgotten = useRef(false);
  const [isKept, setIsKept] = useState<boolean | null>(null);

  useEffect(() => {
    if (!CAN_KEEP || !key || forgotten.current) return;
    const write = () => {
      pending.current = null;
      // Saved just now, in the moment before this timer is cleared
      if (forgotten.current) return;
      const text = value === null ? "" : JSON.stringify({ base, value });
      settings
        .save(key, text)
        .then(() => setIsKept(true))
        // Without room, or without permission
        .catch(() => setIsKept(false));
    };
    pending.current = write;
    const timer = setTimeout(write, KEEP_AFTER_MS);
    return () => clearTimeout(timer);
  }, [key, base, value]);

  useEffect(() => {
    if (!CAN_KEEP) return;
    const writeNow = () => pending.current?.();
    window.addEventListener("pagehide", writeNow);
    return () => {
      window.removeEventListener("pagehide", writeNow);
      writeNow();
    };
  }, []);

  const forget = useCallback(() => {
    forgotten.current = true;
    pending.current = null;
    if (CAN_KEEP && key) settings.save(key, "").catch(() => null);
  }, [key]);
  return { forget, isKept };
}
