import path from "node:path";

/** Versión que se publica en GET /api/health. */
export const APP_VERSION = process.env.APP_VERSION?.trim() || "1.0.0";

export interface AppConfig {
  databaseUrl: string;
  verificasoUrl: string;
  publicOrigin: string;
  photosDir: string;
  webDistDir: string;
  nodeEnv: string;
  port: number;
  appVersion: string;
  oauthClientId: string;
  oauthClientSecret: string;
  verificasoSupabaseUrl: string;
  verificasoAnonKey: string;
  localKarma: boolean;
}

function positiveInt(raw: string | undefined, fallback: number): number {
  const value = Number.parseInt(raw ?? "", 10);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function trimSlash(value: string): string {
  return value.replace(/\/+$/, "");
}

/**
 * Configuración leída de entorno. No lanza al importar: el arranque decide
 * qué hacer si falta DATABASE_URL.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const port = positiveInt(env.PORT, 3000);
  const publicOrigin = trimSlash(env.PUBLIC_ORIGIN?.trim() || `http://localhost:${port}`);

  return {
    databaseUrl: env.DATABASE_URL?.trim() || "",
    verificasoUrl: trimSlash(
      env.VERIFICASO_URL?.trim() || "https://verificaso.aedm.org.es",
    ),
    publicOrigin,
    photosDir:
      env.PHOTOS_DIR?.trim() || path.resolve(process.cwd(), "data/photos"),
    webDistDir:
      env.WEB_DIST?.trim() || path.resolve(process.cwd(), "dist"),
    nodeEnv: env.NODE_ENV?.trim() || "development",
    oauthClientId: env.OAUTH_CLIENT_ID?.trim() || "",
    oauthClientSecret: env.OAUTH_CLIENT_SECRET?.trim() || "",
    port,
    appVersion: env.APP_VERSION?.trim() || APP_VERSION,
    verificasoSupabaseUrl:
      trimSlash(
        env.VERIFICASO_SUPABASE_URL?.trim() ||
          "https://ibvlczkyeazkrgohlprm.supabase.co",
      ),
    verificasoAnonKey: env.VERIFICASO_ANON_KEY?.trim() || "",
    localKarma: env.LOCAL_KARMA?.trim() === "1",
  };
}
