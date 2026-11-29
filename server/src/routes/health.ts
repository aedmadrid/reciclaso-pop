import type { FastifyInstance } from "fastify";
import type { AppContext } from "../context.js";

/** GET /api/health — comprueba la BD de verdad con SELECT 1. */
export async function registerHealthRoutes(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  app.get("/api/health", async (request, reply) => {
    try {
      await ctx.pool.query("select 1");
      return { ok: true, db: true, version: ctx.config.appVersion };
    } catch (error) {
      request.log.error({ err: error }, "Healthcheck: la base de datos no responde");
      return reply
        .code(503)
        .send({ ok: false, db: false, version: ctx.config.appVersion });
    }
  });
}
