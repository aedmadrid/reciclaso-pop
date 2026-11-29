/**
 * Token de VerificASO en el navegador.
 *
 * Es un OAuth público con PKCE: el `access_token` vive en `localStorage` y
 * viaja como `Authorization: Bearer` en cada llamada a la API. No hay cookies
 * de sesión ni token en el servidor.
 */
export const TOKEN_KEY = "rso_token";

function hasWindow(): boolean {
  return typeof window !== "undefined";
}

export function readToken(): string {
  if (!hasWindow()) return "";
  try {
    return localStorage.getItem(TOKEN_KEY) ?? "";
  } catch {
    return "";
  }
}

export function writeToken(token: string): void {
  if (!hasWindow()) return;
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    /* almacenamiento bloqueado: la app sigue en anónimo */
  }
}

export function clearToken(): void {
  if (!hasWindow()) return;
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* noop */
  }
}
