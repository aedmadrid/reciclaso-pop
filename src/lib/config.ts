/**
 * Configuración pública de la app.
 *
 * Expo sustituye `process.env.EXPO_PUBLIC_*` en tiempo de build. El valor por
 * defecto está también documentado en `.env.example` y en `app.json`
 * (`expo.extra.verificasoUrl`).
 */
export const VERIFICASO_URL = (
  process.env.EXPO_PUBLIC_VERIFICASO_URL?.trim() ||
  "https://verificaso.aedm.org.es"
).replace(/\/+$/, "");
