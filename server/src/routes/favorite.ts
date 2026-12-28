import { createHash } from "node:crypto";
import type { FastifyInstance } from "fastify";
import { resolveIdentity } from "../auth.js";
import type { AppContext } from "../context.js";
import { errors } from "../errors.js";
import { isUuid } from "../pagination.js";

function shortHash(value: string): string {
  return createHash("sha256").update(value).digest("hex").slice(0, 24);
}

/**
 * POST /api/items/:id/favorite — registra o quita un favorito para contar favs.
 */
export async function registerFavoriteRoutes(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  const { pool, config } = ctx;

  app.post<{ Params: { id: string } }>(
    "/api/items/:id/favorite",
    async (request) => {
      if (!isUuid(request.params.id)) throw errors.itemNoEncontrado();

      const body = (request.body ?? {}) as {
        favorite?: unknown;
        client_id?: unknown;
      };
      const favorite = body.favorite !== false;

      const identity = await resolveIdentity(request, pool, config);
      let userKey: string;
      if (identity) {
        userKey = `u:${identity.sub}`;
      } else if (
        typeof body.client_id === "string" &&
        body.client_id.trim().length > 0
      ) {
        userKey = `anon:${shortHash(body.client_id.trim())}`;
      } else {
        const ua =
          typeof request.headers["user-agent"] === "string"
            ? request.headers["user-agent"]
            : "";
        userKey = `ip:${shortHash(`${request.ip}|${ua}`)}`;
      }

      const itemCheck = await pool.query<{ status: string }>(
        "select status from items where id = $1",
        [request.params.id],
      );
      const item = itemCheck.rows[0];
      if (!item || item.status === "borrado") {
        throw errors.itemNoEncontrado();
      }

      if (favorite) {
        await pool.query(
          `insert into item_favorites (item_id, user_key)
           values ($1, $2)
           on conflict do nothing`,
          [request.params.id, userKey],
        );
      } else {
        await pool.query(
          `delete from item_favorites where item_id = $1 and user_key = $2`,
          [request.params.id, userKey],
        );
      }

      const countRes = await pool.query<{ count: number }>(
        "select count(*)::int as count from item_favorites where item_id = $1",
        [request.params.id],
      );
      return {
        favorites_count: Number(countRes.rows[0]?.count ?? 0),
      };
    },
  );
}
