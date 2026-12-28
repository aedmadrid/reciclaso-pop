import { randomUUID } from "node:crypto";
import { mkdir, readdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { errors } from "./errors.js";

export const MAX_UPLOAD_BYTES = 8 * 1024 * 1024;
export const MAX_PHOTO_DIMENSION = 1_600;
export const MAX_PHOTO_BYTES = 150 * 1024;
export const MIN_WEBP_QUALITY = 40;

export interface ProcessedPhoto {
  data: Buffer;
  bytes: number;
  width: number;
  height: number;
}

export interface StoredPhoto extends ProcessedPhoto {
  file: string;
}

function pipeline(input: Buffer, dimension: number): sharp.Sharp {
  return sharp(input, {
    failOn: "error",
    limitInputPixels: 50_000_000,
    animated: false,
  })
    .rotate() // aplica la orientación EXIF y luego se descarta la metadata
    .resize({
      width: dimension,
      height: dimension,
      fit: "inside",
      withoutEnlargement: true,
    });
}

/**
 * Reencoda SIEMPRE a WebP: lado mayor ≤ 1600, EXIF fuera, y baja la calidad
 * (mínimo 40) hasta que pese ≤ 150 KB. Si a calidad 40 aún pesa demasiado,
 * reduce además el lado mayor para cumplir el límite.
 */
export async function processPhoto(input: Buffer): Promise<ProcessedPhoto> {
  if (input.length === 0) throw errors.fotoInvalida();

  try {
    let dimension = MAX_PHOTO_DIMENSION;
    let quality = 82;
    let output: { data: Buffer; info: sharp.OutputInfo };

    for (;;) {
      output = await pipeline(input, dimension)
        .webp({ quality, effort: 4 })
        .toBuffer({ resolveWithObject: true });

      if (output.info.size <= MAX_PHOTO_BYTES) break;

      if (quality > MIN_WEBP_QUALITY) {
        quality = Math.max(MIN_WEBP_QUALITY, quality - 8);
        continue;
      }

      // Suelo de calidad: se reduce el tamaño para no entregar fotos enormes.
      if (dimension <= 640) break;
      dimension = Math.max(640, Math.round(dimension * 0.85));
    }

    return {
      data: output.data,
      bytes: output.data.length,
      width: output.info.width,
      height: output.info.height,
    };
  } catch {
    throw errors.fotoInvalida();
  }
}

/** Escribe el WebP en el volumen privado de fotos con un nombre opaco. */
export async function storePhoto(
  photosDir: string,
  photo: ProcessedPhoto,
): Promise<StoredPhoto> {
  await mkdir(photosDir, { recursive: true });
  const file = `${randomUUID()}.webp`;
  await writeFile(path.join(photosDir, file), photo.data);
  return { ...photo, file };
}

export async function removePhotoFile(
  photosDir: string,
  file: string,
): Promise<void> {
  try {
    await unlink(path.join(photosDir, path.basename(file)));
  } catch (error) {
    if ((error as { code?: string }).code !== "ENOENT") throw error;
  }
}

/** Ruta real de un fichero del volumen (nunca se sirve el directorio). */
export function photoFilePath(photosDir: string, file: string): string {
  return path.join(photosDir, path.basename(file));
}

/**
 * Borra del volumen las fotos que ya no están referenciadas en la BD.
 * Así se eliminan huérfanos (p. ej. tras vaciar artículos) sin tocar
 * las fotos que siguen en uso.
 */
export async function cleanupOrphanPhotos(
  pool: { query: (sql: string) => Promise<{ rows: Array<{ file: string }> }> },
  photosDir: string,
): Promise<number> {
  let files: string[];
  try {
    files = await readdir(photosDir);
  } catch (error) {
    if ((error as { code?: string }).code === "ENOENT") return 0;
    throw error;
  }

  const referenced = await pool.query("select file from item_photos");
  const keep = new Set(referenced.rows.map((row) => row.file));

  let removed = 0;
  for (const file of files) {
    if (!file.endsWith(".webp")) continue;
    if (keep.has(file)) continue;
    try {
      await unlink(path.join(photosDir, file));
      removed += 1;
    } catch (error) {
      if ((error as { code?: string }).code !== "ENOENT") throw error;
    }
  }
  return removed;
}
