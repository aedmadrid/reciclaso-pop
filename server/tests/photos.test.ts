import { randomBytes } from "node:crypto";
import { describe, expect, test } from "bun:test";
import sharp from "sharp";
import {
  MAX_PHOTO_BYTES,
  MAX_PHOTO_DIMENSION,
  processPhoto,
} from "../src/photos";

describe("reencodado de fotos con sharp", () => {
  test(
    "siempre WebP, lado mayor <= 1600 y <= 150 KB, sin EXIF",
    async () => {
      const width = 2_000;
      const height = 1_500;
      const noise = randomBytes(width * height * 3);

      const jpeg = await sharp(noise, {
        raw: { width, height, channels: 3 },
      })
        .jpeg({ quality: 98 })
        .withMetadata({
          exif: { IFD0: { Make: "ReciclASO", Model: "Test" } },
        })
        .toBuffer();

      const processed = await processPhoto(jpeg);

      expect(processed.bytes).toBeLessThanOrEqual(MAX_PHOTO_BYTES);
      expect(processed.data.length).toBe(processed.bytes);
      expect(Math.max(processed.width, processed.height)).toBeLessThanOrEqual(
        MAX_PHOTO_DIMENSION,
      );

      const metadata = await sharp(processed.data).metadata();
      expect(metadata.format).toBe("webp");
      expect(metadata.exif).toBeUndefined();
    },
    30_000,
  );

  test("rechaza un fichero que no es una imagen", async () => {
    await expect(processPhoto(Buffer.from("no soy una imagen"))).rejects.toMatchObject(
      { code: "foto_invalida", statusCode: 422 },
    );
  });
});
