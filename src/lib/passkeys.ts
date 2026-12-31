import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { accountOf } from "./account-of";
import { ApiError, call } from "./api";
import { type Asked, deviceKey } from "./device-key";
import { useLoginMethods } from "./login-methods";
import { useFeature, useMe } from "./me";
import { createPreference } from "./preference";
import { useSession } from "./session";
import { settings } from "./settings-storage";
import { toast } from "./toasts";

const PASSKEYS = ["passkeys"];
const HERE = ["passkeyHere"];
const hereKey = (account: string | null) => `gestao.passkey.${account}`;
const offeredKey = (account: string | null) =>
  `gestao.passkey-offered.${account}`;

/** A device, or an account such as iCloud, that opens this one with a face or a finger */
export interface Passkey {
  id: number;
  /** Where it was made. Null when it was in another one, such as with a phone */
  device: string | null;
  is_synced: boolean;
  created_at: string;
  used_at: string | null;
}

/**
 * While only some people have it, the login page can't know who is there. It shows the
 * button where the last person who logged in has it.
 */
export const lastHadIt = createPreference(
  "gestao.has-passkeys",
  ["no", "yes"],
  "no"
);

/** Who looks at the app as someone else doesn't have it */
export function useHasPasskeys(): boolean {
  const isUser = !useMe().data?.visit;
  return useFeature("passkeys") && isUser;
}

export function useCanLogInWithKey(): boolean {
  const reach = useLoginMethods()?.passkey;
  const had = lastHadIt.use() === "yes";
  const isForThem = reach === "everyone" || (reach === "some" && had);
  return isForThem && deviceKey.isPossible();
}

export function usePasskeys() {
  const { request } = useSession();
  const isOn = useHasPasskeys();
  const query = useQuery({
    queryKey: PASSKEYS,
    enabled: isOn,
    queryFn: () => request<Passkey[]>("/auth/passkeys"),
  });
  return { ...query, isOn };
}

/** The one that was made in this browser, which is only known here */
export function useKeyOfHere(): number | null {
  const { account } = useSession();
  const { data } = useQuery({
    queryKey: [...HERE, account],
    queryFn: () => settings.read(hereKey(account)).catch(() => null),
  });
  return data ? Number(data) : null;
}

/** False when the person gave up in the window of the device. */
export function useLogInWithKey() {
  const { t } = useTranslation();
  const { enter } = useSession();
  return useMutation({
    mutationFn: async () => {
      const asked = await call<Asked>("/auth/passkeys/login/options", {
        method: "POST",
      });
      const passkey = await deviceKey.use(asked);
      if (!passkey) return false;
      const { access_token } = await call<{ access_token: string }>(
        "/auth/passkeys/login",
        { body: { passkey } }
      );
      await offer.done(accountOf(access_token));
      await enter(access_token);
      return true;
    },
    onSuccess: (isIn) => {
      if (!isIn) toast.show(t("passkeys.notDone"), "info");
    },
  });
}

export function useAddPasskey() {
  const { t } = useTranslation();
  const { request, account } = useSession();
  const queries = useQueryClient();
  return useMutation({
    mutationFn: async () => {
      const asked = await request<Asked>("/auth/passkeys/options", {
        method: "POST",
      });
      const passkey = await deviceKey.make(asked);
      if (!passkey) return false;
      const { id, device } = await request<Passkey>("/auth/passkeys", {
        body: { passkey },
      });
      // Without a device, it was made in the phone and not here
      if (device) {
        await settings.save(hereKey(account), String(id)).catch(() => null);
      }
      return true;
    },
    onSuccess: (isAdded) => {
      if (isAdded) toast.show(t("passkeys.added"), "info");
      void queries.invalidateQueries({ queryKey: HERE });
      return queries.invalidateQueries({ queryKey: PASSKEYS });
    },
  });
}

export function useRemovePasskey() {
  const { request } = useSession();
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (id: number) =>
      request<void>(`/auth/passkeys/${id}`, { method: "DELETE" }),
    onSettled: () => queries.invalidateQueries({ queryKey: PASSKEYS }),
  });
}

/** Too long since the login, so the person shows again who they are. */
export const isToConfirm = (error: Error | null): boolean =>
  error instanceof ApiError && error.code === "CONFIRM_FIRST";

let isFresh = false;
/** Once in each browser for each account, and only right after logging in. */
export const offer = {
  loggedIn: () => void (isFresh = true),
  isDue: async (account: string | null) =>
    isFresh &&
    deviceKey.isPossible() &&
    !(await settings.read(offeredKey(account)).catch(() => null)) &&
    (await deviceKey.hasOwn()),
  done: async (account: string | null) => {
    isFresh = false;
    await settings.save(offeredKey(account), "yes").catch(() => null);
  },
};
