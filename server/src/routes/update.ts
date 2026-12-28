import type { FastifyInstance } from "fastify";
import { requireIdentity } from "../auth.js";
import type { AppContext } from "../context.js";
import { errors } from "../errors.js";
import { ITEM_SELECT, loadPhotosByItem, serializeItem } from "../items.js";
import type { ItemRow } from "../models.js";
import { isUuid } from "../pagination.js";
import { textLength } from "../validation.js";

type LockedItem = Pick<
  ItemRow,
  "id" | "author_sub" | "status" | "deleted_at"
>;

/**
 * POST /api/items/:id/update — editar título y descripción, solo el autor.
 * Las fotos se mantienen como están.
 */
export async function registerUpdateRoutes(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  const { pool, config } = ctx;

  app.post<{
    Params: { id: string };
    Body: { title?: unknown; description?: unknown };
  }>("/api/items/:id/update", async (request) => {
    const identity = await requireIdentity(request, pool, config);

    if (!isUuid(request.params.id)) throw errors.itemNoEncontrado();

    const title =
      typeof request.body?.title === "string" ? request.body.title.trim() : "";
    const description =
      typeof request.body?.description === "string"
        ? request.body.description.trim()
        : "";

    if (textLength(title) < 3 || textLength(title) > 80) {
      throw errors.tituloInvalido();
    }
    if (textLength(description) < 3 || textLength(description) > 600) {
      throw errors.descripcionInvalida();
    }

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
        `update items set title = $1, description = $2 where id = $3`,
        [title, description, item.id],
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
  });
}
