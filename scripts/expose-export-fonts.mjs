/**
 * Comprobación del export de fuentes.
 *
 * Expo SDK 57 nombra los assets del bundle por su MD5 y sin extensión
 * (dist/assets/<md5>), aunque metadata.json conserve el tipo. Este script
 * comprueba que los dos TTF de assets/fonts están dentro del export y deja
 * copias con su nombre original en dist/assets/fonts para poder auditarlos
 * con `find dist -name '*.ttf'` (las copias salen también de public/).
 *
 * No sustituye a los assets del bundle: solo los expone con nombre legible.
 */
import { createHash } from "node:crypto";
import { copyFile, mkdir, readFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const dist = join(root, "dist");
const fonts = [
  "SchibstedGrotesk-VariableFont_wght.ttf",
  "StickNoBills-VariableFont_wght.ttf",
];

const outDir = join(dist, "assets", "fonts");
await mkdir(outDir, { recursive: true });

for (const font of fonts) {
  const source = join(root, "assets", "fonts", font);
  const bytes = await readFile(source);
  const hash = createHash("md5").update(bytes).digest("hex");
  const packed = join(dist, "assets", hash);

  try {
    await readFile(packed);
  } catch {
    throw new Error(
      `El export no contiene ${font} (esperado dist/assets/${hash}).`,
    );
  }

  await copyFile(packed, join(outDir, basename(font)));
  console.log(`ok ${font} ${bytes.length} bytes (md5 ${hash})`);
}
