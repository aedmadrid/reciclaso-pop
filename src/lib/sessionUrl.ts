import { toAppUrl } from "./appUrl.ts";
import { VERIFICASO_URL } from "./config.ts";

// Regex en vez de `new URL()`: el polyfill de URL de React Native es
// incompleto y aquí solo necesitamos distinguir hosts.
const PROD_VERIFICASO_RE =
  /^https?:\/\/verificaso\.aedm\.org\.es(?::\d+)?(?=[/?#]|$)/i;
const VOTASO_RE = /^https?:\/\/votaso\.aedm\.org\.es(?::\d+)?(?=[/?#]|$)/i;
const AEDM_RE =
  /^https?:\/\/(?:[a-z0-9-]+\.)*aedm\.org\.es(?::\d+)?(?=[/?#]|$)/i;
const APP_TOKEN_RE = /[?&]app_token=/;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Permite apuntar VerificASO a un entorno local con EXPO_PUBLIC_VERIFICASO_URL.
const CONFIGURED_VERIFICASO_RE = new RegExp(
  `^${escapeRegExp(VERIFICASO_URL)}(?=[/?#]|$)`,
  "i",
);

function verificasoMatch(url: string): RegExpExecArray | null {
  return (
    CONFIGURED_VERIFICASO_RE.exec(url) ?? PROD_VERIFICASO_RE.exec(url)
  );
}

/**
 * Path (con query, sin hash) de una URL de VerificASO, o null si no lo es.
 * `/notas?filtro=1#top` → `/notas?filtro=1`.
 */
export function verificasoPath(url: string): string | null {
  const target = url.trim();
  const match = verificasoMatch(target);
  if (!match) return null;

  const rest = target.slice(match[0].length).split("#")[0] ?? "";
  if (!rest) return "/";
  return rest.startsWith("/") ? rest : `/${rest}`;
}

export function isVotasoUrl(url: string): boolean {
  return VOTASO_RE.test(url.trim());
}

/** ¿Es una web de la casa (se abre en el webview, no en el navegador)? */
export function isAedmUrl(url: string): boolean {
  return AEDM_RE.test(url.trim()) || verificasoPath(url) !== null;
}

export interface SessionTarget {
  /** URL lista para cargar en un webview interno. */
  url: string;
  /** Ruta de VerificASO que hay que abrir después de iniciar sesión. */
  pendingPath?: string;
  /** El destino necesita sesión y no hay token: hay que pedirla en nativo. */
  needsLogin: boolean;
}

function addQuery(raw: string, query: string): string {
  const hashIndex = raw.indexOf("#");
  const base = hashIndex >= 0 ? raw.slice(0, hashIndex) : raw;
  const hash = hashIndex >= 0 ? raw.slice(hashIndex) : "";
  const separator = base.includes("?") ? "&" : "?";
  return `${base}${separator}${query}${hash}`;
}

/**
 * URL de un webview INTERNO con la sesión de la app ya aplicada.
 *
 * El webview es un cliente anónimo: no comparte las cookies del navegador,
 * así que cada dominio de la casa tiene su puerta de entrada:
 *
 *  - VerificASO → `/app/enter?token=…&next=…` (deja la cookie de sesión).
 *  - VotaSO    → `?app=1&app_token=…`         (lo valida contra userinfo).
 *  - resto AEDM → `?app=1`                    (contenido público).
 *  - ajenos     → se devuelven intactos; el llamador los abre con
 *                 `Linking.openURL` (nunca en webview).
 */
export function sessionUrl(raw: string, token: string | null): SessionTarget {
  const target = raw.trim();

  const path = verificasoPath(target);
  if (path !== null) {
    // Ya viene del puente: no volver a envolverlo (bucle de redirecciones).
    if (path.startsWith("/app/enter")) {
      return { url: target, needsLogin: false };
    }
    if (!token) {
      return { url: target, needsLogin: true, pendingPath: path };
    }
    return {
      url: `${VERIFICASO_URL}/app/enter?token=${encodeURIComponent(token)}&next=${encodeURIComponent(path)}`,
      needsLogin: false,
    };
  }

  // VotaSO ya puede traer el token puesto por quien construyó el enlace.
  if (isVotasoUrl(target)) {
    if (APP_TOKEN_RE.test(target)) {
      return { url: toAppUrl(target), needsLogin: false };
    }
    if (!token) {
      return { url: target, needsLogin: true };
    }
    return {
      url: addQuery(
        toAppUrl(target),
        `app_token=${encodeURIComponent(token)}`,
      ),
      needsLogin: false,
    };
  }

  return { url: toAppUrl(target), needsLogin: false };
}
