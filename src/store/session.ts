import { useSyncExternalStore } from "react";
import { ApiError, getMe } from "../lib/api";
import { VERIFICASO_URL } from "../lib/config";
import { clearToken, readToken, writeToken } from "../lib/token";
import type { Me } from "../lib/types";

/**
 * Sesión de ReciclASO POP, con el mismo patrón que EditorDeHorarios.
 *
 * - En el navegador: OAuth público con PKCE S256 (`client_id=reciclaso`); el
 *   `access_token` de VerificASO se guarda en `localStorage` y se manda como
 *   `Authorization: Bearer` en cada petición a la API.
 * - En el webview de ASO.app: la app abre `?app=1&app_token=…`; el token se
 *   consume al arrancar y la URL queda limpia.
 *
 * No hay cookies de sesión ni `/auth/*` de servidor: el servidor valida el
 * Bearer contra VerificASO en cada petición y el estado reactivo solo guarda
 * el perfil que devuelve `GET /api/me`.
 */
export type SessionStatus = "loading" | "ready";

export interface SessionSnapshot {
  status: SessionStatus;
  me: Me | null;
}

const CLIENT_ID = "reciclaso";
const SCOPE = "identity profile.name profile.username";
const SS_VERIFIER = "rso_oauth_verifier";
const SS_STATE = "rso_oauth_state";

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

/* ── OAuth (PKCE) ───────────────────────────────────────────────────────── */

function base64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary)
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
}

function randomString(length: number): string {
  const bytes = new Uint8Array(length);
  crypto.getRandomValues(bytes);
  return base64Url(bytes);
}

export function redirectUri(): string {
  return `${window.location.origin}/auth/callback`;
}

/** Inicia el OAuth público de VerificASO con PKCE S256. */
export async function startLogin(): Promise<void> {
  if (!hasWindow()) return;

  const verifier = randomString(48);
  const state = randomString(24);

  try {
    sessionStorage.setItem(SS_VERIFIER, verifier);
    sessionStorage.setItem(SS_STATE, state);
  } catch {
    window.alert("Tu navegador bloquea el almacenamiento de sesión.");
    return;
  }

  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );
  const challenge = base64Url(new Uint8Array(digest));

  const url =
    `${VERIFICASO_URL}/oauth/authorize?response_type=code` +
    `&client_id=${encodeURIComponent(CLIENT_ID)}` +
    `&redirect_uri=${encodeURIComponent(redirectUri())}` +
    `&scope=${encodeURIComponent(SCOPE)}` +
    `&state=${encodeURIComponent(state)}` +
    `&code_challenge=${encodeURIComponent(challenge)}` +
    `&code_challenge_method=S256`;

  window.location.assign(url);
}

/**
 * Canjea el código OAuth si la URL trae `?code&state`. El intercambio se hace
 * en el navegador (cliente público, sin client_secret). Devuelve el token
 * guardado o "" si no había código. Lanza `ApiError` legible si falla.
 */
export async function completeOAuthIfPresent(): Promise<string> {
  if (!hasWindow()) return "";

  const query = new URLSearchParams(window.location.search || "");
  const code = query.get("code") || "";
  const state = query.get("state") || "";
  if (!code) return "";

  let verifier = "";
  let expectedState = "";
  try {
    verifier = sessionStorage.getItem(SS_VERIFIER) || "";
    expectedState = sessionStorage.getItem(SS_STATE) || "";
  } catch {
    throw new ApiError(
      "Tu navegador bloquea el almacenamiento de sesión. Actívalo e inténtalo de nuevo.",
      0,
      "sin_almacenamiento",
    );
  }

  if (!verifier || !state || state !== expectedState) {
    throw new ApiError(
      "La vuelta desde VerificASO no es válida o ha caducado. Vuelve a entrar.",
      400,
      "oauth_state",
    );
  }

  const body = new URLSearchParams();
  body.set("grant_type", "authorization_code");
  body.set("code", code);
  body.set("redirect_uri", redirectUri());
  body.set("client_id", CLIENT_ID);
  body.set("code_verifier", verifier);

  let response: Response;
  try {
    response = await fetch(`${VERIFICASO_URL}/api/oauth/token`, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded",
        Accept: "application/json",
      },
      body: body.toString(),
    });
  } catch {
    throw new ApiError(
      "No se pudo contactar con VerificASO para completar la entrada.",
      0,
      "verificaso_no_disponible",
    );
  }

  if (!response.ok) {
    let message = "VerificASO no ha aceptado la entrada. Inténtalo de nuevo.";
    try {
      const payload = (await response.json()) as {
        error_description?: string;
        message?: string;
      };
      if (typeof payload.message === "string" && payload.message.trim()) {
        message = payload.message.trim();
      } else if (
        typeof payload.error_description === "string" &&
        payload.error_description.trim()
      ) {
        message = payload.error_description.trim();
      }
    } catch {
      /* respuesta sin JSON: se queda el mensaje genérico */
    }
    throw new ApiError(message, response.status, "oauth_token");
  }

  let token = "";
  try {
    const payload = (await response.json()) as { access_token?: unknown };
    if (typeof payload.access_token === "string") {
      token = payload.access_token.trim();
    }
  } catch {
    /* se trata abajo como respuesta inválida */
  }

  if (!token) {
    throw new ApiError(
      "VerificASO no ha devuelto un token válido. Inténtalo de nuevo.",
      502,
      "oauth_token_vacio",
    );
  }

  writeToken(token);
  try {
    sessionStorage.removeItem(SS_VERIFIER);
    sessionStorage.removeItem(SS_STATE);
  } catch {
    /* noop */
  }

  const clean = `${window.location.pathname}${window.location.hash || ""}`;
  window.history.replaceState(null, "", clean);
  return token;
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
