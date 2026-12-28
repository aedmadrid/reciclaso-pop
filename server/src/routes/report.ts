import type { FastifyInstance } from "fastify";
import { requireIdentity } from "../auth.js";
import type { AppContext } from "../context.js";
import { errors } from "../errors.js";
import { countReports, listReportedItems } from "../items.js";
import { isUuid } from "../pagination.js";

export async function registerReportRoutes(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  const { pool, config } = ctx;

  /** POST /api/items/:id/report — un usuario autenticado reporta un material. */
  app.post<{ Params: { id: string } }>(
    "/api/items/:id/report",
    async (request) => {
      const identity = await requireIdentity(request, pool, config);
      if (!isUuid(request.params.id)) throw errors.itemNoEncontrado();

      const existing = await pool.query<{ status: string }>(
        "select status from items where id = $1",
        [request.params.id],
      );
      const item = existing.rows[0];
      if (!item || item.status === "borrado") {
        throw errors.itemNoEncontrado();
      }

      const body = request.body;
      const rawReason =
        typeof body === "object" && body !== null
          ? (body as Record<string, unknown>).reason
          : undefined;
      const reason =
        typeof rawReason === "string" && rawReason.trim()
          ? rawReason.trim().slice(0, 500)
          : null;

      const inserted = await pool.query(
        `insert into item_reports (item_id, reporter_sub, reason)
         values ($1, $2, $3)
         on conflict (item_id, reporter_sub) do nothing`,
        [request.params.id, identity.sub, reason],
      );

      return {
        ok: true,
        reported: true,
        already: (inserted.rowCount ?? 0) === 0,
        reports: await countReports(pool, request.params.id),
      };
    },
  );

  /** GET /api/admin/reported — materiales reportados con su nº de reportes. */
  app.get("/api/admin/reported", async (request) => {
    const identity = await requireIdentity(request, pool, config);
    if (!identity.is_admin) throw errors.soloAdmin();
    return { items: await listReportedItems(pool) };
  });

  /** POST /api/admin/items/:id/dismiss-reports — admin borra los reportes. */
  app.post<{ Params: { id: string } }>(
    "/api/admin/items/:id/dismiss-reports",
    async (request) => {
      const identity = await requireIdentity(request, pool, config);
      if (!identity.is_admin) throw errors.soloAdmin();
      if (!isUuid(request.params.id)) throw errors.itemNoEncontrado();

      const deleted = await pool.query(
        "delete from item_reports where item_id = $1",
        [request.params.id],
      );
      return { ok: true, removed: deleted.rowCount ?? 0 };
    },
  );

  /** POST /api/admin/items/:id/retire — retirada (soft delete) por un admin. */
  app.post<{ Params: { id: string } }>(
    "/api/admin/items/:id/retire",
    async (request) => {
      const identity = await requireIdentity(request, pool, config);
      if (!identity.is_admin) throw errors.soloAdmin();
      if (!isUuid(request.params.id)) throw errors.itemNoEncontrado();

      const result = await pool.query(
        `update items
            set status = 'borrado', deleted_at = now()
          where id = $1 and status <> 'borrado'
          returning id`,
        [request.params.id],
      );
      if ((result.rowCount ?? 0) === 0) throw errors.itemNoEncontrado();
      return { ok: true };
    },
  );
}
