import type { QueryClient, QueryKey } from "@tanstack/react-query";

/**
 * After a change. What is being asked for the first time isn't asked again by itself, and
 * its answer can be from before the change, so that one is given up first.
 */
export async function askAgain(
  queries: QueryClient,
  queryKey: QueryKey
): Promise<void> {
  await queries.cancelQueries({
    queryKey,
    predicate: ({ state }) => state.data === undefined,
  });
  await queries.invalidateQueries({ queryKey });
}
