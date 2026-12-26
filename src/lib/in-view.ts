import type { ComponentRef, RefObject } from "react";
import type { View } from "react-native";

/** Only on the web, where the app is used today. Without it there is a button for more. */
export const canLookAhead: boolean = false;
export const useIsAhead = (
  _ref: RefObject<ComponentRef<typeof View> | null>
): boolean => false;
export const useIsAround = (
  _ref: RefObject<ComponentRef<typeof View> | null>,
  _first: boolean
): boolean => true;
export const useScroll = (
  _ref: RefObject<ComponentRef<typeof View> | null>,
  _start: number,
  _onMove: (y: number) => void
): void => undefined;
