/**
 * Cliente del karma guardado en VerificASO (Supabase PostgREST, RPCs públicas).
 *
 * El karma NO vive en la BD del VPS: vive en VerificASO (`reciclaso_karma` +
 * `reciclaso_karma_ledger`, ver `docs/verificaso-karma.sql`). Aquí solo se
 * llaman las RPCs con la `anon key` (pública por diseño) y el hash del Bearer
 * como credencial, igual que `app_horario_get/save`.
 */
import type { AppConfig } from "./config.js";
import { errors } from "./errors.js";
import type { Karma } from "./karma.js";
import { karmaFromCounts, KARMA_INITIAL } from "./karma.js";

export interface PublicKarma extends Karma {
  user_id: string;
  username: string | null;
}

export interface TopKarmaEntry extends Karma {
  username: string;
}

export type GiftResult =
  | { ok: true; moved: boolean; giver: Karma; receiver: { user_id: string; username: string | null } }
  | { ok: false; code: "receptor_desconocido" | "receptor_invalido" | "autoregalo" };

function supabaseHeaders(config: AppConfig): Record<string, string> {
  return {
    apikey: config.verificasoAnonKey,
    Authorization: `Bearer ${config.verificasoAnonKey}`,
    "Content-Type": "application/json",
    Accept: "application/json",
  };
}

async function callRpc<T>(
  config: AppConfig,
  fn: string,
  body: Record<string, unknown>,
): Promise<T | null> {
  if (!config.verificasoAnonKey) throw errors.karmaNoDisponible();

  let response: Response;
  try {
    response = await fetch(
      `${config.verificasoSupabaseUrl}/rest/v1/rpc/${fn}`,
      {
        method: "POST",
        headers: supabaseHeaders(config),
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      },
    );
  } catch {
    throw errors.karmaNoDisponible();
  }

  if (!response.ok) throw errors.karmaNoDisponible();

  try {
    return (await response.json()) as T;
  } catch {
    throw errors.karmaNoDisponible();
  }
}

/** Identidad (username y nombre completo) desde el hash del token. */
export async function fetchIdentityFromToken(
  config: AppConfig,
  tokenHash: string,
): Promise<{
  sub: string;
  username: string | null;
  display_name: string | null;
} | null> {
  const data = await callRpc<{
    sub?: unknown;
    username?: unknown;
    display_name?: unknown;
  } | null>(config, "app_reciclaso_identity", { p_token_hash: tokenHash });
  if (!data || typeof data.sub !== "string") return null;
  return {
    sub: data.sub,
    username: typeof data.username === "string" ? data.username : null,
    display_name:
      typeof data.display_name === "string" ? data.display_name : null,
  };
}

/** ¿El token pertenece a un admin de VerificASO? */
export async function fetchIsAdmin(
  config: AppConfig,
  tokenHash: string,
): Promise<boolean> {
  const data = await callRpc<boolean>(config, "app_reciclaso_is_admin", {
    p_token_hash: tokenHash,
  });
  return data === true;
}

/** Ranking público: usuarios con más karma (RPC `app_reciclaso_karma_top`). */
export async function fetchTopKarma(
  config: AppConfig,
  limit = 20,
): Promise<TopKarmaEntry[]> {
  const data = await callRpc<
    Array<{ username?: unknown; given?: unknown; received?: unknown }>
  >(config, "app_reciclaso_karma_top", { p_limit: limit });
  if (!Array.isArray(data)) return [];
  const users: TopKarmaEntry[] = [];
  for (const row of data) {
    if (typeof row?.username !== "string" || !row.username.trim()) continue;
    users.push({
      username: row.username.trim(),
      ...karmaFromCounts(Number(row.given ?? 0), Number(row.received ?? 0)),
    });
  }
  return users;
}

/** Karma propio: el hash del Bearer ES la credencial. */
export async function fetchMyKarma(
  config: AppConfig,
  tokenHash: string,
): Promise<Karma> {
  const data = await callRpc<{ given: number; received: number } | null>(
    config,
    "app_reciclaso_karma_get",
    { p_token_hash: tokenHash },
  );
  if (!data) throw errors.sinSesion();
  return karmaFromCounts(Number(data.given ?? 0), Number(data.received ?? 0));
}

/** Karma público por @usuario (sin sesión). Null si no existe. */
export async function fetchPublicKarma(
  config: AppConfig,
  username: string,
): Promise<PublicKarma | null> {
  const data = await callRpc<{
    user_id: string;
    username: string | null;
    given: number;
    received: number;
  } | null>(config, "app_reciclaso_karma_public", { p_username: username });
  if (!data) return null;
  return {
    user_id: data.user_id,
    username: data.username,
    ...karmaFromCounts(Number(data.given ?? 0), Number(data.received ?? 0)),
  };
}

/**
 * Mueve el karma del regalo en VerificASO. Idempotente por item: si el item ya
 * movió karma, devuelve `moved: false` con los contadores actuales.
 */
export async function moveGiftKarma(
  config: AppConfig,
  tokenHash: string,
  itemId: string,
  receiver: string,
): Promise<GiftResult> {
  const data = await callRpc<{
    moved?: boolean;
    error?: string;
    giver?: { given: number; received: number };
    receiver?: { user_id: string; username: string | null };
  } | null>(config, "app_reciclaso_gift", {
    p_token_hash: tokenHash,
    p_item_id: itemId,
    p_receiver: receiver,
  });

  if (!data) throw errors.sinSesion();
  if (data.error === "receptor_desconocido") return { ok: false, code: "receptor_desconocido" };
  if (data.error === "receptor_invalido") return { ok: false, code: "receptor_invalido" };
  if (data.error === "autoregalo") return { ok: false, code: "autoregalo" };
  if (!data.giver || !data.receiver) throw errors.karmaNoDisponible();

  const giver: Karma = {
    initial: KARMA_INITIAL,
    given: Number(data.giver.given ?? 0),
    received: Number(data.giver.received ?? 0),
    total:
      KARMA_INITIAL +
      Number(data.giver.given ?? 0) -
      Number(data.giver.received ?? 0),
  };
  return {
    ok: true,
    moved: data.moved !== false,
    giver,
    receiver: data.receiver,
  };
}
