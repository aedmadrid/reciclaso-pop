import { isAppMode } from "./appMode";

export function siteUrl(path: string): string {
  const origin =
    typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "https://reciclaso.aedm.org.es";
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Manda un mensaje al puente de ASO.app (solo dentro de su webview). */
export function postNativeMessage(message: Record<string, unknown>): boolean {
  if (!isAppMode() || typeof window === "undefined") return false;
  const rn = (
    window as unknown as {
      ReactNativeWebView?: { postMessage?: (data: string) => void };
    }
  ).ReactNativeWebView;
  if (rn?.postMessage) {
    rn.postMessage(JSON.stringify(message));
    return true;
  }
  return false;
}

/**
 * En app mode manda el enlace al nativo (que abre EmptyDefaultView con sesión);
 * fuera de la app navega con el router.
 */
export function openInAppOr(path: string, fallback: () => void): void {
  if (postNativeMessage({ type: "link", url: siteUrl(path) })) return;
  fallback();
}
