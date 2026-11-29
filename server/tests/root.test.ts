import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import type { FastifyInstance } from "fastify";
import { loadConfig } from "../src/config";
import type { DbPool } from "../src/db";
import { buildApp } from "../src/server";

// Estas rutas no tocan la BD: basta un pool falso para construir la app.
const fakePool = {} as DbPool;

describe("SSR de Expo Router, assets y 404", () => {
  let tmpDir: string;
  let appSinDist: FastifyInstance;
  let appConClient: FastifyInstance;

  beforeAll(async () => {
    tmpDir = await mkdtemp(path.join(os.tmpdir(), "reciclaso-root-test-"));

    const base = loadConfig();

    // WEB_DIST con dist/ vacío: no hay dist/server todavía.
    const distEmpty = path.join(tmpDir, "dist-empty");
    await mkdir(distEmpty, { recursive: true });

    appSinDist = await buildApp({
      pool: fakePool,
      logger: false,
      config: {
        ...base,
        photosDir: path.join(tmpDir, "photos-sin-dist"),
        webDistDir: distEmpty,
        nodeEnv: "test",
      },
    });

    // WEB_DIST con un cliente exportado de mentira.
    const dist = path.join(tmpDir, "dist");
    await mkdir(path.join(dist, "client", "assets"), { recursive: true });
    await writeFile(
      path.join(dist, "client", "assets", "app.css"),
      "body{color:#040406}",
    );
    await mkdir(path.join(dist, "server", "_expo"), { recursive: true });
    await writeFile(
      path.join(dist, "server", "_expo", "routes.json"),
      JSON.stringify({
        htmlRoutes: [{ namedRegex: "^(?:/\\(tabs\\))?(?:/)?$" }],
      }),
    );

    appConClient = await buildApp({
      pool: fakePool,
      logger: false,
      config: {
        ...base,
        photosDir: path.join(tmpDir, "photos-con-dist"),
        webDistDir: dist,
        nodeEnv: "test",
      },
    });
  });

  afterAll(async () => {
    if (appSinDist) await appSinDist.close();
    if (appConClient) await appConClient.close();
    if (tmpDir) await rm(tmpDir, { recursive: true, force: true });
  });

  test("sin dist/server, GET / responde 200 con el HTML de cómo compilar", async () => {
    const response = await appSinDist.inject({ method: "GET", url: "/" });
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/html");
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.body).toContain("ReciclASO POP");
    expect(response.body).toContain("npx expo export --platform web");
    expect(response.body).toContain("dist/server");
  });

  test("una ruta sin extensión renderiza HTML aunque no haya build", async () => {
    const response = await appSinDist.inject({
      method: "GET",
      url: "/perfil/ana",
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/html");
  });

  test("un asset inexistente da 404 en texto, no HTML", async () => {
    const response = await appSinDist.inject({
      method: "GET",
      url: "/assets/no-existe.js",
    });
    expect(response.statusCode).toBe(404);
    expect(response.headers["content-type"]).toContain("text/plain");
  });

  test("/api y /media desconocidos devuelven JSON 404, no HTML", async () => {
    for (const url of ["/api/desconocido", "/media/desconocido"]) {
      const response = await appSinDist.inject({ method: "GET", url });
      expect(response.statusCode).toBe(404);
      expect(response.headers["content-type"]).toContain("application/json");
      expect((response.json() as { error: string }).error).toBe("no_encontrado");
    }
  });

  test("una ruta de app desconocida da 404 en texto, no HTML", async () => {
    const response = await appConClient.inject({
      method: "GET",
      url: "/no-existe",
    });
    expect(response.statusCode).toBe(404);
    expect(response.headers["content-type"]).toContain("text/plain");
    expect(response.body).toBe("No encontrado");
  });

  test("con dist/client sirve los assets reales con caché", async () => {
    const asset = await appConClient.inject({
      method: "GET",
      url: "/assets/app.css",
    });
    expect(asset.statusCode).toBe(200);
    expect(asset.body).toContain("#040406");
    expect(asset.headers["content-type"]).toContain("text/css");
    expect(asset.headers["cache-control"]).toContain("immutable");
  });
});
