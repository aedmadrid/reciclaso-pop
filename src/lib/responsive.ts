import { useEffect, useState } from "react";
import { isAppMode } from "./appMode";

/** A partir de aquí la web usa el layout de escritorio (tipo Wallapop). */
export const DESKTOP_QUERY = "(min-width: 960px)";

/**
 * `true` en pantallas anchas (web de escritorio). Arranca en `false` también
 * en cliente para que la hidratación coincida con el HTML del servidor y
 * luego pasa al layout de escritorio en un efecto (sin errores de hidratación).
 */
export function useIsDesktop(): boolean {
  const [isDesktop, setIsDesktop] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const media = window.matchMedia(DESKTOP_QUERY);
    const update = () => setIsDesktop(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  return isDesktop;
}

/** Escritorio real: nunca dentro del webview de ASO.app (`?app=1`). */
export function useDesktop(): boolean {
  return useIsDesktop() && !isAppMode();
}
