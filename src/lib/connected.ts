import { useMutation, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { call } from "./api";
import { emailWait } from "./email-wait";
import { useProviders } from "./login-methods";
import { useHasPasskeys } from "./passkeys";
import type { Provider } from "./providers";
import { useSession } from "./session";
import { toast } from "./toasts";

export const CONNECTED = ["connectedLogins"];

export interface Connected {
  providers: Provider[];
  has_password: boolean;
}

/** What opens the account of who is logged in. Only asked where there is more than one */
export function useConnected() {
  const { request } = useSession();
  const hasOthers = useProviders().length > 0;
  const hasPasskeys = useHasPasskeys();
  return useQuery({
    queryKey: CONNECTED,
    enabled: hasOthers || hasPasskeys,
    queryFn: () => request<Connected>("/auth/arta"),
  });
}

/**
 * By email, so that whoever finds this page open doesn't choose one. Here the person is
 * logged in, so there is no doubt that the account exists.
 */
export function useAskPassword(email: string) {
  const { t } = useTranslation();
  return useMutation({
    mutationFn: () => call("/auth/password-reset", { body: { email } }),
    onSuccess: () => {
      emailWait.start("reset", email);
      toast.show(t("connected.passwordSent", { email }), "info");
    },
    onError: (error) => emailWait.learn("reset", email, error),
  });
}
