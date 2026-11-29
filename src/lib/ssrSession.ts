/**
 * Sesión inicial de la primera renderización.
 *
 * El servidor ya no inyecta sesión: el token de VerificASO vive en el
 * `localStorage` del navegador y el HTML se renderiza siempre en anónimo. El
 * cliente resuelve `/api/me` al hidratar (`restoreSession`).
 */
export interface InitialSession {
  sub: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

/** Siempre null: ni el servidor ni el cliente tienen sesión en el primer render. */
export function getInitialSession(): InitialSession | null {
  return null;
}
