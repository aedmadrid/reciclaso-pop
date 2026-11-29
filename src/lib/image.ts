import { Platform } from "react-native";

/** Tope del cliente: las fotos se suben a WebP ≤ 150 KB para ahorrar datos. */
export const MAX_PHOTO_BYTES = 150 * 1024;

/** Lado mayor al que se reduce la foto antes de comprimir. */
const MAX_SIDE = 1600;

export interface PickerAssetLike {
  uri: string;
  fileName?: string | null;
  mimeType?: string | null;
  file?: File | null;
  width?: number;
  height?: number;
}

export interface PreparedPhoto {
  /** URI para previsualizar (blob: en web, file: en nativo). */
  uri: string;
  name: string;
  type: string;
  /** Tamaño final en bytes, si se conoce. */
  size?: number;
  /** Fichero web listo para `FormData`. */
  file?: File;
}

function baseName(name: string): string {
  return name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]+/g, "-") || "foto";
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, "image/webp", quality);
  });
}

interface LoadedImage {
  source: CanvasImageSource;
  width: number;
  height: number;
  release: () => void;
}

async function loadImage(blob: Blob): Promise<LoadedImage> {
  if (typeof createImageBitmap === "function") {
    const bitmap = await createImageBitmap(blob);
    return {
      source: bitmap,
      width: bitmap.width,
      height: bitmap.height,
      release: () => bitmap.close(),
    };
  }

  const url = URL.createObjectURL(blob);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error("No se pudo leer la foto."));
      element.src = url;
    });

    return {
      source: image,
      width: image.naturalWidth,
      height: image.naturalHeight,
      release: () => URL.revokeObjectURL(url),
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

/**
 * Recompresión en el cliente a WebP ≤ 150 KB. Reduce el lado mayor y baja la
 * calidad por pasos; si no cabe, devuelve el mejor intento para que la UI
 * avise en vez de subir una foto enorme.
 */
async function compressToWebp(blob: Blob): Promise<Blob> {
  const image = await loadImage(blob);
  let best: Blob | null = null;
  let bestSide = 0;

  try {
    const sides = [MAX_SIDE, 1280, 1024, 800, 640, 480];
    const qualities = [0.82, 0.72, 0.62, 0.52, 0.44, 0.36];

    for (const side of sides) {
      const scale = Math.min(1, side / Math.max(image.width, image.height));
      const width = Math.max(1, Math.round(image.width * scale));
      const height = Math.max(1, Math.round(image.height * scale));

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d");
      if (!context) break;

      context.drawImage(image.source, 0, 0, width, height);

      for (const quality of qualities) {
        const candidate = await canvasToBlob(canvas, quality);
        if (!candidate) continue;

        if (!best || candidate.size < best.size) {
          best = candidate;
          bestSide = side;
        }
        if (candidate.size <= MAX_PHOTO_BYTES) return candidate;
      }

      // Si ya se ha reducido bastante, no merece la pena seguir bajando.
      if (best && bestSide <= 640) break;
    }
  } finally {
    image.release();
  }

  if (!best) throw new Error("No se pudo procesar la foto.");
  return best;
}

/**
 * Prepara una foto del selector. En web la recomprime a WebP; en nativo
 * devuelve la URI original (el servidor vuelve a reencodar siempre).
 */
export async function preparePhoto(
  asset: PickerAssetLike,
): Promise<PreparedPhoto> {
  const name = baseName(asset.fileName ?? "foto");

  if (Platform.OS === "web") {
    let blob: Blob;
    if (asset.file) {
      blob = asset.file;
    } else {
      const response = await fetch(asset.uri);
      blob = await response.blob();
    }
    const webp = await compressToWebp(blob);
    const file = new File([webp], `${name}.webp`, { type: "image/webp" });

    return {
      uri: URL.createObjectURL(file),
      name: file.name,
      type: "image/webp",
      size: file.size,
      file,
    };
  }

  const extension = asset.fileName?.match(/\.[^.]+$/)?.[0] ?? ".jpg";
  return {
    uri: asset.uri,
    name: `${name}${extension}`,
    type: asset.mimeType ?? "image/jpeg",
  };
}

/** Libera una URL `blob:` creada para la previsualización. */
export function releasePreparedPhoto(photo: PreparedPhoto): void {
  if (Platform.OS === "web" && photo.uri.startsWith("blob:")) {
    URL.revokeObjectURL(photo.uri);
  }
}
