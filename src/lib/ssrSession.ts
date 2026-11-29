import { requestHeaders } from "expo-server";

/**
 * Datos mínimos de la sesión que el servidor ya ha resuelto antes de renderizar
 * el HTML. Llegan por la cabecera interna `x-rso-session` (base64url) y, en el
 * cliente, por `window.__RSO_SESSION__`, inyectado desde `+html.tsx`.
 *
 * Esto permite que el primer HTML incluya el `@usuario` cuando hay sesión y la
 * tarjeta de entrada cuando no la hay, sin una página prerenderizada.
 */
export interface InitialSession {
  sub: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
}

let clientCache: InitialSession | null | undefined;

function decodeBase64Url(value: string): string {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function parseSession(value: string | null | undefined): InitialSession | null {
  if (!value) return null;

  try {
    const parsed = JSON.parse(decodeBase64Url(value)) as unknown;
    if (typeof parsed !== "object" || parsed === null) return null;
    const record = parsed as Record<string, unknown>;
    if (typeof record.sub !== "string" || record.sub.length === 0) return null;

    return {
      sub: record.sub,
      username:
        typeof record.username === "string" ? record.username : null,
      display_name:
        typeof record.display_name === "string" ? record.display_name : null,
      avatar_url:
        typeof record.avatar_url === "string" ? record.avatar_url : null,
    };
  } catch {
    return null;
  }
}

function serverSession(): InitialSession | null {
  try {
    return parseSession(requestHeaders().get("x-rso-session"));
  } catch {
    return null;
  }
}

/** Sesión de la primera renderización (servidor o hidratación en cliente). */
export function getInitialSession(): InitialSession | null {
  if (typeof window === "undefined") {
    // El servidor atiende varias peticiones con el mismo módulo: nunca se
    // cachea aquí para no filtrar la sesión de una petición a otra.
    return serverSession();
  }

  if (clientCache === undefined) {
    const raw = (window as unknown as { __RSO_SESSION__?: string })
      .__RSO_SESSION__;
    clientCache = parseSession(raw);
  }

  return clientCache;
}
