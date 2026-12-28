import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Fastify, {
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
  type FastifyServerOptions,
} from "fastify";
import cookie from "@fastify/cookie";
import multipart from "@fastify/multipart";
import type { AppConfig } from "./config.js";
import { loadConfig } from "./config.js";
import type { AppContext } from "./context.js";
import { createPool, runMigrations, type DbPool } from "./db.js";
import { AppError, errors } from "./errors.js";
import { createRateLimiter } from "./rateLimit.js";
import { cleanupOrphanPhotos, MAX_UPLOAD_BYTES } from "./photos.js";
import { registerAuthRoutes } from "./routes/auth.js";
import { registerDeleteRoutes } from "./routes/delete.js";
import { registerFavoriteRoutes } from "./routes/favorite.js";
import { registerFeedRoutes } from "./routes/feed.js";
import { registerGiftRoutes } from "./routes/gift.js";
import { registerHealthRoutes } from "./routes/health.js";
import { registerItemRoutes } from "./routes/items.js";
import { registerKarmaTopRoutes } from "./routes/karmaTop.js";
import { registerMediaRoutes } from "./routes/media.js";
import { registerPeopleRoutes } from "./routes/people.js";
import { registerReportRoutes } from "./routes/report.js";
import { registerUpdateRoutes } from "./routes/update.js";
import { registerRootRoutes } from "./routes/root.js";
import { isKnownAppRoute, isReservedPath, sendSsr, serveClientAsset } from "./ssr.js";

export interface BuildAppOptions {
  pool: DbPool;
  config?: AppConfig;
  logger?: FastifyServerOptions["logger"];
}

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

export async function buildApp(
  options: BuildAppOptions,
): Promise<FastifyInstance> {
  const config = options.config ?? loadConfig();
  const app = Fastify({
    logger: options.logger ?? {
      level: process.env.LOG_LEVEL?.trim() || "info",
    },
    trustProxy: true,
    bodyLimit: 1024 * 1024,
  });

  await mkdir(config.photosDir, { recursive: true });

  const serverDir = path.join(config.webDistDir, "server");
  if (!existsSync(serverDir)) {
    app.log.warn(
      { webDistDir: config.webDistDir },
      "dist/server no existe: la API arranca, pero GET / responderá el HTML mínimo",
    );
  }

  // Límite global por IP para evitar sobrecargar el VPS.
  const globalLimiter = createRateLimiter({ windowMs: 60_000, max: 180 });
  app.addHook("onRequest", async (request, reply) => {
    const ip = request.ip || "unknown";
    if (ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1") {
      return;
    }
    const pathname = (request.raw.url ?? "/").split("?")[0] ?? "/";
    // Healthcheck y assets estáticos no cuentan contra el límite.
    if (pathname === "/api/health" || pathname.startsWith("/_expo/") || pathname.startsWith("/assets/")) {
      return;
    }
    const result = globalLimiter.check(ip);
    if (!result.allowed) {
      reply.header("Retry-After", String(result.retryAfterSeconds));
      return reply.code(429).send({
        error: "demasiadas_peticiones",
        message: "Demasiadas peticiones. Inténtalo de nuevo en unos segundos.",
      });
    }
  });

  await app.register(cookie);

  await app.register(multipart, {
    attachFieldsToBody: false,
    throwFileSizeLimit: true,
    limits: {
      fieldNameSize: 100,
      fieldSize: 4096,
      fields: 10,
      fileSize: MAX_UPLOAD_BYTES,
      files: 4,
      parts: 20,
      headerPairs: 2000,
    },
  });

  const context: AppContext = {
    pool: options.pool,
    config,
    itemLimiter: createRateLimiter({ windowMs: 10 * 60_000, max: 10 }),
  };

  await registerHealthRoutes(app, context);
  await registerAuthRoutes(app, context);
  await registerRootRoutes(app, context);
  await registerFeedRoutes(app, context);
  await registerItemRoutes(app, context);
  await registerGiftRoutes(app, context);
  await registerDeleteRoutes(app, context);
  await registerFavoriteRoutes(app, context);
  await registerUpdateRoutes(app, context);
  await registerPeopleRoutes(app, context);
  await registerReportRoutes(app, context);
  await registerKarmaTopRoutes(app, context);
  await registerMediaRoutes(app, context);

  const clientDir = path.join(config.webDistDir, "client");

  /**
   * Todo lo que no es API, media ni un asset existente pasa por el
   * handler SSR oficial de Expo Router (`dist/server`). La home se renderiza
   * en cada petición; no hay HTML prerenderizado.
   */
  const ssrRoute = async (
    request: FastifyRequest,
    reply: FastifyReply,
  ): Promise<FastifyReply | void> => {
    const pathname = (request.raw.url ?? "/").split("?")[0] ?? "/";

    if (isReservedPath(pathname)) {
      return reply
        .code(404)
        .send({ error: "no_encontrado", message: "Ruta no encontrada." });
    }

    if (request.method !== "GET" && request.method !== "HEAD") {
      return reply
        .code(404)
        .send({ error: "no_encontrado", message: "Ruta no encontrada." });
    }

    if (await serveClientAsset(request, reply, clientDir)) {
      return reply;
    }

    // Un asset que no existe no debe devolver HTML con 200.
    if (path.extname(pathname) !== "") {
      return reply
        .code(404)
        .type("text/plain; charset=utf-8")
        .send("No encontrado");
    }

    // Una URL de página que Expo Router no conoce responde 404 en texto, no
    // con el HTML de la vista de «no encontrado».
    if ((await isKnownAppRoute(serverDir, pathname)) === false) {
      return reply
        .code(404)
        .type("text/plain; charset=utf-8")
        .send("No encontrado");
    }

    return sendSsr(request, reply, context);
  };

  app.get("/*", ssrRoute);

  app.setNotFoundHandler((request, reply) => {
    const pathname = (request.raw.url ?? "/").split("?")[0] ?? "/";

    if (isReservedPath(pathname)) {
      return reply
        .code(404)
        .send({ error: "no_encontrado", message: "Ruta no encontrada." });
    }

    return reply
      .code(404)
      .type("text/plain; charset=utf-8")
      .send("No encontrado");
  });

  app.setErrorHandler((error, request, reply) => {
    if (error instanceof AppError) {
      return reply
        .code(error.statusCode)
        .send({ error: error.code, message: error.message });
    }

    const multipartError = mapMultipartError(error);
    if (multipartError) {
      return reply
        .code(multipartError.statusCode)
        .send({ error: multipartError.code, message: multipartError.message });
    }

    const statusCode =
      Number((error as { statusCode?: number }).statusCode) || 500;
    if (statusCode >= 400 && statusCode < 500) {
      return reply.code(statusCode).send({
        error: "peticion_invalida",
        message:
          statusCode === 413
            ? "La solicitud es demasiado grande."
            : "La solicitud no es válida.",
      });
    }

    // Nunca un 500 mudo: se registra el error real y se responde legible.
    request.log.error({ err: error }, "Error no controlado");
    return reply.code(500).send({
      error: "error_interno",
      message: "Ha ocurrido un error inesperado. Inténtalo de nuevo más tarde.",
    });
  });

  return app;
}

