import type { FastifyInstance } from "fastify";
import {
  getUserByUsername,
  readBearerToken,
  requireIdentity,
  resolveIdentity,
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
   * GET /api/people/:username — perfil público. El karma se lee de VerificASO;
   * sin sesión no se expone ni avatar ni nombre: solo username, karma e items.
   */
  app.get<{ Params: { username: string } }>(
    "/api/people/:username",
    async (request) => {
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
      const identity = await resolveIdentity(request, pool, config);
      const items = await listItemsByAuthor(
        pool,
        publicKarma.user_id,
        identity !== null,
      );

      const payload: Record<string, unknown> = {
        username: publicKarma.username ?? username,
        karma: {
          initial: publicKarma.initial,
          given: publicKarma.given,
          received: publicKarma.received,
          total: publicKarma.total,
        },
        items,
        isMe: identity?.sub === publicKarma.user_id,
      };

      // El nombre y el avatar salen del directorio local (caché de userinfo);
      // el karma siempre de VerificASO.
      if (identity) {
        payload.display_name = local?.display_name ?? null;
        payload.avatar_url = local?.avatar_url ?? null;
      }

      return payload;
    },
  );
}
