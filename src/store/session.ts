import { useSyncExternalStore } from "react";
import { ApiError, getMe } from "../lib/api";
import { clearToken, readToken, writeToken } from "../lib/token";
import type { Me } from "../lib/types";

/**
 * Sesión de ReciclASO POP, con el mismo patrón que EditorDeHorarios.
 *
 * - En el navegador: OAuth con PKCE S256 contra VerificASO (cliente
 *   confidencial `reciclaso`); el canje del código lo hace el servidor con el
 *   secreto, y el `access_token` resultante se guarda en `localStorage` y se
 *   manda como `Authorization: Bearer` en cada petición a la API.
 * - En el webview de ASO.app: la app abre `?app=1&app_token=…`; el token se
 *   consume al arrancar y la URL queda limpia.
 *
 * No hay cookies de sesión: el servidor valida el Bearer contra VerificASO
 * en cada petición y el estado reactivo solo guarda el perfil que devuelve
 * `GET /api/me`. `/auth/*` es solo el puente del login (lo sirve el servidor).
 */
export type SessionStatus = "loading" | "ready";

export interface SessionSnapshot {
  status: SessionStatus;
  me: Me | null;
}


const listeners = new Set<() => void>();

let snapshot: SessionSnapshot = {
  status: "loading",
  me: null,
};

function hasWindow(): boolean {
  return typeof window !== "undefined";
}

function emit(patch: Partial<SessionSnapshot>): void {
  snapshot = { ...snapshot, ...patch };
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): SessionSnapshot {
  return snapshot;
}

/** Estado reactivo de la sesión. */
export function useSession(): SessionSnapshot {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}

/** ¿Hay sesión resuelta por `/api/me`? */
export function hasSession(state: SessionSnapshot = snapshot): boolean {
  return state.me !== null;
}

/** Token de VerificASO guardado en `localStorage` (`rso_token`). */
export function storedToken(): string {
  return readToken();
}

/**
 * Consume `?app_token=` al arrancar (login automático desde ASO.app). Guarda
 * el token, limpia la URL para que no quede a la vista y lo devuelve.
 */
export function consumeAppToken(): string {
  if (!hasWindow()) return "";

  try {
    const query = new URLSearchParams(window.location.search || "");
    const token = query.get("app_token") || "";
    if (!token) return "";

    writeToken(token);
    query.delete("app_token");

    const search = query.toString();
    const clean =
      window.location.pathname +
      (search ? `?${search}` : "") +
      (window.location.hash || "");
    window.history.replaceState(null, "", clean);
    return token;
  } catch {
    return "";
  }
}

/* ── Login (puente del servidor) ──────────────────────────────────────────── */

/**
 * Inicia el OAuth de VerificASO. El flujo completo (PKCE + canje con secreto)
 * lo hace el servidor en `/auth/*`; aquí solo se navega allí. A la vuelta, el
 * servidor deja el token en `localStorage` y redirige al feed.
 */
export function startLogin(next?: string): void {
  if (!hasWindow()) return;
  const target =
    next && next.startsWith("/") && !next.startsWith("//")
      ? `/auth/login?next=${encodeURIComponent(next)}`
      : "/auth/login";
  window.location.assign(target);
}

/* ── Sesión reactiva ────────────────────────────────────────────────────── */

let restorePromise: Promise<void> | null = null;

/** Resuelve la sesión una sola vez al arrancar el cliente. */
export function restoreSession(): Promise<void> {
  restorePromise ??= (async () => {
    if (!storedToken()) {
      emit({ status: "ready", me: null });
      return;
    }

    try {
      const me = await getMe();
      emit({ status: "ready", me });
    } catch (error) {
      // 401: el token ha caducado o ya no vale; el resto (red, 5xx) deja la
      // app en anónimo sin borrar un token que puede seguir sirviendo.
      if (error instanceof ApiError && error.status === 401) clearToken();
      emit({ status: "ready", me: null });
    }
  })();

  return restorePromise;
}

/**
 * Vuelve a leer `/api/me` (tras publicar, regalar o borrar material). Si la
 * sesión ha caducado, deja la app en anónimo.
 */
export async function refreshSession(): Promise<Me | null> {
  if (!storedToken()) {
    emit({ status: "ready", me: null });
    return null;
  }

  try {
    const me = await getMe();
    emit({ status: "ready", me });
    return me;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      clearToken();
      emit({ status: "ready", me: null });
      return null;
    }
    throw error;
  }
}

/** Cierre de sesión local: borra el token y deja la app en anónimo. */
export function logout(): void {
  clearToken();
  restorePromise = null;
  emit({ status: "ready", me: null });
}

/** Alias histórico de `logout()`. */
export const signOut = logout;
