import { createReadStream, existsSync } from "node:fs";
import { readFile, stat, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import type { FastifyReply, FastifyRequest } from "fastify";
import type { RequestHandler } from "expo-server/adapter/http";
import type { AppContext } from "./context.js";

const BUILD_COMMAND = "npx expo export --platform web";

// `expo-server` publica build ESM con imports sin extensión; el build CJS que
// expone la condición `require` sí resuelve en Node. Se carga con createRequire.
const require = createRequire(import.meta.url);
const expoAdapter = require("expo-server/adapter/http") as typeof import("expo-server/adapter/http");

const MINIMAL_HTML = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>ReciclASO POP</title>
<style>
  :root { color-scheme: light; }
  body { margin: 0; background: #fdfdfd; color: #040406;
         font-family: ui-sans-serif, system-ui, -apple-system, sans-serif; }
  main { max-width: 34rem; margin: 0 auto; padding: 3rem 1.25rem; }
  h1 { font-size: 2rem; margin: 0 0 .75rem; }
  p { line-height: 1.5; color: #4b4b4b; }
  code { background: #f7f7f7; padding: .15rem .35rem; }
  a { color: #040406; }
</style>
</head>
<body>
<main>
  <h1>ReciclASO POP</h1>
  <p>La API está en marcha, pero falta la build de servidor de Expo
     (<code>dist/server</code>).</p>
  <p>Compílala con <code>${BUILD_COMMAND}</code> y vuelve a arrancar el
     servidor.</p>
  <p>Estado: <a href="/api/health">/api/health</a></p>
</main>
</body>
</html>`;

const MIME_TYPES: Record<string, string> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".ico": "image/x-icon",
  ".jpeg": "image/jpeg",
  ".jpg": "image/jpeg",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".map": "application/json; charset=utf-8",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".otf": "font/otf",
  ".webp": "image/webp",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

function pathnameOf(request: FastifyRequest): string {
  try {
    return new URL(request.raw.url ?? "/", "http://localhost").pathname;
  } catch {
    return "/";
  }
}

export function isReservedPath(pathname: string): boolean {
  return (
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname === "/media" ||
    pathname.startsWith("/media/") ||
    pathname === "/auth" ||
    pathname.startsWith("/auth/")
  );
}

function setRawHeader(
  request: FastifyRequest,
  name: string,
  value: string,
): void {
  const lower = name.toLowerCase();
  const raw = request.raw.rawHeaders;
  const next: string[] = [];

  for (let index = 0; index < raw.length; index += 2) {
    const key = raw[index];
    const headerValue = raw[index + 1];
    if (key === undefined || headerValue === undefined) continue;
    if (key.toLowerCase() === lower) continue;
    next.push(key, headerValue);
  }

  next.push(name, value);
  request.raw.rawHeaders = next;
  request.raw.headers[lower] = value;
}

function removeRawHeader(request: FastifyRequest, name: string): void {
  const lower = name.toLowerCase();
  const raw = request.raw.rawHeaders;
  const next: string[] = [];

  for (let index = 0; index < raw.length; index += 2) {
    const key = raw[index];
    const headerValue = raw[index + 1];
    if (key === undefined || headerValue === undefined) continue;
    if (key.toLowerCase() === lower) continue;
    next.push(key, headerValue);
  }

  request.raw.rawHeaders = next;
  delete request.raw.headers[lower];
}

/**
 * Sin sesión en el servidor: el token vive en el `localStorage` del navegador
 * (nunca viaja en cookies), así que el primer HTML siempre es anónimo y el
 * cliente resuelve `/api/me` al hidratar. Solo se propaga `?app=1`.
 */
async function prepareSsrHeaders(
  request: FastifyRequest,
  _ctx: AppContext,
): Promise<void> {
  // Un cliente nunca puede inyectar la cabecera interna de modo ASO.app.
  removeRawHeader(request, "x-rso-app");

  const pathname = pathnameOf(request);
  const search = request.raw.url?.split("?")[1] ?? "";
  const query = new URLSearchParams(search);
  const appMode = query.get("app") === "1";
  const sheetMode = query.get("sheet") === "1";
  setRawHeader(request, "x-rso-app", appMode ? "1" : "0");
  setRawHeader(request, "x-rso-sheet", sheetMode ? "1" : "0");
}

let handlerCache: { dir: string; handler: RequestHandler } | null = null;

/**
 * Expo exporta `dist/server/_expo/server/render.js` como CommonJS, pero el
 * `package.json` de la raíz del repo declara `"type": "module"`. Sin una marca
 * propia, Node intenta cargarlo como ESM y falla. La marca se crea en tiempo de
 * ejecución para no tocar el `dist/` generado ni el control de versiones.
 */
async function ensureCommonJsMarker(serverDir: string): Promise<void> {
  const marker = path.join(serverDir, "package.json");
  if (existsSync(marker)) return;

  try {
    await writeFile(marker, '{"type":"commonjs"}\n', { flag: "wx" });
  } catch (error) {
    if ((error as { code?: string }).code !== "EEXIST") throw error;
  }
}

function getSsrHandler(serverDir: string): RequestHandler {
  if (handlerCache?.dir !== serverDir) {
    handlerCache = {
      dir: serverDir,
      handler: expoAdapter.createRequestHandler({ build: serverDir }),
    };
  }
  return handlerCache.handler;
}

interface ExpoRoutesFile {
  htmlRoutes?: Array<{ namedRegex?: unknown }>;
}

let routesCache: { dir: string; patterns: RegExp[] } | null = null;

/**
 * ¿La ruta la sirve una página real de Expo Router? Devuelve `null` si aún no
 * hay `routes.json` (build incompleta): en ese caso decide el SSR.
 *
 * Sirve para que una URL de app que no existe responda un 404 de verdad en
 * texto, en vez de devolver el HTML de la página de «no encontrado».
 */
export async function isKnownAppRoute(
  serverDir: string,
  pathname: string,
): Promise<boolean | null> {
  if (routesCache?.dir !== serverDir) {
    try {
      const raw = await readFile(
        path.join(serverDir, "_expo", "routes.json"),
        "utf8",
      );
      const parsed = JSON.parse(raw) as ExpoRoutesFile;
      const patterns: RegExp[] = [];
      for (const route of parsed.htmlRoutes ?? []) {
        if (typeof route.namedRegex !== "string") continue;
        try {
          patterns.push(new RegExp(route.namedRegex));
        } catch {
          // Una ruta nueva con regex incompleta no debe tumbar el servidor.
        }
      }
      routesCache = { dir: serverDir, patterns };
    } catch {
      return null;
    }
  }

  return routesCache.patterns.some((pattern) => pattern.test(pathname));
}

function serverErrorHtml(): string {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8">
<title>ReciclASO POP</title></head><body>
<main><h1>ReciclASO POP</h1><p>No se pudo renderizar la página.</p>
<p><a href="/">Volver a intentarlo</a></p></main></body></html>`;
}

/**
 * Sirve un asset real de `dist/client`. Devuelve `false` si la ruta no es un
 * fichero conocido para que el llamador decida entre 404 y SSR.
 */
export async function serveClientAsset(
  request: FastifyRequest,
  reply: FastifyReply,
  clientDir: string,
): Promise<boolean> {
  if (!existsSync(clientDir)) return false;
  if (request.method !== "GET" && request.method !== "HEAD") return false;

  const pathname = pathnameOf(request);
  if (pathname === "/") return false;

  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return false;
  }

  if (decoded.includes("\0")) return false;

  const relative = decoded.replace(/^\/+/, "");
  if (!relative) return false;

  const filePath = path.resolve(clientDir, relative);
  if (
    filePath !== clientDir &&
    !filePath.startsWith(`${clientDir}${path.sep}`)
  ) {
    return false;
  }

  const extension = path.extname(filePath).toLowerCase();
  if (!MIME_TYPES[extension]) return false;

  let info;
  try {
    info = await stat(filePath);
  } catch {
    return false;
  }
  if (!info.isFile()) return false;

  const immutable =
    pathname.startsWith("/_expo/") || pathname.startsWith("/assets/");

  reply
    .header(
      "Cache-Control",
      immutable
        ? "public, max-age=31536000, immutable"
        : "public, max-age=3600",
    )
    .header("X-Content-Type-Options", "nosniff")
    .type(MIME_TYPES[extension] ?? "application/octet-stream");

  if (request.method === "HEAD") {
    reply.header("Content-Length", String(info.size)).code(200).send();
    return true;
  }

  reply.send(createReadStream(filePath));
  return true;
}

/** HTML mínimo cuando todavía no se ha ejecutado `npx expo export`. */
export function sendBuildMissing(reply: FastifyReply): FastifyReply {
  return reply
    .header("Cache-Control", "no-store")
    .type("text/html; charset=utf-8")
    .send(MINIMAL_HTML);
}

/**
 * Entrega la petición al handler oficial de Expo para Node. El handler escribe
 * directamente en `reply.raw`, por eso se hace `reply.hijack()`.
 */
export async function sendSsr(
  request: FastifyRequest,
  reply: FastifyReply,
  ctx: AppContext,
): Promise<FastifyReply | void> {
  const serverDir = path.join(ctx.config.webDistDir, "server");

  if (!existsSync(serverDir)) {
    return sendBuildMissing(reply);
  }

  await prepareSsrHeaders(request, ctx);

  let handler: RequestHandler;
  try {
    await ensureCommonJsMarker(serverDir);
    handler = getSsrHandler(serverDir);
  } catch (error) {
    request.log.error({ err: error }, "No se pudo cargar el handler SSR de Expo");
    return reply
      .code(500)
      .header("Cache-Control", "no-store")
      .type("text/html; charset=utf-8")
      .send(serverErrorHtml());
  }

  reply.hijack();

  void handler(request.raw, reply.raw, (error) => {
    request.log.error({ err: error }, "Falló el render SSR de Expo Router");
    if (!reply.raw.headersSent) {
      reply.raw.statusCode = 500;
      reply.raw.setHeader("Content-Type", "text/html; charset=utf-8");
      reply.raw.setHeader("Cache-Control", "no-store");
    }
    reply.raw.end(serverErrorHtml());
  });
}
