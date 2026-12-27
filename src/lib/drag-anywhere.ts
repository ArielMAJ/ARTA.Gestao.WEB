/** What a sheet does with the finger that is over it */
export interface Fingers {
  onTouch: (isOn: boolean) => void;
  begins: (dy: number, scrolled: number) => boolean;
  begin: () => void;
  move: (dy: number) => void;
  /** With its speed, in pixels per millisecond, down */
  letGo: (speed: number) => void;
}

/** Only on the web. On a phone without a browser, a sheet is dragged by its top. */
export const dragsAnywhere = (
  _sheet: unknown,
  _fingers: Fingers
): (() => void) | undefined => undefined;
