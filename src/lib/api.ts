import { Platform } from "react-native";
import { API_URL } from "./config.ts";
import { readToken } from "./token.ts";
import {
  apiOrigin,
  feedPath,
  joinApi,
  mediaUrl as mediaUrlFor,
  personPath,
  resolveApiBase,
} from "./apiUrl.ts";
import type {
  FeedPage,
  GiftResult,
  Item,
  Me,
  Person,
} from "./types.ts";

/**
 * Base de la API: `/api` en web (mismo origen) y `EXPO_PUBLIC_API_URL` en
 * nativo. La exporta también `mediaUrl` para las fotos.
 */
export const API_BASE = resolveApiBase(Platform.OS === "web", API_URL);

export const API_ORIGIN = apiOrigin(API_BASE);

/** URL absoluta o relativa de una foto de `/media/:id`. */
export function mediaUrl(photoId: string): string {
  return mediaUrlFor(API_BASE, photoId);
}

/** Error de la API con su status y su código estable (`snake_case`). */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string | null;

  constructor(message: string, status = 0, code: string | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
  }
}

interface ErrorBody {
  error?: string;
  message?: string;
}

function fallbackMessage(status: number): string {
  switch (status) {
    case 401:
      return "Necesitas iniciar sesión con VerificASO para hacer esto.";
    case 403:
      return "Solo el autor puede realizar esta acción.";
    case 404:
      return "El reciclaje no existe o ya no está disponible.";
    case 409:
      return "Esta acción ya no se puede completar.";
    case 413:
      return "La foto es demasiado grande.";
    case 422:
      return "Los datos no son válidos.";
    case 429:
      return "Demasiadas solicitudes. Espera un momento e inténtalo de nuevo.";
    default:
      return status >= 500
        ? "ReciclASO POP ha fallado. Inténtalo de nuevo más tarde."
        : "No se pudo completar la operación.";
  }
}

async function request<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  if (!headers.has("Accept")) headers.set("Accept", "application/json");

  // El token de VerificASO es la única credencial: viaja como Bearer.
  const token = readToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  try {
    response = await fetch(joinApi(API_BASE, path), {
      ...init,
      headers,
    });
  } catch {
    throw new ApiError(
      "No se pudo conectar con ReciclASO POP. Revisa tu conexión.",
      0,
    );
  }

  const text = await response.text().catch(() => "");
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
      (typeof data.message === "string" && data.message.trim()) ||
      (typeof data.error === "string" && data.error.trim()) ||
      fallbackMessage(response.status);
    throw new ApiError(
      message,
      response.status,
      typeof data.error === "string" ? data.error : null,
    );
  }

  // Nunca se entrega `null` a la UI: una respuesta 200 tiene que ser un
  // objeto JSON con datos.
  if (typeof body !== "object" || body === null || Array.isArray(body)) {
    throw new ApiError(
      "La API no ha respondido con datos. Inténtalo de nuevo.",
      response.status,
      "respuesta_invalida",
    );
  }

  return body as T;
}

function jsonInit(method: string, payload?: unknown): RequestInit {
  return {
    method,
    headers: { "Content-Type": "application/json" },
    body: payload === undefined ? undefined : JSON.stringify(payload),
  };
}

/** Foto lista para subir: `File` en web, descriptor de URI en nativo. */
export type UploadPhoto =
  | File
  | { uri: string; name: string; type: string };

export interface NewItemInput {
  title: string;
  description: string;
  photos: UploadPhoto[];
}

/** GET /api/feed */
export function getFeed(
  cursor: string | null = null,
  limit = 20,
): Promise<FeedPage> {
  return request<FeedPage>(feedPath(cursor, limit));
}

/** GET /api/items/:id */
export function getItem(id: string): Promise<Item> {
  return request<Item>(`/items/${encodeURIComponent(id)}`);
}

/** GET /api/me */
export function getMe(): Promise<Me> {
  return request<Me>("/me");
}

/** GET /api/people/:username */
export function getPerson(username: string): Promise<Person> {
  return request<Person>(personPath(username));
}

/** POST /api/items/:id/report */
export function reportItem(
  id: string,
  reason?: string,
): Promise<{ ok: true; reported: true; already: boolean; reports: number }> {
  return request(`/items/${encodeURIComponent(id)}/report`, jsonInit("POST", reason ? { reason } : {}));
}

/** GET /api/admin/reported (solo admins) */
export function getReportedItems(): Promise<{ items: import("./types.ts").Item[] }> {
  return request("/admin/reported");
}

/** POST /api/admin/items/:id/retire (solo admins) */
export function retireItem(id: string): Promise<{ ok: true }> {
  return request(`/admin/items/${encodeURIComponent(id)}/retire`, {
    method: "POST",
  });
}

/** POST /api/admin/items/:id/dismiss-reports (solo admins) */
export function dismissReports(
  id: string,
): Promise<{ ok: true; removed: number }> {
  return request(`/admin/items/${encodeURIComponent(id)}/dismiss-reports`, {
    method: "POST",
  });
}

/** GET /api/karma/top */
export function getKarmaTop(
  limit = 20,
): Promise<{ users: import("./types.ts").TopKarmaUser[] }> {
  return request(`/karma/top?limit=${limit}`);
}

/** POST /api/items (multipart) */
export async function createItem(input: NewItemInput): Promise<Item> {
  const form = new FormData();
  form.append("title", input.title);
  form.append("description", input.description);
  for (const photo of input.photos) {
    form.append("photos", photo as unknown as Blob);
  }

  const result = await request<{ item: Item }>("/items", {
    method: "POST",
    body: form,
  });
  return result.item;
}

/** POST /api/items/:id/gift */
export function giftItem(
  id: string,
  receiver: string,
): Promise<GiftResult> {
  return request<GiftResult>(
    `/items/${encodeURIComponent(id)}/gift`,
    jsonInit("POST", { receiver }),
  );
}

/** POST /api/items/:id/delete */
export async function deleteItem(id: string): Promise<Item> {
  const result = await request<{ item: Item }>(
    `/items/${encodeURIComponent(id)}/delete`,
    { method: "POST" },
  );
  return result.item;
}

/** POST /api/items/:id/update — editar título/descr. y opcionalmente fotos. */
export async function updateItem(
  id: string,
  input: { title: string; description: string; photos?: File[] | null },
): Promise<Item> {
  const hasPhotos = Boolean(input.photos && input.photos.length > 0);
  if (hasPhotos) {
    const form = new FormData();
    form.append("title", input.title);
    form.append("description", input.description);
    for (const photo of input.photos!) form.append("photos", photo as unknown as Blob);
    const result = await request<{ item: Item }>(
      `/items/${encodeURIComponent(id)}/update`,
      { method: "POST", body: form },
    );
    return result.item;
  }
  const result = await request<{ item: Item }>(
    `/items/${encodeURIComponent(id)}/update`,
    jsonInit("POST", { title: input.title, description: input.description }),
  );
  return result.item;
}

/** POST /api/items/:id/favorite — sincroniza el favorito para el conteo. */
export function setItemFavorite(
  id: string,
  favorite: boolean,
  clientId?: string,
): Promise<{ favorites_count: number }> {
  return request<{ favorites_count: number }>(
    `/items/${encodeURIComponent(id)}/favorite`,
    jsonInit("POST", { favorite, client_id: clientId }),
  );
}

/** Mensaje legible para cualquier error de la API. */
export function messageForError(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message.trim()) return error.message;
  return "No se pudo completar la operación. Inténtalo de nuevo.";
}
