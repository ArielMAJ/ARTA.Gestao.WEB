import { useGlobalSearchParams, usePathname } from "expo-router";
import { createContext, useContext, useRef } from "react";

/** One of the pages of the menu of a phone, which can be seen beside another */
export interface Beside {
  path: string;
  /** False while it only comes in, or goes out */
  isOpen: boolean;
}
export const BesideContext = createContext<Beside | null>(null);

/** The address of the page where this is, and not of the one that is taking its place. */
export function usePagePath(): string {
  const path = usePathname();
  return useContext(BesideContext)?.path ?? path;
}

export const useIsPageOpen = (): boolean =>
  useContext(BesideContext)?.isOpen ?? true;

/** What comes after the address of this page. It keeps its own while it goes out. */
export function usePageParams<T extends Record<string, string>>(): Partial<T> {
  const now = useGlobalSearchParams() as Partial<T>;
  const isOpen = useIsPageOpen();
  const own = useRef<Partial<T>>({});
  if (isOpen) own.current = now;
  return own.current;
}
