import { createHash } from "node:crypto";
import type { FastifyInstance, FastifyRequest } from "fastify";
import { resolveIdentity } from "../auth.js";
import type { AppContext } from "../context.js";
import { errors } from "../errors.js";
import {
  countReports,
  getItemDetail,
  ITEM_SELECT,
  loadItemStats,
  loadPhotosByItem,
  recordItemView,
  serializeItem,
} from "../items.js";
import type { ItemRow } from "../models.js";
import { decodeCursor, encodeCursor, parseLimit } from "../pagination.js";

function queryString(request: FastifyRequest, key: string): string | undefined {
  const query = request.query as Record<string, unknown> | undefined;
  const raw = query?.[key];
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw) && typeof raw[0] === "string") return raw[0];
  return undefined;
}

export async function registerFeedRoutes(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  const { pool, config } = ctx;

  /**
   * Feed público. Sin sesión `author` es null y se decide aquí, en el
   * servidor: nunca se manda el sub ni el username del autor.
   */
  app.get("/api/feed", async (request) => {
    const rawCursor = queryString(request, "cursor");
    const cursor = rawCursor !== undefined ? decodeCursor(rawCursor) : null;
    if (rawCursor !== undefined && cursor === null) {
      throw errors.cursorInvalido();
    }

    const limit = parseLimit(queryString(request, "limit"));
    const identity = await resolveIdentity(request, pool, config);
    const includeAuthor = identity !== null;

    const result = await pool.query<ItemRow>(
      `${ITEM_SELECT}
       where i.status <> 'borrado'
         and (
           $1::timestamptz is null
           or (i.created_at, i.id) < ($1::timestamptz, $2::uuid)
         )
       order by i.created_at desc, i.id desc
       limit $3`,
      [cursor?.createdAt ?? null, cursor?.id ?? null, limit + 1],
    );

    const hasMore = result.rows.length > limit;
    const page = hasMore ? result.rows.slice(0, limit) : result.rows;
    const last = page[page.length - 1];

    const ids = page.map((row) => row.id);
    const [photos, stats] = await Promise.all([
      loadPhotosByItem(pool, ids),
      loadItemStats(pool, ids),
    ]);

    return {
      items: page.map((row) =>
        serializeItem(
          row,
          photos.get(row.id) ?? [],
          includeAuthor,
          undefined,
          stats.get(row.id),
        ),
      ),
      nextCursor:
        hasMore && last ? encodeCursor(last.created_at, last.id) : null,
    };
  });

  /** Misma forma que el feed, con `author` según la sesión. */
  app.get<{ Params: { id: string } }>(
    "/api/items/:id",
    async (request) => {
      const identity = await resolveIdentity(request, pool, config);
      const ua =
        typeof request.headers["user-agent"] === "string"
          ? request.headers["user-agent"]
          : "";
      const viewerKey = identity
        ? `u:${identity.sub}`
        : `ip:${createHash("sha256").update(`${request.ip}|${ua}`).digest("hex").slice(0, 24)}`;
      await recordItemView(pool, request.params.id, viewerKey).catch(
        () => undefined,
      );
      const item = await getItemDetail(pool, request.params.id, identity !== null);
      if (!item) throw errors.itemNoEncontrado();
      if (identity?.is_admin) {
        return { ...item, reports_count: await countReports(pool, item.id) };
      }
      return item;
    },
  );
}
