import { useQuery } from "@tanstack/react-query";
import { call } from "./api";
import { type ArtaLogin, HAS_ARTA } from "./arta";

export interface LoginMethods {
  password: boolean;
  arta: ArtaLogin | null;
}

const ONLY_PASSWORD: LoginMethods = { password: true, arta: null };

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
