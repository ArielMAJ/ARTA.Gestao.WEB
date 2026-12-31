/** Only on the web: an app of the store is already on the home screen. */
export type Way = "ask" | "steps" | null;
export const useInstall = (): { way: Way; ask: () => void } => ({
  way: null,
  ask: () => undefined,
});
