import { createHash, randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import {
  afterAll,
  beforeAll,
  describe,
  expect,
  test,
} from "bun:test";
import type { FastifyInstance } from "fastify";
import sharp from "sharp";
import { ensureUser, type VerificasoIdentity } from "../src/auth";
import { loadConfig } from "../src/config";
import { createPool, runMigrations, type DbPool } from "../src/db";
import { buildApp } from "../src/server";

const databaseUrl = process.env.DATABASE_URL;
const describeDb = databaseUrl ? describe : describe.skip;

interface TestPerson {
  sub: string;
  username: string;
  token: string;
  headers: { authorization: string };
}

/**
 * Doble de VerificASO: userinfo + RPCs de karma en memoria. El login real vive
 * en VerificASO; aquí solo se simula su respuesta para probar el backend.
 */
function installVerificasoStub(config: {
  verificasoUrl: string;
  verificasoSupabaseUrl: string;
}): {
  registerPerson: (person: {
    sub: string;
    username: string;
    display_name: string;
  }) => string;
} {
  const byToken = new Map<string, VerificasoIdentity>();
  const karma = new Map<string, { given: number; received: number }>();
  const ledger = new Map<string, { giver: string; receiver: string }>();
  const byUsername = new Map<string, string>();
  const realFetch = globalThis.fetch;

  const counts = (sub: string) => {
    const k = karma.get(sub) ?? { given: 0, received: 0 };
    return { ...k, total: 5 + k.given - k.received };
  };

  globalThis.fetch = (async (
    input: string | URL | Request,
    init?: RequestInit,
  ): Promise<Response> => {
    const url = String(input);

    if (url.startsWith(`${config.verificasoUrl}/api/oauth/userinfo`)) {
      const headers = new Headers(init?.headers);
      const token = (headers.get("authorization") ?? "").replace(
        /^Bearer\s+/i,
        "",
      );
      const identity = byToken.get(token);
      if (!identity) {
        return Response.json(
          { error: "invalid_token", error_description: "Token inválido" },
          { status: 401 },
        );
      }
      return Response.json({
        sub: identity.sub,
        username: identity.username,
        nombre: identity.display_name,
        picture: identity.avatar_url,
      });
    }

    if (url.startsWith(`${config.verificasoSupabaseUrl}/rest/v1/rpc/`)) {
      const fn = url.split("/rpc/")[1];
      const body = JSON.parse(String((init as { body?: string })?.body ?? "{}")) as Record<string, unknown>;

      if (fn === "app_reciclaso_karma_get") {
        const token = String(body.p_token_hash ?? "");
        const identity = [...byToken.values()].find(
          (candidate) => candidate.sub === token,
        );
        // El stub usa el sub como hash: el servidor manda sha256(token).
        void identity;
        const sub = reverseHash(token);
        if (!sub) return Response.json(null);
        const k = karma.get(sub) ?? { given: 0, received: 0 };
        return Response.json({
          given: k.given,
          received: k.received,
          total: 5 + k.given - k.received,
        });
      }

      if (fn === "app_reciclaso_karma_public") {
        const username = String(body.p_username ?? "").toLowerCase();
        const sub = byUsername.get(username);
        if (!sub) return Response.json(null);
        const person = [...byToken.values()].find((p) => p.sub === sub);
        return Response.json({
          user_id: sub,
          username: person?.username ?? username,
          ...counts(sub),
        });
      }

      if (fn === "app_reciclaso_gift") {
        const giver = reverseHash(String(body.p_token_hash ?? ""));
        const itemId = String(body.p_item_id ?? "");
        const rawReceiver = String(body.p_receiver ?? "");
        if (!giver) return Response.json(null);

        const receiverSub = rawReceiver.includes("-")
          ? rawReceiver
          : (byUsername.get(rawReceiver.replace(/^@/, "").toLowerCase()) ?? null);
        if (!receiverSub) {
          return Response.json({ error: "receptor_desconocido" });
        }
        if (receiverSub === giver) {
          return Response.json({ error: "autoregalo" });
        }
        const existing = ledger.get(itemId);
        if (existing) {
          return Response.json({
            moved: false,
            giver: counts(existing.giver),
            receiver: {
              user_id: existing.receiver,
              username:
                [...byToken.values()].find((p) => p.sub === existing.receiver)
                  ?.username ?? null,
            },
          });
        }
        ledger.set(itemId, { giver, receiver: receiverSub });
        const g = karma.get(giver) ?? { given: 0, received: 0 };
        karma.set(giver, { given: g.given + 1, received: g.received });
        const r = karma.get(receiverSub) ?? { given: 0, received: 0 };
        karma.set(receiverSub, { given: r.given, received: r.received + 1 });
        return Response.json({
          moved: true,
          giver: counts(giver),
          receiver: {
            user_id: receiverSub,
            username:
              [...byToken.values()].find((p) => p.sub === receiverSub)
                ?.username ?? null,
          },
        });
      }
    }

    return realFetch(input, init);
  }) as typeof fetch;

  // El stub guarda sha256(token)->sub para invertir el hash como haría VerificASO.
  const tokenToSub = new Map<string, string>();
  function reverseHash(hash: string): string | null {
    return tokenToSub.get(hash) ?? null;
  }

  return {
    registerPerson: (person) => {
      const token = `tok_${person.sub}`;
      byToken.set(token, {
        sub: person.sub,
        username: person.username,
        display_name: person.display_name,
        avatar_url: null,
      });
      byUsername.set(person.username.toLowerCase(), person.sub);
      tokenToSub.set(createHash("sha256").update(token).digest("hex"), person.sub);
      return token;
    },
  };
}

function multipart(
  fields: Record<string, string>,
  photos: Buffer[],
): { payload: Buffer; headers: Record<string, string> } {
  const boundary = `----reciclaso-${randomUUID()}`;
  const chunks: Buffer[] = [];

  for (const [name, value] of Object.entries(fields)) {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`,
      ),
    );
  }

  photos.forEach((photo, index) => {
    chunks.push(
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="photos"; filename="foto-${index + 1}.jpg"\r\nContent-Type: image/jpeg\r\n\r\n`,
      ),
    );
    chunks.push(photo);
    chunks.push(Buffer.from("\r\n"));
  });

  chunks.push(Buffer.from(`--${boundary}--\r\n`));

  return {
    payload: Buffer.concat(chunks),
    headers: { "content-type": `multipart/form-data; boundary=${boundary}` },
  };
}

