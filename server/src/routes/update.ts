import type { FastifyInstance } from "fastify";
import { requireIdentity } from "../auth.js";
import type { AppContext } from "../context.js";
import { AppError, errors } from "../errors.js";
import { ITEM_SELECT, loadPhotosByItem, serializeItem } from "../items.js";
import type { ItemRow } from "../models.js";
import { isUuid } from "../pagination.js";
import {
  processPhoto,
  removePhotoFile,
  storePhoto,
  type ProcessedPhoto,
  type StoredPhoto,
} from "../photos.js";
import { textLength } from "../validation.js";

type LockedItem = Pick<ItemRow, "id" | "author_sub" | "status" | "deleted_at">;

function mapMultipartError(error: unknown): AppError | null {
  const code = (error as { code?: string }).code;
  switch (code) {
    case "FST_REQ_FILE_TOO_LARGE":
      return errors.fotoDemasiadoGrande();
    case "FST_FILES_LIMIT":
      return errors.fotosInvalidas();
    case "FST_PARTS_LIMIT":
    case "FST_FIELDS_LIMIT":
    case "FST_REQ_FIELD_TOO_LARGE":
    case "FST_INVALID_MULTIPART_CONTENT_TYPE":
      return errors.peticionInvalida();
    default:
      return null;
  }
}

/**
 * POST /api/items/:id/update — editar título/descr. y, opcionalmente, fotos.
 * Solo el autor. Si se envían fotos (multipart), reemplazan a las anteriores.
 * Si no se envían fotos (o JSON), se mantienen.
 */
export async function registerUpdateRoutes(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  const { pool, config } = ctx;

  app.post<{ Params: { id: string } }>(
    "/api/items/:id/update",
    async (request) => {
      const identity = await requireIdentity(request, pool, config);
      if (!isUuid(request.params.id)) throw errors.itemNoEncontrado();

      let title = "";
      let description = "";
      const newPhotos: Buffer[] = [];
      let hasPhotoPart = false;

      if (request.isMultipart()) {
        try {
          for await (const part of request.parts()) {
            if (part.type === "file") {
              if (part.fieldname !== "photos") {
                await part.toBuffer();
                continue;
              }
              hasPhotoPart = true;
              const buffer = await part.toBuffer();
              if (part.file.truncated) throw errors.fotoDemasiadoGrande();
              if (buffer.byteLength === 0) throw errors.fotoInvalida();
              newPhotos.push(buffer);
              if (newPhotos.length > 4) throw errors.fotosInvalidas();
            } else if (part.fieldname === "title") {
              title = typeof part.value === "string" ? part.value.trim() : "";
            } else if (part.fieldname === "description") {
              description =
                typeof part.value === "string" ? part.value.trim() : "";
            }
          }
        } catch (error) {
          const mapped =
            error instanceof AppError ? error : mapMultipartError(error);
          if (mapped) throw mapped;
          throw error;
        }
      } else {
        const body = (request.body ?? {}) as {
          title?: unknown;
          description?: unknown;
        };
        title = typeof body.title === "string" ? body.title.trim() : "";
        description =
          typeof body.description === "string" ? body.description.trim() : "";
      }

      if (textLength(title) < 3 || textLength(title) > 80) {
        throw errors.tituloInvalido();
      }
      if (textLength(description) < 3 || textLength(description) > 600) {
        throw errors.descripcionInvalida();
      }
      if (hasPhotoPart && (newPhotos.length < 1 || newPhotos.length > 4)) {
        throw errors.fotosInvalidas();
      }

      let processed: ProcessedPhoto[] = [];
      if (hasPhotoPart) {
        try {
          processed = await Promise.all(newPhotos.map(processPhoto));
        } catch (error) {
          const mapped = error instanceof AppError ? error : null;
          if (mapped) throw mapped;
          throw errors.fotoInvalida();
        }
      }

      const stored: StoredPhoto[] = [];
      const client = await pool.connect();
      try {
        await client.query("begin");

        const itemResult = await client.query<LockedItem>(
          `select id, author_sub, status, deleted_at
           from items where id = $1 for update`,
          [request.params.id],
        );
        const item = itemResult.rows[0];
        if (!item || item.status === "borrado") throw errors.itemNoEncontrado();
        if (item.author_sub !== identity.sub) throw errors.noAutorizado();
        if (item.status === "regalado") throw errors.yaRegalado();

        await client.query(
          `update items set title = $1, description = $2 where id = $3`,
          [title, description, item.id],
        );

        if (hasPhotoPart) {
          // Borrar fotos antiguas (DB + disco) y guardar las nuevas.
          const old = await client.query<{ file: string }>(
            "select file from item_photos where item_id = $1",
            [item.id],
          );
          await client.query("delete from item_photos where item_id = $1", [
            item.id,
          ]);
          for (const photo of processed) {
            const saved = await storePhoto(config.photosDir, photo);
            stored.push(saved);
            await client.query(
              `insert into item_photos (item_id, position, file, bytes, width, height)
               values ($1, $2, $3, $4, $5, $6)`,
              [
                item.id,
                stored.length - 1,
                saved.file,
                saved.bytes,
                saved.width,
                saved.height,
              ],
            );
          }
          for (const row of old.rows) {
            await removePhotoFile(config.photosDir, row.file);
          }
        }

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
        await Promise.all(
          stored.map((photo) => removePhotoFile(config.photosDir, photo.file)),
        );
        throw error;
      }
    },
  );
}
