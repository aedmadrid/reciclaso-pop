import { requestHeaders } from "expo-server";

/**
 * `?app=1` marca que la app se está viendo dentro del webview de ASO.app.
 *
 * Fastify deja la marca en la cabecera interna `x-rso-app` para el render en
 * servidor y `+html.tsx` la copia a `window.__RSO_APP__` para que la
 * hidratación pinte lo mismo: sin chrome de web, sin «Cerrar sesión» y
 * respetando `safe-area-inset`.
 */
let clientCache: boolean | null = null;
let clientSheetCache: boolean | null = null;

function serverAppMode(): boolean {
  try {
    return requestHeaders().get("x-rso-app") === "1";
  } catch {
    return false;
  }
}

export function isAppMode(): boolean {
  if (typeof window === "undefined") return serverAppMode();

  if (clientCache === null) {
    const global = window as unknown as {
      __RSO_APP__?: string;
      location?: { search?: string };
    };
    clientCache =
      global.__RSO_APP__ === "1" ||
      new URLSearchParams(global.location?.search ?? "").get("app") === "1";
  }

  return clientCache;
}

/** Variante reactiva (el modo no cambia durante la vida de la página). */
export function useAppMode(): boolean {
  return isAppMode();
}

function serverSheetMode(): boolean {
  try {
    return requestHeaders().get("x-rso-sheet") === "1";
  } catch {
    return false;
  }
}

/** `?sheet=1`: la página se pinta sin scroll propio (la hoja nativa hace scroll). */
export function isSheetMode(): boolean {
  if (typeof window === "undefined") return serverSheetMode();
  if (clientSheetCache === null) {
    const global = window as unknown as {
      __RSO_SHEET__?: string;
      location?: { search?: string };
    };
    clientSheetCache =
      global.__RSO_SHEET__ === "1" ||
      new URLSearchParams(global.location?.search ?? "").get("sheet") === "1";
  }
  return clientSheetCache;
}
