import { copyFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(root, "public/icons/source.jpg");

const targets = [
  { name: "icon-192.png", size: 192 },
  { name: "icon-512.png", size: 512 },
  { name: "apple-touch-icon.png", size: 180 },
];

for (const { name, size } of targets) {
  await sharp(source).rotate().resize(size, size, { fit: "contain" }).png().toFile(join(root, "public/icons", name));
  console.log(`Generated public/icons/${name}`);
}

// Keep the complete square artwork inside the central 80% safe-zone circle.
const maskableArtwork = await sharp(source).rotate().resize(280, 280, { fit: "contain" }).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 3, background: "#101b36" } })
  .composite([{ input: maskableArtwork, gravity: "centre" }])
  .png().toFile(join(root, "public/icons/icon-maskable-512.png"));

const appleTouch = join(root, "public/icons/apple-touch-icon.png");
copyFileSync(appleTouch, join(root, "public/apple-touch-icon.png"));
copyFileSync(appleTouch, join(root, "src/app/apple-icon.png"));
copyFileSync(join(root, "public/icons/icon-512.png"), join(root, "src/app/icon.png"));
await sharp(source).rotate().resize(512, 512, { fit: "contain" }).png().toFile(join(root, "public/logo.png"));

// ICO container with PNG frames for browser tabs (no extra dependency).
const sizes = [16, 32, 48];
const frames = await Promise.all(sizes.map((size) => sharp(source).rotate().resize(size, size, { fit: "contain" }).ensureAlpha().png().toBuffer()));
const header = Buffer.alloc(6 + 16 * frames.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(frames.length, 4);
let offset = header.length;
frames.forEach((frame, index) => {
  const entry = 6 + 16 * index;
  header[entry] = sizes[index];
  header[entry + 1] = sizes[index];
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(frame.length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += frame.length;
});
writeFileSync(join(root, "src/app/favicon.ico"), Buffer.concat([header, ...frames]));
console.log("Generated maskable, Apple, Next.js, logo and favicon variants");
