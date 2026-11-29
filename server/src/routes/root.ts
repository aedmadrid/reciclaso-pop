import type { FastifyInstance } from "fastify";
import type { AppContext } from "../context.js";
import { errors } from "../errors.js";

/** Evita que un GET /api inexistente acabe sirviendo el HTML de la app. */
export async function registerRootRoutes(
  app: FastifyInstance,
  _ctx: AppContext,
): Promise<void> {
  app.get("/api", async () => {
    throw errors.noEncontrado();
  });
}
