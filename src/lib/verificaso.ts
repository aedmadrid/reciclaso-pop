import { VERIFICASO_URL } from "./config.ts";

export { VERIFICASO_URL };

/** Respuesta del endpoint de login de la app. */
export interface LoginResponse {
  token: string;
}

/**
 * Perfil devuelto por `/api/app/whoami`. VerificASO puede añadir más campos;
 * los opcionales permiten mostrar lo que haya sin romper la app.
 */
export interface VerificasoProfile {
  id?: string | number;
  email?: string | null;
  name?: string | null;
  display_name?: string | null;
  username?: string | null;
  avatar_url?: string | null;
  [key: string]: unknown;
}

/** Error con el status HTTP para poder distinguir credenciales de red. */
export class VerificasoError extends Error {
  readonly status: number;
  readonly code?: string;

  constructor(message: string, status = 0, code?: string) {
    super(message);
    this.name = "VerificasoError";
    this.status = status;
    this.code = code;
  }
}

interface ErrorBody {
  error?: string;
  code?: string;
  message?: string;
}

function defaultMessage(status: number): string {
  switch (status) {
    case 400:
      return "La solicitud no es válida.";
    case 401:
      return "Correo o contraseña incorrectos.";
    case 403:
      return "No tienes permiso para acceder.";
    case 404:
      return "El servicio de VerificASO no está disponible.";
    case 429:
      return "Demasiados intentos. Espera un momento e inténtalo de nuevo.";
    default:
      return status >= 500
        ? "VerificASO ha fallado. Inténtalo de nuevo más tarde."
        : "No se pudo completar la operación.";
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  let response: Response;

  try {
    response = await fetch(`${VERIFICASO_URL}${path}`, init);
  } catch {
    throw new VerificasoError(
      "No se pudo conectar con VerificASO. Revisa tu conexión.",
      0,
    );
  }

  const text = await response.text();
  let body: unknown = null;
  if (text) {
    try {
      body = JSON.parse(text) as unknown;
    } catch {
      body = null;
    }
  }

  if (!response.ok) {
    const data = (body ?? {}) as ErrorBody;
    const message =
      data.message?.trim() ||
      data.error?.trim() ||
      defaultMessage(response.status);
    throw new VerificasoError(message, response.status, data.code);
  }

  return body as T;
}

/**
 * POST /api/app/login → { token }
 * El token es la sesión que se guarda en SecureStore y se inyecta en los
 * webviews de la casa.
 */
export async function login(
  email: string,
  password: string,
): Promise<LoginResponse> {
  const data = await request<Partial<LoginResponse>>("/api/app/login", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });

  if (!data || typeof data.token !== "string" || data.token.length === 0) {
    throw new VerificasoError(
      "VerificASO no devolvió una sesión válida.",
      0,
    );
  }

  return { token: data.token };
}

/** GET /api/app/whoami con `Authorization: Bearer <token>`. */
export async function whoami(token: string): Promise<VerificasoProfile> {
  const data = await request<
    VerificasoProfile & { user?: VerificasoProfile }
  >("/api/app/whoami", {
    headers: {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
    },
  });

  if (data && typeof data.user === "object" && data.user !== null) {
    return data.user;
  }

  return data ?? {};
}

/** Mensaje legible para el formulario de login. */
export function loginErrorMessage(error: unknown): string {
  if (error instanceof VerificasoError) {
    if (error.status === 401) return "Correo o contraseña incorrectos.";
    return error.message;
  }
  return "No se pudo iniciar sesión. Inténtalo de nuevo.";
}
