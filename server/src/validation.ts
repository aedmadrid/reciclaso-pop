import { AppError, errors } from "./errors.js";

/** Longitud en puntos de código, como `char_length` de Postgres. */
export function textLength(value: string): number {
  return [...value].length;
}

export interface ItemFieldsInput {
  title: unknown;
  description: unknown;
  photoCount: number;
}

export interface ItemFields {
  title: string;
  description: string;
}

/**
 * Validación pura de los campos de POST /api/items. Devuelve el error de
 * aplicación concreto para que la ruta solo tenga que lanzarlo.
 */
export function validateItemFields(
  input: ItemFieldsInput,
): { ok: true; value: ItemFields } | { ok: false; error: AppError } {
  const title =
    typeof input.title === "string" ? input.title.trim() : "";
  const description =
    typeof input.description === "string" ? input.description.trim() : "";

  if (textLength(title) < 3 || textLength(title) > 80) {
    return { ok: false, error: errors.tituloInvalido() };
  }

  if (textLength(description) < 3 || textLength(description) > 600) {
    return { ok: false, error: errors.descripcionInvalida() };
  }

  if (
    !Number.isInteger(input.photoCount) ||
    input.photoCount < 1 ||
    input.photoCount > 3
  ) {
    return { ok: false, error: errors.fotosInvalidas() };
  }

  return { ok: true, value: { title, description } };
}

/** @usuario → usuario (sin @), recortado. */
export function normalizeUsername(value: string): string {
  const trimmed = value.trim();
  return trimmed.startsWith("@") ? trimmed.slice(1).trim() : trimmed;
}

export interface ReceiverInput {
  kind: "username" | "sub";
  value: string;
}

/**
 * Interpreta el campo `receiver` del regalo: `@usuario` o un `<sub>`.
 * Devuelve null si no hay nada utilizable.
 */
export function parseReceiver(value: unknown): ReceiverInput | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;

  if (trimmed.startsWith("@")) {
    const username = normalizeUsername(trimmed);
    return username.length > 0 ? { kind: "username", value: username } : null;
  }

  return { kind: "sub", value: trimmed };
}
