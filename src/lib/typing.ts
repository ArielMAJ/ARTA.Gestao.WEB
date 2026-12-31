/** Only on the web. On a phone without a browser, `KeyboardAvoidingView` does it. */
export const typing = { begin: () => undefined, end: () => undefined };
export const useIsTyping = (): boolean => false;
export const useCovered = (_isOn: boolean): number => 0;
export const takePlace = (_page: unknown, _covered: number): void => undefined;
export const keepEnd = (_list: unknown): (() => void) | undefined => undefined;
export const slideFromMiddle = (_whole: unknown, _isOpening: boolean): void =>
  undefined;
export const slideWithPage = (): void => undefined;
export const stayInPlace = (_what: unknown): void => undefined;
export const followMessage = (_what: unknown, _list: unknown): void =>
  undefined;
