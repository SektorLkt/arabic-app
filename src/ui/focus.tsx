import { createContext } from 'preact';
import { useContext, useLayoutEffect } from 'preact/hooks';

/** Lets a screen tell the shell that an exercise is on screen, so the tab bar steps aside. */
export const FocusContext = createContext<(on: boolean) => void>(() => {});

/** While `active` is true the app runs in focused mode (no tab bar), as in lessons. */
export function useFocus(active: boolean): void {
  const set = useContext(FocusContext);
  useLayoutEffect(() => {
    set(active);
    return () => set(false);
  }, [active, set]);
}