describeDb("API contra Postgres real", () => {
  let pool: DbPool;
  let app: FastifyInstance;
  let tmpDir: string;
  let stub: ReturnType<typeof installVerificasoStub>;
  const subs: string[] = [];

  async function createPerson(prefix: string): Promise<TestPerson> {
    const sub = `test-${randomUUID()}`;
    const username = `${prefix}_${randomUUID().slice(0, 8)}`;
    const identity: VerificasoIdentity = {
      sub,
      username,
      display_name: `Persona ${prefix}`,
      avatar_url: null,
    };

    await ensureUser(pool, identity);
    subs.push(sub);
    const token = stub.registerPerson({
      sub,
      username,
      display_name: `Persona ${prefix}`,
    });
    return {
      sub,
      username,
      token,
      headers: { authorization: `Bearer ${token}` },
    };
  }

  async function createItem(authorSub: string, title = "Mesa de madera") {
    const result = await pool.query<{ id: string }>(
      `insert into items (author_sub, title, description)
       values ($1, $2, $3)
       returning id`,
      [authorSub, title, "Material en buen estado que me sobra."],
    );
    const id = result.rows[0]?.id;
    if (!id) throw new Error("No se pudo crear el item de prueba");
    return id;
  }

  async function getMe(person: TestPerson) {
    const response = await app.inject({
      method: "GET",
      url: "/api/me",
      headers: person.headers,
    });
    expect(response.statusCode).toBe(200);
    return response.json() as {
      karma: { initial: number; given: number; received: number; total: number };
      items: Array<{ id: string; status: string }>;
    };
  }

  beforeAll(async () => {
    pool = createPool(databaseUrl as string);
    await runMigrations(pool);
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "reciclaso-pop-test-"));
    const config = {
      ...loadConfig(),
      databaseUrl: databaseUrl as string,
      photosDir: path.join(tmpDir, "photos"),
      webDistDir: path.join(tmpDir, "web-dist"),
      verificasoSupabaseUrl: "https://stub.supabase.co",
      verificasoAnonKey: "stub-anon-key",
      nodeEnv: "test",
    };

    stub = installVerificasoStub(config);

    app = await buildApp({ pool, config, logger: false });
  });

  afterAll(async () => {
    if (app) await app.close();

    if (pool) {
      if (subs.length > 0) {
        await pool.query(
          `delete from karma_events
           where giver_sub = any($1::text[]) or receiver_sub = any($1::text[])`,
          [subs],
        );
        await pool.query(
          `delete from items
           where author_sub = any($1::text[]) or receiver_sub = any($1::text[])`,
          [subs],
        );
        await pool.query("delete from users where sub = any($1::text[])", [
          subs,
        ]);
      }
      await pool.end();
    }

    if (tmpDir) await rm(tmpDir, { recursive: true, force: true });
  });

  test("karma inicial 5 para un usuario nuevo", async () => {
    const person = await createPerson("karma");
    const me = await getMe(person);
    expect(me.karma).toEqual({
      initial: 5,
      given: 0,
      received: 0,
      total: 5,
    });
  });

  test("regalar mueve +1 / -1 una sola vez y el doble clic no mueve karma", async () => {
    const giver = await createPerson("giver");
    const receiver = await createPerson("receiver");
    const itemId = await createItem(giver.sub);

    const gift = await app.inject({
      method: "POST",
      url: `/api/items/${itemId}/gift`,
      headers: giver.headers,
      payload: { receiver: `@${receiver.username}` },
    });

    expect(gift.statusCode).toBe(200);
    const giftBody = gift.json() as {
      item: { status: string };
      karma: { initial: number; given: number; received: number; total: number };
    };
    expect(giftBody.item.status).toBe("regalado");
    expect(giftBody.karma).toEqual({
      initial: 5,
      given: 1,
      received: 0,
      total: 6,
    });

    expect((await getMe(giver)).karma.total).toBe(6);
    expect((await getMe(receiver)).karma).toEqual({
      initial: 5,
      given: 0,
      received: 1,
      total: 4,
    });

    // Doble clic / reintento: 409 y el karma no se mueve otra vez.
    const second = await app.inject({
      method: "POST",
      url: `/api/items/${itemId}/gift`,
      headers: giver.headers,
      payload: { receiver: `@${receiver.username}` },
    });
    expect(second.statusCode).toBe(409);
    expect((second.json() as { error: string }).error).toBe("ya_regalado");

    expect((await getMe(giver)).karma.total).toBe(6);
    expect((await getMe(receiver)).karma.total).toBe(4);

    const events = await pool.query<{ n: number }>(
      "select count(*)::int as n from karma_events where item_id = $1",
      [itemId],
    );
    expect(events.rows[0]?.n).toBe(1);
  });

  test("autoregalo rechazado con 422", async () => {
    const person = await createPerson("self");
    const itemId = await createItem(person.sub);

    const response = await app.inject({
      method: "POST",
      url: `/api/items/${itemId}/gift`,
      headers: person.headers,
      payload: { receiver: `@${person.username}` },
    });

    expect(response.statusCode).toBe(422);
    expect((response.json() as { error: string }).error).toBe("autoregalo");

    const row = await pool.query<{ status: string }>(
      "select status from items where id = $1",
      [itemId],
    );
    expect(row.rows[0]?.status).toBe("disponible");
    expect((await getMe(person)).karma.total).toBe(5);
  });

  test("un item regalado no se puede borrar (409 ya_regalado)", async () => {
    const giver = await createPerson("delgiver");
    const receiver = await createPerson("delreceiver");
    const itemId = await createItem(giver.sub);

    const gift = await app.inject({
      method: "POST",
      url: `/api/items/${itemId}/gift`,
      headers: giver.headers,
      payload: { receiver: receiver.sub },
    });
    expect(gift.statusCode).toBe(200);

    const remove = await app.inject({
      method: "POST",
      url: `/api/items/${itemId}/delete`,
      headers: giver.headers,
    });
    expect(remove.statusCode).toBe(409);
    expect((remove.json() as { error: string }).error).toBe("ya_regalado");

    const row = await pool.query<{ status: string }>(
      "select status from items where id = $1",
      [itemId],
    );
    expect(row.rows[0]?.status).toBe("regalado");
  });

  test("el autor puede borrar un item disponible", async () => {
    const person = await createPerson("delete");
    const itemId = await createItem(person.sub);

    const remove = await app.inject({
      method: "POST",
      url: `/api/items/${itemId}/delete`,
      headers: person.headers,
    });
    expect(remove.statusCode).toBe(200);
    expect((remove.json() as { item: { status: string } }).item.status).toBe(
      "borrado",
    );

    const feed = await app.inject({ method: "GET", url: "/api/feed?limit=50" });
    const items = (feed.json() as { items: Array<{ id: string }> }).items;
    expect(items.some((item) => item.id === itemId)).toBe(false);
  });

  test("feed anónimo nunca manda author; con sesión sí", async () => {
    const author = await createPerson("feed");
    const itemId = await createItem(author.sub, "Silla de madera");

    const anonymous = await app.inject({
      method: "GET",
      url: "/api/feed?limit=50",
    });
    expect(anonymous.statusCode).toBe(200);
    const anonBody = anonymous.json() as {
      items: Array<{
        id: string;
        author: unknown;
      }>;
    };
    const anonItem = anonBody.items.find((item) => item.id === itemId);
    expect(anonItem).toBeDefined();
    expect(anonItem?.author).toBeNull();

    const serialized = JSON.stringify(anonItem);
    expect(serialized).not.toContain(author.username);
    expect(serialized).not.toContain(author.sub);

    const authenticated = await app.inject({
      method: "GET",
      url: "/api/feed?limit=50",
      headers: author.headers,
    });
    const authBody = authenticated.json() as {
      items: Array<{
        id: string;
        author: { username: string | null } | null;
      }>;
    };
    const authItem = authBody.items.find((item) => item.id === itemId);
    expect(authItem?.author?.username).toBe(author.username);
  });

  test("0 fotos y 5 fotos se rechazan", async () => {
    const person = await createPerson("photos");

    const noPhotos = multipart(
      { title: "Mesa sin fotos", description: "No debería publicarse." },
      [],
    );
    const without = await app.inject({
      method: "POST",
      url: "/api/items",
      headers: { ...person.headers, ...noPhotos.headers },
      payload: noPhotos.payload,
    });
    expect(without.statusCode).toBe(422);
    expect((without.json() as { error: string }).error).toBe("fotos_invalidas");

    const fourPhotos = multipart(
      { title: "Mesa con cuatro", description: "Tampoco debería publicarse." },
      [
        Buffer.from("foto-1"),
        Buffer.from("foto-2"),
        Buffer.from("foto-3"),
        Buffer.from("foto-4"),
        Buffer.from("foto-5"),
      ],
    );
    const tooMany = await app.inject({
      method: "POST",
      url: "/api/items",
      headers: { ...person.headers, ...fourPhotos.headers },
      payload: fourPhotos.payload,
    });
    expect(tooMany.statusCode).toBe(422);
    expect((tooMany.json() as { error: string }).error).toBe("fotos_invalidas");
  });

  test("publicar 1 foto la reencoda y se sirve desde /media con caché immutable", async () => {
    const person = await createPerson("upload");
    const jpeg = await sharp({
      create: {
        width: 1_200,
        height: 900,
        channels: 3,
        background: { r: 54, g: 228, b: 82 },
      },
    })
      .jpeg({ quality: 95 })
      .toBuffer();

    const form = multipart(
      {
        title: "Tabla de madera",
        description: "Una tabla que me sobra, en buen estado.",
      },
      [jpeg],
    );

    const created = await app.inject({
      method: "POST",
      url: "/api/items",
      headers: { ...person.headers, ...form.headers },
      payload: form.payload,
    });

    expect(created.statusCode).toBe(201);
    const body = created.json() as {
      item: { id: string; photos: Array<{ id: string; w: number; h: number }> };
    };
    expect(body.item.photos).toHaveLength(1);
    const photo = body.item.photos[0];
    expect(photo).toBeDefined();
    expect(photo?.w).toBeLessThanOrEqual(1_600);
    expect(photo?.h).toBeLessThanOrEqual(1_600);

    const media = await app.inject({
      method: "GET",
      url: `/media/${photo?.id}`,
    });
    expect(media.statusCode).toBe(200);
    expect(media.headers["content-type"]).toBe("image/webp");
    expect(media.headers["cache-control"]).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(media.rawPayload.length).toBeLessThanOrEqual(600 * 1024);

    const png2 = await sharp({
      create: {
        width: 800,
        height: 600,
        channels: 3,
        background: { r: 60, g: 173, b: 255 },
      },
    })
      .png()
      .toBuffer();

    const updateForm = multipart(
      {
        title: "Tabla de madera editada",
        description: "Descripción editada con nueva foto.",
      },
      [png2],
    );
    const updated = await app.inject({
      method: "POST",
      url: `/api/items/${body.item.id}/update`,
      headers: { ...person.headers, ...updateForm.headers },
      payload: updateForm.payload,
    });
    expect(updated.statusCode).toBe(200);
    const updatedBody = updated.json() as {
      item: { title: string; photos: Array<{ id: string }> };
    };
    expect(updatedBody.item.title).toBe("Tabla de madera editada");
    expect(updatedBody.item.photos).toHaveLength(1);
    expect(updatedBody.item.photos[0]?.id).not.toBe(photo?.id);
  });
});
