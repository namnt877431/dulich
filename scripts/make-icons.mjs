#!/usr/bin/env node
// Tạo lại các icon PNG/ICO từ public/icons/icon.svg. Chạy khi đổi logo:
//   node scripts/make-icons.mjs
import { readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const svg = await readFile("public/icons/icon.svg", "utf8");
// Điện thoại tự bo góc: bản cho iOS phải phủ kín ô vuông
const square = svg.replace(' rx="116"', "");
// Android ("maskable"): launcher cắt theo hình riêng, còn màn chào thì không bo góc.
// Đặt logo tròn trong vùng an toàn 80%, trên nền trùng background_color của manifest.
const SPLASH = "#FFE3CB";
const round = svg
  .replace('<rect width="512" height="512" rx="116"/>', '<circle cx="256" cy="256" r="256"/>')
  .replace('<g clip-path="url(#tile)">', `<rect width="512" height="512" fill="${SPLASH}"/><g transform="translate(51.2 51.2) scale(.8)"><g clip-path="url(#tile)">`)
  .replace("</svg>", "</g></svg>");

const png = (source, size) =>
  sharp(Buffer.from(source), { density: (72 * size) / 512 * 4 }).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

await writeFile("public/icons/icon-192.png", await png(svg, 192));
await writeFile("public/icons/icon-512.png", await png(svg, 512));
await writeFile("public/icons/maskable-round-512.png", await png(round, 512));
await writeFile("public/icons/apple-touch-icon.png", await png(square, 180));

// favicon.ico chứa PNG 48px
const small = await png(svg, 48);
const head = Buffer.alloc(22);
head.writeUInt16LE(1, 2);
head.writeUInt16LE(1, 4);
head.writeUInt8(48, 6);
head.writeUInt8(48, 7);
head.writeUInt16LE(1, 10);
head.writeUInt16LE(32, 12);
head.writeUInt32LE(small.length, 14);
head.writeUInt32LE(22, 18);
await writeFile("src/app/favicon.ico", Buffer.concat([head, small]));
