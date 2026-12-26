import { useQuery } from "@tanstack/react-query";
import { call } from "./api";
import { useSession } from "./session";
import type { FeatureKey, Limits, Me } from "./types";

export function useMe() {
  const { token, request } = useSession();
  return useQuery({
    queryKey: ["me"],
    enabled: !!token,
    staleTime: 30_000,
    queryFn: () => request<Me>("/me"),
  });
}

/** Whether this person has something that can be turned off. */
export const useFeature = (key: FeatureKey): boolean =>
  !!useMe().data?.features.includes(key);

/** The ones of the server, until it says */
const USUAL: Limits = {
  short_audio: 15,
  longest_audio: 60,
  photo_mb: 2,
  files: 4,
};
export const useLimits = (): Limits => useMe().data?.limits ?? USUAL;

/** For who didn't log in: whether at least some people have it. Undefined until known */
export function useSomeHave(key: FeatureKey): boolean | undefined {
  const { data, isError } = useQuery({
    queryKey: ["features"],
    staleTime: 60_000,
    queryFn: () => call<string[]>("/features"),
  });
  return isError ? false : data?.includes(key);
}