export async function start(): Promise<void> {
  const config = loadConfig();

  if (!config.databaseUrl) {
    console.error("Falta DATABASE_URL: no se puede arrancar la API.");
    process.exitCode = 1;
    return;
  }

  // Si algo queda en estado fatal, salimos para que Docker reinicie el contenedor.
  process.on("unhandledRejection", (reason) => {
    console.error("unhandledRejection:", reason);
    process.exit(1);
  });
  process.on("uncaughtException", (error) => {
    console.error("uncaughtException:", error);
    process.exit(1);
  });

  const pool = createPool(config.databaseUrl);

  try {
    const applied = await runMigrations(pool);
    if (applied.length > 0) {
      console.log(`Migraciones aplicadas: ${applied.join(", ")}`);
    }

    const removedPhotos = await cleanupOrphanPhotos(pool, config.photosDir);
    if (removedPhotos > 0) {
      console.log(`Fotos huérfanas eliminadas: ${removedPhotos}`);
    }

    const app = await buildApp({ pool, config });

    const shutdown = async (signal: string): Promise<void> => {
      app.log.info({ signal }, "Cerrando ReciclASO POP");
      try {
        await app.close();
        await pool.end();
      } finally {
        process.exit(0);
      }
    };

    process.once("SIGINT", () => void shutdown("SIGINT"));
    process.once("SIGTERM", () => void shutdown("SIGTERM"));

    await app.listen({ port: config.port, host: "0.0.0.0" });
  } catch (error) {
    console.error("No se pudo arrancar ReciclASO POP:", error);
    await pool.end().catch(() => undefined);
    process.exitCode = 1;
  }
}

const entry = process.argv[1] ? path.resolve(process.argv[1]) : "";
if (entry === fileURLToPath(import.meta.url)) {
  void start();
}
