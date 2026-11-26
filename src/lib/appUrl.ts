/**
 * Regla de oro de las URLs de la casa: toda URL `*.aedm.org.es` que se abra
 * dentro de la app lleva `app=1` para que la web esconda sus controles de
 * administración y de cerrar sesión.
 */

const AEDM_HOST_RE =
  /^https?:\/\/(?:[a-z0-9-]+\.)*aedm\.org\.es(?::\d+)?(?:[/?#]|$)/i;
const BARE_AEDM_RE = /^(?:[a-z0-9-]+\.)*aedm\.org\.es(?::\d+)?(?:[/?#]|$)/i;
const APP_PARAM_RE = /[?&]app=1(?:[&#]|$)/;

/** ¿Es una URL http(s) de la casa? */
export function isAedmHttpUrl(url: string): boolean {
  return AEDM_HOST_RE.test(url.trim());
}

/**
 * Añade `app=1` a una URL de `*.aedm.org.es` sin duplicarlo y respetando
 * query y hash. Las URLs ajenas se devuelven intactas.
 */
export function toAppUrl(url: string): string {
  let target = url.trim();

  // La base de datos y los enlaces antiguos a veces vienen sin esquema.
  if (BARE_AEDM_RE.test(target) && !/^https?:\/\//i.test(target)) {
    target = `https://${target}`;
  }

  if (!AEDM_HOST_RE.test(target) || APP_PARAM_RE.test(target)) return target;

  const hashIndex = target.indexOf("#");
  const base = hashIndex >= 0 ? target.slice(0, hashIndex) : target;
  const hash = hashIndex >= 0 ? target.slice(hashIndex) : "";
  const separator = base.includes("?") ? "&" : "?";

  return `${base}${separator}app=1${hash}`;
}

/** Quita `app=1` (por ejemplo, para compartir la URL canónica). */
export function stripAppParam(raw: string): string {
  const hashIndex = raw.indexOf("#");
  const base = hashIndex >= 0 ? raw.slice(0, hashIndex) : raw;
  const hash = hashIndex >= 0 ? raw.slice(hashIndex) : "";
  const queryIndex = base.indexOf("?");
  if (queryIndex < 0) return raw;

  const path = base.slice(0, queryIndex);
  const params = base
    .slice(queryIndex + 1)
    .split("&")
    .filter((param) => param.length > 0 && param !== "app=1");

  return `${path}${params.length > 0 ? `?${params.join("&")}` : ""}${hash}`;
}
