/**
 * Construcción de las rutas de la API y de las fotos.
 *
 * En web la API vive en el mismo origen (`/api`) para que la cookie de sesión
 * sea de primera parte. En nativo se usa `EXPO_PUBLIC_API_URL`.
 */

export const DEFAULT_API_BASE = "/api";

/** Base de la API según la plataforma. Nunca acaba en barra. */
export function resolveApiBase(isWeb: boolean, configured?: string): string {
  if (isWeb) return DEFAULT_API_BASE;

  const value = configured?.trim();
  if (!value) return DEFAULT_API_BASE;
  return value.replace(/\/+$/, "");
}

/** Une la base con una ruta relativa (`/feed`, `/items/:id`…). */
export function joinApi(base: string, path: string): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${base.replace(/\/+$/, "")}${clean}`;
}

/**
 * Origen de la API, para construir URLs absolutas de `/media`.
 * `/api` → `` (mismo origen) · `https://host/api` → `https://host`.
 */
export function apiOrigin(base: string): string {
  return base.replace(/\/+$/, "").replace(/\/api$/, "");
}

/** URL de una foto servida por la API. */
export function mediaUrl(base: string, photoId: string): string {
  return `${apiOrigin(base)}/media/${encodeURIComponent(photoId)}`;
}

/** Ruta del feed con su cursor opcional. */
export function feedPath(cursor: string | null, limit = 20): string {
  const params = [`limit=${limit}`];
  if (cursor) params.push(`cursor=${encodeURIComponent(cursor)}`);
  return `/feed?${params.join("&")}`;
}

/** Ruta del perfil público de un `@usuario` (sin la arroba). */
export function personPath(username: string): string {
  return `/people/${encodeURIComponent(username)}`;
}
