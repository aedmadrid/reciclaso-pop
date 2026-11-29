import { useSyncExternalStore } from "react";
import { ApiError, getMe } from "../lib/api";
import type { Me } from "../lib/types";

/**
 * Sesión de ReciclASO POP en web.
 *
 * La cookie `rso_session` es HttpOnly y la pone el servidor tras el OAuth de
 * VerificASO: el cliente nunca ve el token. El estado reactivo solo guarda el
 * perfil que devuelve `GET /api/me`.
 *
 * Durante el render en servidor `getInitialSession()` aporta el `@usuario` al
 * HTML; al hidratar, este store vuelve a pedir `/api/me` para tener karma e
 * items completos.
 */
export type SessionStatus = "loading" | "ready";

export interface SessionSnapshot {
  status: SessionStatus;
  me: Me | null;
}

let snapshot: SessionSnapshot = {
  status: "loading",
  me: null,
};

const listeners = new Set<() => void>();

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

let restorePromise: Promise<void> | null = null;

/** Resuelve la sesión una sola vez al arrancar el cliente. */
export function restoreSession(): Promise<void> {
  restorePromise ??= (async () => {
    try {
      const me = await getMe();
      emit({ status: "ready", me });
    } catch {
      // 401 (anónimo), 5xx o red: la app sigue funcionando sin sesión.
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
  try {
    const me = await getMe();
    emit({ status: "ready", me });
    return me;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      emit({ status: "ready", me: null });
      return null;
    }
    throw error;
  }
}

/**
 * Cierre de sesión real: navega a `GET /auth/logout`, que borra la fila de
 * sesión y la cookie HttpOnly. No se puede invalidar una cookie HttpOnly desde
 * JavaScript.
 */
export function signOut(): void {
  emit({ status: "ready", me: null });

  if (typeof window !== "undefined") {
    window.location.assign("/auth/logout");
  }
}
