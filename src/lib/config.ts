/**
 * Configuración pública de la app web.
 *
 * En web la API vive en el mismo origen (`/api`), así que normalmente no hace
 * falta configurar nada. `EXPO_PUBLIC_API_URL` queda como escape para entornos
 * que sirvan la API en otro origen.
 */
export const API_URL = process.env.EXPO_PUBLIC_API_URL?.trim() || "";

/** Base pública de VerificASO para el OAuth con PKCE (sin barra final). */
export const VERIFICASO_URL = (
  process.env.EXPO_PUBLIC_VERIFICASO_URL?.trim() ||
  "https://verificaso.aedm.org.es"
).replace(/\/+$/, "");
