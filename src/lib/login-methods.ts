import { useQuery } from "@tanstack/react-query";
import { call } from "./api";
import { type ArtaLogin, HAS_ARTA } from "./arta";
import { PROVIDERS, type Provider } from "./providers";

export interface LoginMethods extends Partial<
  Record<Provider, ArtaLogin | null>
> {
  password: boolean;
  /** With a face or a finger. "some" when only some people have it */
  passkey?: "everyone" | "some" | null;
  /** Who can't create an account now. Empty when everyone can */
  registration?: "list" | "nobody" | "full" | null;
}

const ONLY_PASSWORD: LoginMethods = { password: true };

/** Who takes care of the platform changes them. Undefined until they are known */
export function useLoginMethods(): LoginMethods | undefined {
  const { data, isError } = useQuery({
    queryKey: ["loginMethods"],
    staleTime: 60_000,
    queryFn: () => call<LoginMethods>("/auth/methods"),
  });
  if (isError) return ONLY_PASSWORD;
  return data && !HAS_ARTA ? ONLY_PASSWORD : data;
}

/** The accounts of somewhere else that open the ones of here, and where to go for each */
export function useProviders() {
  const methods = useLoginMethods();
  return PROVIDERS.flatMap((provider) => {
    const login = methods?.[provider];
    return login ? [{ provider, login }] : [];
  });
}
