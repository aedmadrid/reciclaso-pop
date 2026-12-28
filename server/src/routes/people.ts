import type { FastifyInstance } from "fastify";
import {
  getUserByUsername,
  readBearerToken,
  requireIdentity,
  sha256Hex,
} from "../auth.js";
import type { AppContext } from "../context.js";
import { errors } from "../errors.js";
import { listItemsByAuthor } from "../items.js";
import { normalizeUsername } from "../validation.js";
import { fetchMyKarma, fetchPublicKarma } from "../verificaso.js";
import { localKarmaByUsername, localKarmaForSub } from "../localKarma.js";

export async function registerPeopleRoutes(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  const { pool, config } = ctx;

  /**
   * GET /api/people?q=... — búsqueda de personas para entregar un reciclaje.
   * Requiere sesión. Búsqueda parcial (no coincidencia exacta).
   */
  app.get<{ Querystring: { q?: string } }>(
    "/api/people",
    async (request) => {
      await requireIdentity(request, pool, config);
      const q = String(request.query.q ?? "")
        .trim()
        .replace(/^@+/, "")
        .toLowerCase();
      if (q.length < 1) return { users: [] };
      const like = `%${q.replace(/[%_]/g, "\\$&")}%`;
      const result = await pool.query<{
        username: string;
        display_name: string | null;
        avatar_url: string | null;
      }>(
        `select username, display_name, avatar_url
           from users
          where username is not null and btrim(username) <> ''
            and (lower(username) like $1 escape '\\' or lower(coalesce(display_name, '')) like $1 escape '\\')
          order by (lower(username) = $2) desc,
                   (lower(username) like $3 escape '\\') desc,
                   lower(username) asc
          limit 20`,
        [like, q, `${q.replace(/[%_]/g, "\\$&")}%`],
      );
      return { users: result.rows };
    },
  );

  /** GET /api/me — identidad de VerificASO + su karma + mis materiales. */
  app.get("/api/me", async (request) => {
    const identity = await requireIdentity(request, pool, config);
    const rawToken = readBearerToken(request);
    if (!rawToken) throw errors.sinSesion();

    const karma = config.localKarma
      ? await localKarmaForSub(pool, identity.sub)
      : await fetchMyKarma(config, sha256Hex(rawToken));
    const items = await listItemsByAuthor(pool, identity.sub, true);

    return {
      sub: identity.sub,
      username: identity.username,
      display_name: identity.display_name,
      avatar_url: identity.avatar_url,
      is_admin: identity.is_admin === true,
      karma,
      items,
      myItems: items,
    };
  });

  /**
   * GET /api/people/:username — perfil de una persona. Requiere sesión de
   * VerificASO: sin ella no se puede ver ni el perfil ni sus reciclajes.
   */
  app.get<{ Params: { username: string } }>(
    "/api/people/:username",
    async (request) => {
      const identity = await requireIdentity(request, pool, config);
      const username = normalizeUsername(request.params.username);
      if (!username) throw errors.personaNoEncontrada();

      let publicKarma:
        | {
            user_id: string;
            username: string | null;
            initial: number;
            given: number;
            received: number;
            total: number;
          }
        | null;
      if (config.localKarma) {
        const localKarma = await localKarmaByUsername(pool, username);
        publicKarma = localKarma
          ? {
              user_id: localKarma.user_id,
              username: localKarma.username,
              ...localKarma.karma,
            }
          : null;
      } else {
        publicKarma = await fetchPublicKarma(config, username);
      }
      if (!publicKarma) throw errors.personaNoEncontrada();

      const local = await getUserByUsername(pool, username);
      const items = await listItemsByAuthor(pool, publicKarma.user_id, true);

      return {
        username: publicKarma.username ?? username,
        karma: {
          initial: publicKarma.initial,
          given: publicKarma.given,
          received: publicKarma.received,
          total: publicKarma.total,
        },
        items,
        isMe: identity.sub === publicKarma.user_id,
        // El nombre y el avatar salen del directorio local (caché de
        // userinfo); el karma siempre de VerificASO.
        display_name: local?.display_name ?? null,
        avatar_url: local?.avatar_url ?? null,
      };
    },
  );
}
