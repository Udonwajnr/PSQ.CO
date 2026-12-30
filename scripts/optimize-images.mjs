/**
 * Converts every JPEG and PNG in public/images to WebP, at most 2400px wide.
 *
 *   npm run images
 *
 * The original moves to image-originals/ (not in Git, never served), because
 * WebP at this quality cannot be turned back into it.
 */
import { mkdir, readdir, rename, stat } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";

const SOURCE = "public/images";
const ORIGINALS = "image-originals";
const MAX_WIDTH = 2400;
const QUALITY = 82; // next/image compresses again for each screen, so stay above its 75.

const exists = (file) =>
  stat(file).then(
    () => true,
    () => false,
  );
const megabytes = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

const entries = await readdir(SOURCE, { recursive: true });
const files = entries.filter((file) => /\.(jpe?g|png)$/i.test(file));
let before = 0;
let after = 0;

for (const file of files) {
  const input = path.join(SOURCE, file);
  const output = input.replace(/\.\w+$/, ".webp");
  const original = path.join(ORIGINALS, file);
  if (await exists(original)) throw new Error(`${original} already exists. Rename the new file first.`);

  before += (await stat(input)).size;
  const result = await sharp(input)
    .rotate() // Apply the camera's orientation before the metadata is dropped.
    .resize({ width: MAX_WIDTH, withoutEnlargement: true })
    .webp({ quality: QUALITY, effort: 6 })
    .toFile(output);
  after += result.size;

  await mkdir(path.dirname(original), { recursive: true });
  await rename(input, original);
}

process.stdout.write(
  files.length === 0
    ? "Nothing to convert.\n"
    : `Converted ${files.length} images: ${megabytes(before)} to ${megabytes(after)}.\n`,
);
