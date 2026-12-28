import type { FastifyInstance } from "fastify";
import type { AppContext } from "../context.js";
import { fetchTopKarma } from "../verificaso.js";
import { localTopKarma } from "../localKarma.js";

/** GET /api/karma/top — ranking público de usuarios con más karma. */
export async function registerKarmaTopRoutes(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  app.get("/api/karma/top", async (request) => {
    const raw = (request.query as Record<string, unknown> | undefined)?.limit;
    const parsed = Number.parseInt(
      typeof raw === "string" ? raw : "",
      10,
    );
    const limit = Number.isFinite(parsed)
      ? Math.max(1, Math.min(parsed, 50))
      : 20;
    const users = ctx.config.localKarma
      ? await localTopKarma(ctx.pool, limit)
      : await fetchTopKarma(ctx.config, limit);
    return { users };
  });
}
