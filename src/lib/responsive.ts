import { useSyncExternalStore } from "react";
import { isAppMode } from "./appMode";

/** A partir de aquí la web usa el layout de escritorio (tipo Wallapop). */
export const DESKTOP_QUERY = "(min-width: 960px)";

function subscribe(onChange: () => void): () => void {
  if (typeof window === "undefined" || !window.matchMedia) return () => {};
  const media = window.matchMedia(DESKTOP_QUERY);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getSnapshot(): boolean {
  if (typeof window === "undefined" || !window.matchMedia) return false;
  return window.matchMedia(DESKTOP_QUERY).matches;
}

function getServerSnapshot(): boolean {
  return false;
}

/**
 * `true` en pantallas anchas (web de escritorio). En SSR siempre es `false`:
 * el HTML inicial es el móvil y tras hidratar pasa al layout de escritorio.
 */
export function useIsDesktop(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** Escritorio real: nunca dentro del webview de ASO.app (`?app=1`). */
export function useDesktop(): boolean {
  return useIsDesktop() && !isAppMode();
}
