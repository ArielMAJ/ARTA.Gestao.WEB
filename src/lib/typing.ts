/** Only on the web. On a phone without a browser, `KeyboardAvoidingView` does it. */
export const typing = { begin: () => undefined, end: () => undefined };
export const useRise = (_isOn: boolean): { top: number; seen: number } | null =>
  null;
export const watchTouch = (_field: unknown): (() => void) | undefined =>
  undefined;
