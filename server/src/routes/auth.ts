import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { normalizeIdentity } from "../auth.js";
import type { AppContext } from "../context.js";
import {
  clearOauthCookie,
  newPkce,
  newState,
  readOauthCookie,
  safeEqual,
  sanitizeNext,
  setOauthCookie,
} from "../oauth.js";

const SCOPE = "identity profile.name profile.username";

function queryString(request: FastifyRequest, key: string): string | undefined {
  const query = request.query as Record<string, unknown> | undefined;
  const raw = query?.[key];
  if (typeof raw === "string") return raw;
  if (Array.isArray(raw) && typeof raw[0] === "string") return raw[0];
  return undefined;
}

function fail(reply: FastifyReply, status: number, message: string) {
  return reply.code(status).type("text/html; charset=utf-8").send(
    `<!doctype html><html lang="es"><head><meta charset="utf-8"><title>ReciclASO POP</title></head>` +
      `<body><main style="max-width:34rem;margin:0 auto;padding:3rem 1.25rem;font-family:system-ui,sans-serif">` +
      `<h1>No se pudo entrar</h1><p>${message}</p><p><a href="/">Volver al feed</a></p>` +
      `</main></body></html>`,
  );
}

function redirectUri(config: { publicOrigin: string }): string {
  return `${config.publicOrigin.replace(/\/+$/, "")}/auth/callback`;
}

/**
 * Escapa un valor para incrustarlo en un literal JS entre comillas.
 * `JSON.stringify` no basta: `</script>` cierra la etiqueta aunque esté dentro
 * de una cadena. Se escapan `<`, `>`, `&` y los separadores U+2028/2029.
 */
function jsString(value: string): string {
  return JSON.stringify(value)
    .replace(/</g, "\u003c")
    .replace(/>/g, "\u003e")
    .replace(/&/g, "\u0026")
    .replace(new RegExp("[\u2028\u2029]", "g"), (ch) =>
      ch.charCodeAt(0) === 0x2028 ? "\u2028" : "\u2029",
    );
}

/** Escapa texto para HTML (nombre visible del perfil). */
function escapeHtml(value: string): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export async function registerAuthRoutes(
  app: FastifyInstance,
  ctx: AppContext,
): Promise<void> {
  const { config } = ctx;

  /**
   * GET /auth/login — inicia el OAuth con PKCE. El verifier y el state viajan
   * en una cookie httpOnly de 10 minutos; el navegador solo ve el 302.
   */
  app.get("/auth/login", async (request, reply) => {
    if (!config.oauthClientId) {
      return fail(
        reply,
        500,
        "Falta el cliente OAuth. Configura OAUTH_CLIENT_ID y OAUTH_CLIENT_SECRET en el servidor.",
      );
    }

    const { verifier, challenge, method } = newPkce();
    const state = newState();
    const next = sanitizeNext(queryString(request, "next"));

    setOauthCookie(reply, request, config, { state, verifier, next });

    const params = [
      "response_type=code",
      `client_id=${encodeURIComponent(config.oauthClientId)}`,
      `redirect_uri=${encodeURIComponent(redirectUri(config))}`,
      `scope=${encodeURIComponent(SCOPE)}`,
      `state=${encodeURIComponent(state)}`,
      `code_challenge=${encodeURIComponent(challenge)}`,
      `code_challenge_method=${encodeURIComponent(method)}`,
    ];

    return reply
      .code(302)
      .redirect(`${config.verificasoUrl}/oauth/authorize?${params.join("&")}`);
  });

  /**
   * GET /auth/callback — vuelta de VerificASO. Valida el state, canjea el
   * código con el secreto (solo servidor-a-servidor) y devuelve una página
   * que guarda el access_token en `localStorage` y redirige al feed.
   * El secreto nunca llega al navegador; el token sí (es Bearer de uso).
   */
  app.get("/auth/callback", async (request, reply) => {
    if (!config.oauthClientId || !config.oauthClientSecret) {
      return fail(
        reply,
        500,
        "Falta el cliente OAuth. Configura OAUTH_CLIENT_ID y OAUTH_CLIENT_SECRET en el servidor.",
      );
    }

    const code = queryString(request, "code") ?? "";
    const state = queryString(request, "state") ?? "";
    const transaction = readOauthCookie(request);
    clearOauthCookie(reply, request, config);

    if (!code || !state || !transaction || !safeEqual(state, transaction.state)) {
      return fail(
        reply,
        400,
        "La vuelta desde VerificASO no es válida o ha caducado. Vuelve a entrar desde el feed.",
      );
    }

    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri(config),
      client_id: config.oauthClientId,
      client_secret: config.oauthClientSecret,
      code_verifier: transaction.verifier,
    });

    let tokenResponse: Response;
    try {
      tokenResponse = await fetch(`${config.verificasoUrl}/api/oauth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: body.toString(),
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      return fail(
        reply,
        502,
        "No se pudo contactar con VerificASO para completar la entrada.",
      );
    }

    if (!tokenResponse.ok) {
      return fail(
        reply,
        502,
        "VerificASO no ha aceptado la entrada. Inténtalo de nuevo.",
      );
    }

    let accessToken = "";
    try {
      const payload = (await tokenResponse.json()) as {
        access_token?: unknown;
      };
      if (typeof payload.access_token === "string") {
        accessToken = payload.access_token.trim();
      }
    } catch {
      /* se trata abajo */
    }

    if (!accessToken) {
      return fail(
        reply,
        502,
        "VerificASO no ha devuelto un token válido. Inténtalo de nuevo.",
      );
    }

    // El token se valida antes de entregarlo al navegador.
    let profileName = "";
    try {
      const userinfo = await fetch(
        `${config.verificasoUrl}/api/oauth/userinfo`,
        {
          headers: {
            Accept: "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          signal: AbortSignal.timeout(8_000),
        },
      );
      if (!userinfo.ok) throw new Error("userinfo no válido");
      const identity = normalizeIdentity(await userinfo.json());
      if (!identity) throw new Error("perfil no válido");
      profileName = identity.display_name ?? identity.username ?? "";
    } catch {
      return fail(
        reply,
        502,
        "VerificASO no ha devuelto un perfil válido. Inténtalo de nuevo.",
      );
    }

    const next = transaction.next ?? "/";

    return reply.type("text/html; charset=utf-8").send(
      `<!doctype html><html lang="es"><head><meta charset="utf-8">` +
        `<meta name="viewport" content="width=device-width, initial-scale=1">` +
        `<title>Entrando en ReciclASO POP…</title></head><body>` +
        `<main style="max-width:34rem;margin:0 auto;padding:3rem 1.25rem;font-family:system-ui,sans-serif">` +
        `<p>Entrada correcta${profileName ? `, ${escapeHtml(profileName)}` : ""}. Abriendo el feed…</p>` +
        `</main><script>` +
        `try{localStorage.setItem("rso_token",${jsString(accessToken)});}catch(e){}` +
        `location.replace(${jsString(next)});` +
        `</script></body></html>`,
    );
  });
}
