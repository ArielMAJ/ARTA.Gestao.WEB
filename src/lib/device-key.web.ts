import {
  browserSupportsWebAuthn,
  platformAuthenticatorIsAvailable,
  startAuthentication,
  startRegistration,
} from "@simplewebauthn/browser";
import { ApiError } from "./api";
import type { Asked, DeviceKind, Signed } from "./device-key";

/** Gave up, took too long, or began again: browsers don't say which */
const GAVE_UP = ["NotAllowedError", "AbortError"];

async function ask(open: () => Promise<Signed>): Promise<Signed | null> {
  try {
    return await open();
  } catch (error) {
    const { name } = error as Error;
    if (GAVE_UP.includes(name)) return null;
    const isKnown = name === "InvalidStateError";
    throw new ApiError(isKnown ? "PASSKEY_KNOWN" : "PASSKEY_REFUSED", 0);
  }
}

export const deviceKey = {
  kind: (): DeviceKind => {
    const { userAgent } = navigator;
    if (/iPhone|iPod/.test(userAgent)) return "iphone";
    return /Android/.test(userAgent) ? "phone" : "computer";
  },
  /** ARTA.SSO refuses what comes from inside of another site */
  isPossible: () => window.self === window.top && browserSupportsWebAuthn(),
  hasOwn: () => platformAuthenticatorIsAvailable().catch(() => false),
  use: (asked: Asked) =>
    ask(() =>
      startAuthentication({
        optionsJSON: asked as unknown as Parameters<
          typeof startAuthentication
        >[0]["optionsJSON"],
      })
    ),
  make: (asked: Asked) =>
    ask(() =>
      startRegistration({
        optionsJSON: asked as unknown as Parameters<
          typeof startRegistration
        >[0]["optionsJSON"],
      })
    ),
};
