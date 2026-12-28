import type { FastifyInstance } from "fastify";
import { requireIdentity } from "../auth.js";
import type { AppContext } from "../context.js";
import { AppError, errors } from "../errors.js";
import { getItemDetail } from "../items.js";
import {
  processPhoto,
  removePhotoFile,
  storePhoto,
  type ProcessedPhoto,
  type StoredPhoto,
} from "../photos.js";
import { validateItemFields } from "../validation.js";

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

export async function registerItemRoutes(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  const { pool, config } = ctx;

  app.post("/api/items", async (request, reply) => {
    const identity = await requireIdentity(request, pool, config);

    const limit = ctx.itemLimiter.check(`items:${identity.sub}`);
    if (!limit.allowed) {
      reply.header("Retry-After", String(limit.retryAfterSeconds));
      throw errors.demasiadasSolicitudes();
    }

    if (!request.isMultipart()) {
      throw errors.peticionInvalida();
    }

    let title: unknown;
    let description: unknown;
    const photos: Buffer[] = [];

    try {
      for await (const part of request.parts()) {
        if (part.type === "file") {
          if (part.fieldname !== "photos") {
            // Campo de fichero desconocido: se descarta sin guardarlo.
            await part.toBuffer();
            continue;
          }

          const buffer = await part.toBuffer();
          if (part.file.truncated) throw errors.fotoDemasiadoGrande();
          if (buffer.byteLength === 0) throw errors.fotoInvalida();

          photos.push(buffer);
          if (photos.length > 4) throw errors.fotosInvalidas();
        } else if (part.fieldname === "title") {
          title = part.value;
        } else if (part.fieldname === "description") {
          description = part.value;
        }
      }
    } catch (error) {
      const mapped = error instanceof AppError ? error : mapMultipartError(error);
      if (mapped) throw mapped;
      throw error;
    }

    const validation = validateItemFields({
      title,
      description,
      photoCount: photos.length,
    });
    if (!validation.ok) throw validation.error;

    let processed: ProcessedPhoto[];
    try {
      processed = await Promise.all(photos.map((photo) => processPhoto(photo)));
    } catch (error) {
      if (error instanceof AppError) throw error;
      throw errors.fotoInvalida();
    }

    const stored: StoredPhoto[] = [];
    const client = await pool.connect();
    let itemId: string | null = null;

    try {
      await client.query("begin");

      const inserted = await client.query<{ id: string }>(
        `insert into items (author_sub, title, description)
         values ($1, $2, $3)
         returning id`,
        [identity.sub, validation.value.title, validation.value.description],
      );
      itemId = inserted.rows[0]?.id ?? null;
      if (!itemId) throw errors.errorInterno();

      for (const [index, photo] of processed.entries()) {
        const file = await storePhoto(config.photosDir, photo);
        stored.push(file);
        await client.query(
          `insert into item_photos (item_id, position, file, bytes, width, height)
           values ($1, $2, $3, $4, $5, $6)`,
          [
            itemId,
            index + 1,
            file.file,
            file.bytes,
            file.width,
            file.height,
          ],
        );
      }

      await client.query("commit");
      client.release();
    } catch (error) {
      try {
        await client.query("rollback");
      } catch {
        // la conexión puede estar ya cerrada
      }
      client.release();

      await Promise.all(
        stored.map((photo) => removePhotoFile(config.photosDir, photo.file)),
      );

      const mapped = error instanceof AppError ? error : mapMultipartError(error);
      if (mapped) throw mapped;
      throw error;
    }

    if (!itemId) throw errors.errorInterno();
    const item = await getItemDetail(pool, itemId, true);
    if (!item) throw errors.errorInterno();

    return reply.code(201).send({ item });
  });
}
