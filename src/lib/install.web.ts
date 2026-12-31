import { useSyncExternalStore } from "react";
import type { Way } from "./install";

/** What Chrome and the others of an Android give, to ask with the window of the phone */
interface ToInstall extends Event {
  prompt: () => Promise<{ outcome: "accepted" | "dismissed" }>;
}
declare global {
  interface Window {
    /** Kept by public/index.html, as it can come before the app loads */
    toInstall?: ToInstall;
  }
}

const isIphone = () => /iPhone|iPod/.test(navigator.userAgent);
const wasOpenedFromHome = () =>
  matchMedia("(display-mode: standalone)").matches ||
  // Only an iPhone has it
  (navigator as { standalone?: boolean }).standalone === true;
const isInFrame = () => window.top !== window.self;

/** An iPhone doesn't let a page ask, so it shows where to press. */
export function wayNow(): Way {
  if (isInFrame() || wasOpenedFromHome()) return null;
  if (window.toInstall) return "ask";
  return isIphone() ? "steps" : null;
}

const EVENTS = ["beforeinstallprompt", "appinstalled"];
function listen(tell: () => void): () => void {
  const installed = () => {
    window.toInstall = undefined;
    tell();
  };
  // The page kept it before this one hears
  window.addEventListener(EVENTS[0], tell);
  window.addEventListener(EVENTS[1], installed);
  return () => {
    window.removeEventListener(EVENTS[0], tell);
    window.removeEventListener(EVENTS[1], installed);
  };
}

/** If the app can go to the home screen of this phone, and how. */
export function useInstall(): { way: Way; ask: () => void } {
  const way = useSyncExternalStore(listen, wayNow);
  const ask = () => {
    // Who says no can press it again: the browser gives another one
    void window.toInstall?.prompt().catch(() => null);
  };
  return { way, ask };
}
