import { createHash } from "node:crypto";
import type { FastifyRequest } from "fastify";
import type { AppConfig } from "./config.js";
import type { DbPool } from "./db.js";
import { errors } from "./errors.js";
import type { UserRow } from "./models.js";
import { normalizeUsername } from "./validation.js";
import { fetchIdentityFromToken, fetchIsAdmin } from "./verificaso.js";

export interface VerificasoIdentity {
  sub: string;
  username: string | null;
  display_name: string | null;
  avatar_url: string | null;
  is_admin: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim().length > 0
    ? value.trim()
    : null;
}

/** Añade `?format=png` al avatar de VerificASO (si no lo trae ya). */
function normalizeAvatar(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "http:" && url.protocol !== "https:") return value;
    if (!url.searchParams.has("format")) url.searchParams.set("format", "png");
    return url.toString();
  } catch {
    return value;
  }
}

/**
 * Normaliza `/api/oauth/userinfo`. Algunas instalaciones envuelven el perfil
 * en `{ user: … }` o `{ data: … }`.
 */
export function normalizeIdentity(payload: unknown): VerificasoIdentity | null {
  if (!isRecord(payload)) return null;

  const record =
    isRecord(payload.user) && payload.user
      ? payload.user
      : isRecord(payload.data) && payload.data
        ? payload.data
        : payload;

  const rawSub = record.sub ?? record.user_id ?? record.id;
  const sub =
    typeof rawSub === "string"
      ? rawSub.trim()
      : typeof rawSub === "number" && Number.isFinite(rawSub)
        ? String(rawSub)
        : null;
  if (!sub) return null;

  const rawUsername = asString(record.username ?? record.preferred_username);
  const username = rawUsername ? normalizeUsername(rawUsername) || null : null;

  const fullName = [asString(record.nombre), asString(record.apellido)]
    .filter((part): part is string => Boolean(part))
    .join(" ")
    .trim();
  const displayName =
    fullName || asString(record.display_name ?? record.name ?? record.full_name);
  const avatarUrl = normalizeAvatar(
    asString(record.avatar_url ?? record.picture ?? record.avatar),
  );

  return {
    sub,
    username,
    display_name: displayName,
    avatar_url: avatarUrl,
    is_admin: record.is_admin === true,
  };
}

/** `Authorization: Bearer <access_token de VerificASO>` o null. */
export function readBearerToken(request: FastifyRequest): string | null {
  const header = request.headers.authorization;
  if (typeof header !== "string") return null;
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  const token = match?.[1]?.trim();
  return token ? token : null;
}

/**
 * Valida el Bearer contra VerificASO. Es la única credencial: aquí no hay
 * sesiones, ni cookies, ni tokens propios. Devuelve null si no vale.
 */
export async function validateVerificasoToken(
  config: AppConfig,
  token: string,
  logger?: { warn: (obj: unknown, message?: string) => void },
): Promise<VerificasoIdentity | null> {
  if (token.length < 8 || token.length > 4096) return null;

  let response: Response;
  try {
    response = await fetch(`${config.verificasoUrl}/api/oauth/userinfo`, {
      method: "GET",
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
      signal: AbortSignal.timeout(8_000),
    });
  } catch (error) {
    logger?.warn({ err: error }, "VerificASO no responde para validar el token");
    return null;
  }

  if (!response.ok) return null;

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    return null;
  }

  return normalizeIdentity(payload);
}

/**
 * Guarda o refresca la fila de directorio de este usuario. No es login: es
 * solo para poder resolver `@usuario` y pintar autores y karma.
 */
export async function ensureUser(
  pool: DbPool,
  identity: VerificasoIdentity,
): Promise<UserRow> {
  const result = await pool.query<UserRow>(
    `insert into users (sub, username, display_name, avatar_url)
     values ($1, $2, $3, $4)
     on conflict (sub) do update set
       username     = coalesce(excluded.username, users.username),
       display_name = coalesce(excluded.display_name, users.display_name),
       avatar_url   = coalesce(excluded.avatar_url, users.avatar_url),
       updated_at   = now()
     returning *`,
    [
      identity.sub,
      identity.username,
      identity.display_name,
      identity.avatar_url,
    ],
  );
  const row = result.rows[0];
  if (!row) throw new Error("El upsert de users no devolvió fila");
  return row;
}

/** Identidad de la petición o null (anónimo). Valida y cachea en `users`. */
export async function resolveIdentity(
  request: FastifyRequest,
  pool: DbPool,
  config: AppConfig,
): Promise<VerificasoIdentity | null> {
  const token = readBearerToken(request);
  if (!token) return null;

  const identity = await validateVerificasoToken(
    config,
    token,
    request.log,
  );
  if (!identity) return null;

  // El userinfo actual no incluye `is_admin` con estos scopes; se consulta la
  // RPC de VerificASO con el hash del token. Si falla, la identidad sigue
  // valiendo pero sin permisos de administración.
  // El token de ASO.app puede no traer scope `profile.username`: se completa
  // la identidad desde VerificASO con el hash del token.
  if ((!identity.username || !identity.display_name) && config.verificasoAnonKey) {
    try {
      const full = await fetchIdentityFromToken(config, sha256Hex(token));
      if (full) {
        if (!identity.username) identity.username = full.username;
        if (!identity.display_name) identity.display_name = full.display_name;
      }
    } catch (error) {
      request.log.warn({ err: error }, "No se pudo completar la identidad");
    }
  }

  if (!identity.is_admin && config.verificasoAnonKey) {
    try {
      identity.is_admin = await fetchIsAdmin(config, sha256Hex(token));
    } catch (error) {
      request.log.warn({ err: error }, "No se pudo comprobar si es admin");
    }
  }

  // El directorio se refresca en cada petición autenticada; si falla, la
  // identidad validada sigue valiendo.
  try {
    await ensureUser(pool, identity);
  } catch (error) {
    request.log.warn({ err: error }, "No se pudo refrescar el directorio");
  }

  return identity;
}

/** Identidad obligatoria: 401 legible si no hay Bearer válido. */
export async function requireIdentity(
  request: FastifyRequest,
  pool: DbPool,
  config: AppConfig,
): Promise<VerificasoIdentity> {
  const identity = await resolveIdentity(request, pool, config);
  if (!identity) throw errors.sinSesion();
  return identity;
}

/** Fila de directorio por `sub`. */
export async function getUserBySub(
  pool: DbPool,
  sub: string,
): Promise<UserRow | null> {
  const result = await pool.query<UserRow>(
    "select * from users where sub = $1",
    [sub],
  );
  return result.rows[0] ?? null;
}

/** Fila de directorio por `@usuario` (sin distinguir mayúsculas). */
export async function getUserByUsername(
  pool: DbPool,
  username: string,
): Promise<UserRow | null> {
  const result = await pool.query<UserRow>(
    "select * from users where lower(username) = lower($1)",
    [username],
  );
  return result.rows[0] ?? null;
}

/** sha256 hex: el hash del Bearer es la credencial ante VerificASO. */
export function sha256Hex(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}
