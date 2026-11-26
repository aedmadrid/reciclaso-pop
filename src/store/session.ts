import { useSyncExternalStore } from "react";
import * as SecureStore from "expo-secure-store";
import {
  login as apiLogin,
  whoami,
  VerificasoError,
  type VerificasoProfile,
} from "../lib/verificaso";
import { clearWebViewCookies } from "../lib/webviewCookies";

/**
 * El token vive SIEMPRE en SecureStore (nunca en AsyncStorage).
 * `aedm.session.token` es también la clave que usará el resto de apps AEDM.
 */
const TOKEN_KEY = "aedm.session.token";

export type SessionStatus = "loading" | "ready";

export interface SessionSnapshot {
  status: SessionStatus;
  token: string | null;
  profile: VerificasoProfile | null;
}

let snapshot: SessionSnapshot = {
  status: "loading",
  token: null,
  profile: null,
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

/** Atajo para componentes que solo necesitan el token. */
export function useSessionToken(): string | null {
  return useSession().token;
}

/** Token actual fuera de React (por ejemplo, antes de abrir un webview). */
export function getSessionToken(): string | null {
  return snapshot.token;
}

async function loadProfile(token: string): Promise<void> {
  try {
    const profile = await whoami(token);
    if (snapshot.token === token) emit({ profile });
  } catch (error) {
    // Solo una sesión realmente inválida borra el token. Un 404 del endpoint
    // (backend antiguo) o un fallo de red no deben echar al usuario.
    if (
      error instanceof VerificasoError &&
      error.status === 401 &&
      snapshot.token === token
    ) {
      await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
      emit({ token: null, profile: null });
    }
  }
}

let restorePromise: Promise<void> | null = null;

async function doRestore(): Promise<void> {
  try {
    const token = await SecureStore.getItemAsync(TOKEN_KEY);
    if (!token) {
      emit({ status: "ready", token: null, profile: null });
      return;
    }
    emit({ status: "ready", token });
    // El perfil no bloquea la UI: la app ya puede abrirse con el token.
    void loadProfile(token);
  } catch {
    emit({ status: "ready", token: null, profile: null });
  }
}

/** Carga el token de SecureStore una sola vez al arrancar. */
export function restoreSession(): Promise<void> {
  restorePromise ??= doRestore();
  return restorePromise;
}

/** Login nativo contra VerificASO y persistencia del token. */
export async function signIn(
  email: string,
  password: string,
): Promise<void> {
  const { token } = await apiLogin(email.trim(), password);
  await SecureStore.setItemAsync(TOKEN_KEY, token);
  emit({ status: "ready", token, profile: null });
  void loadProfile(token);
}

/**
 * Cierra sesión: borra el token de SecureStore y limpia los webviews que
 * estén montados (cookies visibles, storage y caché).
 */
export async function signOut(): Promise<void> {
  emit({ token: null, profile: null });
  await Promise.allSettled([
    SecureStore.deleteItemAsync(TOKEN_KEY),
    clearWebViewCookies(),
  ]);
}
