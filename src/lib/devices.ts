import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useFeature, useMe } from "./me";
import { useSession } from "./session";

const DEVICES = ["devices"];

/** One place where the account is open */
export interface Device {
  id: string;
  /** Such as "Chrome, Android". Null when nobody knows, as the place */
  device: string | null;
  location: string | null;
  /** In seconds */
  used_at: number;
  is_this: boolean;
}

/** Where the account is open. Who looks at the app as someone else doesn't see it */
export function useDevices() {
  const { request } = useSession();
  const isUser = !useMe().data?.visit;
  const isOn = useFeature("devices") && isUser;
  const query = useQuery({
    queryKey: DEVICES,
    enabled: isOn,
    queryFn: () => request<Device[]>("/auth/logins"),
  });
  return { ...query, isOn };
}

/** Which ones to end: the id of one, the others, or all of them. */
export type Ending = string | "others" | "all";

export function useEndLogins() {
  const { request, logout } = useSession();
  const queries = useQueryClient();
  return useMutation({
    mutationFn: (which: Ending) =>
      which === "others" || which === "all"
        ? request<void>("/auth/logins/end", {
            body: { this_too: which === "all" },
          })
        : request<void>(`/auth/logins/${which}`, { method: "DELETE" }),
    onSuccess: (_, which) =>
      which === "all"
        ? logout()
        : queries.invalidateQueries({ queryKey: DEVICES }),
    // Another one may have ended by itself meanwhile
    onError: () => queries.invalidateQueries({ queryKey: DEVICES }),
  });
}

/** What it looks like, for its icon */
export const isPhone = ({ device }: Pick<Device, "device">): boolean =>
  /Android|iPhone|iPad/.test(device ?? "");
