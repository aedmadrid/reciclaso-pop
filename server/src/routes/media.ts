import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import type { FastifyInstance } from "fastify";
import type { AppContext } from "../context.js";
import { errors } from "../errors.js";
import { isUuid } from "../pagination.js";
import { photoFilePath } from "../photos.js";

export async function registerMediaRoutes(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  const { pool, config } = ctx;

  /**
   * GET /media/:photoId — busca el uuid en item_photos y sirve ese fichero
   * concreto del volumen. Nunca se sirve ni se lista el directorio.
   */
  app.get<{ Params: { photoId: string } }>(
    "/media/:photoId",
    async (request, reply) => {
      const photoId = request.params.photoId;
      if (!isUuid(photoId)) throw errors.noEncontrado();

      const result = await pool.query<{ file: string }>(
        `select ip.file
         from item_photos ip
         join items i on i.id = ip.item_id
         where ip.id = $1 and i.status <> 'borrado'`,
        [photoId],
      );

      const row = result.rows[0];
      if (!row) throw errors.noEncontrado();

      const filePath = photoFilePath(config.photosDir, row.file);

      let info;
      try {
        info = await stat(filePath);
      } catch (error) {
        if ((error as { code?: string }).code === "ENOENT") {
          throw errors.noEncontrado();
        }
        throw error;
      }

      if (!info.isFile()) throw errors.noEncontrado();

      reply
        .header("Cache-Control", "public, max-age=31536000, immutable")
        .header("X-Content-Type-Options", "nosniff")
        .header("Content-Length", String(info.size))
        .type("image/webp");

      return reply.send(createReadStream(filePath));
    },
  );
}
