import type { FastifyInstance } from "fastify";
import { requireIdentity, readBearerToken, sha256Hex } from "../auth.js";
import type { AppContext } from "../context.js";
import { errors } from "../errors.js";
import {
  ITEM_SELECT,
  loadPhotosByItem,
  serializeItem,
} from "../items.js";
import type { ItemRow } from "../models.js";
import { isUuid } from "../pagination.js";
import { parseReceiver } from "../validation.js";
import { moveGiftKarma } from "../verificaso.js";
import { localKarmaForSub } from "../localKarma.js";

type LockedItem = Pick<
  ItemRow,
  "id" | "author_sub" | "status" | "receiver_sub" | "gifted_at"
>;

export async function registerGiftRoutes(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  const { pool, config } = ctx;

  /**
   * POST /api/items/:id/gift — el autor marca el material como regalado.
   *
   * Orden: primero se comprueba autoría y estado en local; después se mueve
   * el karma en VerificASO (`app_reciclaso_gift`, idempotente por item); por
   * último se marca el item. Si VerificASO no responde, el item no se toca.
   */
  app.post<{ Params: { id: string } }>(
    "/api/items/:id/gift",
    async (request) => {
      const identity = await requireIdentity(request, pool, config);
      const rawToken = readBearerToken(request);
      if (!rawToken) throw errors.sinSesion();

      if (!isUuid(request.params.id)) throw errors.itemNoEncontrado();

      const body = request.body;
      const receiverRaw =
        typeof body === "object" && body !== null
          ? (body as Record<string, unknown>).receiver
          : undefined;
      const receiver = parseReceiver(receiverRaw);
      if (!receiver) throw errors.receptorInvalido();

      const precheck = await pool.query<LockedItem>(
        "select id, author_sub, status, receiver_sub, gifted_at from items where id = $1",
        [request.params.id],
      );
      const candidate = precheck.rows[0];
      if (!candidate) throw errors.itemNoEncontrado();
      if (candidate.author_sub !== identity.sub) throw errors.noAutorizado();
      if (candidate.status === "regalado") throw errors.yaRegalado();
      if (candidate.status !== "disponible") throw errors.itemNoEncontrado();

      let gift;
      if (config.localKarma) {
        const receiverRow =
          receiver.kind === "sub"
            ? await pool.query<{ sub: string; username: string | null }>(
                "select sub, username from users where sub = $1 limit 1",
                [receiver.value],
              )
            : await pool.query<{ sub: string; username: string | null }>(
                "select sub, username from users where lower(username) = lower($1) limit 1",
                [receiver.value],
              );
        const rec = receiverRow.rows[0];
        if (!rec) throw errors.receptorDesconocido();
        if (rec.sub === identity.sub) throw errors.autoregalo();
        const inserted = await pool.query(
          `insert into karma_events (item_id, giver_sub, receiver_sub)
           values ($1, $2, $3)
           on conflict (item_id) do nothing`,
          [request.params.id, identity.sub, rec.sub],
        );
        gift = {
          ok: true as const,
          moved: (inserted.rowCount ?? 0) > 0,
          giver: await localKarmaForSub(pool, identity.sub),
          receiver: { user_id: rec.sub, username: rec.username },
        };
      } else {
        gift = await moveGiftKarma(
          config,
          sha256Hex(rawToken),
          request.params.id,
          receiver.value,
        );
      }
      if (!gift.ok) {
        if (gift.code === "receptor_desconocido") throw errors.receptorDesconocido();
        if (gift.code === "autoregalo") throw errors.autoregalo();
        throw errors.receptorInvalido();
      }

      const client = await pool.connect();
      try {
        await client.query("begin");

        // Recomprueba con bloqueo: dos regalos a la vez no pasan los dos.
        const itemResult = await client.query<LockedItem>(
          `select id, author_sub, status, receiver_sub, gifted_at
           from items where id = $1 for update`,
          [request.params.id],
        );
        const item = itemResult.rows[0];
        if (!item) throw errors.itemNoEncontrado();
        if (item.author_sub !== identity.sub) throw errors.noAutorizado();
        if (item.status === "regalado") throw errors.yaRegalado();
        if (item.status !== "disponible") throw errors.itemNoEncontrado();

        await client.query(
          `update items
           set status = 'regalado', receiver_sub = $2, gifted_at = now()
           where id = $1`,
          [item.id, gift.receiver.user_id],
        );

        // Auditoría local (el unique protege el doble clic).
        await client.query(
          `insert into karma_events (item_id, giver_sub, receiver_sub)
           values ($1, $2, $3)
           on conflict (item_id) do nothing`,
          [item.id, identity.sub, gift.receiver.user_id],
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

        return { item: serialized, karma: gift.giver, moved: gift.moved };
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
