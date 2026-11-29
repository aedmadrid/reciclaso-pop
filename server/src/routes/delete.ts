import type { FastifyInstance } from "fastify";
import { requireIdentity } from "../auth.js";
import type { AppContext } from "../context.js";
import { errors } from "../errors.js";
import {
  ITEM_SELECT,
  loadPhotosByItem,
  serializeItem,
} from "../items.js";
import type { ItemRow } from "../models.js";
import { isUuid } from "../pagination.js";

type LockedItem = Pick<
  ItemRow,
  "id" | "author_sub" | "status" | "deleted_at"
>;

export async function registerDeleteRoutes(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  const { pool, config } = ctx;

  /** POST /api/items/:id/delete — soft delete solo para el autor. */
  app.post<{ Params: { id: string } }>(
    "/api/items/:id/delete",
    async (request) => {
      const identity = await requireIdentity(request, pool, config);

      if (!isUuid(request.params.id)) throw errors.itemNoEncontrado();

      const client = await pool.connect();
      try {
        await client.query("begin");

        const itemResult = await client.query<LockedItem>(
          `select id, author_sub, status, deleted_at
           from items where id = $1 for update`,
          [request.params.id],
        );
        const item = itemResult.rows[0];
        if (!item || item.status === "borrado") {
          throw errors.itemNoEncontrado();
        }

        if (item.author_sub !== identity.sub) throw errors.noAutorizado();
        if (item.status === "regalado") throw errors.yaRegalado();

        await client.query(
          `update items
           set status = 'borrado', deleted_at = now()
           where id = $1`,
          [item.id],
        );

        const updatedRow = await client.query<ItemRow>(
          `${ITEM_SELECT} where i.id = $1`,
          [item.id],
        );
        const updated = updatedRow.rows[0];
        if (!updated) throw errors.errorInterno();

        const photos = await loadPhotosByItem(client, [item.id]);
        const serialized = serializeItem(
          updated,
          photos.get(item.id) ?? [],
          true,
        );

        await client.query("commit");
        client.release();

        return { item: serialized };
      } catch (error) {
        try {
          await client.query("rollback");
        } catch {
          // conexión ya cerrada
        }
        client.release();
        throw error;
      }
    },
  );
}
