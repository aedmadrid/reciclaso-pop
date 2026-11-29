const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface Cursor {
  createdAt: string;
  id: string;
}

export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

/**
 * Cursor de paginación estable: `created_at ISO,id`. La fecha ISO que genera
 * `toISOString()` acaba en Z y no contiene caracteres problemáticos en query.
 */
export function encodeCursor(createdAt: Date | string, id: string): string {
  const iso =
    createdAt instanceof Date ? createdAt.toISOString() : new Date(createdAt).toISOString();
  return `${iso},${id}`;
}

/** Devuelve null si el cursor no tiene forma válida. */
export function decodeCursor(raw: string): Cursor | null {
  const separator = raw.lastIndexOf(",");
  if (separator <= 0) return null;

  const datePart = raw.slice(0, separator).trim();
  const id = raw.slice(separator + 1).trim();
  if (datePart.length === 0 || !isUuid(id)) return null;

  const parsed = new Date(datePart);
  if (Number.isNaN(parsed.getTime())) return null;

  return { createdAt: parsed.toISOString(), id };
}

/** Límite de página: entero entre 1 y 50 (20 por defecto). */
export function parseLimit(raw: unknown): number {
  const value =
    typeof raw === "string" ? Number.parseInt(raw, 10) : Number.NaN;
  if (!Number.isFinite(value)) return 20;
  return Math.min(50, Math.max(1, Math.trunc(value)));
}
