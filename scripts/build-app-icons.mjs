#!/usr/bin/env node
/**
 * 生成 PWA 图标、favicon 与 App Store 图标。
 * 源图：app-store-assets/AppIcon-source.png（1024×1024，已去黑边/圆角补底的王冠雷达图标）。
 * 改图标时只需替换 AppIcon-source.png，再运行：node scripts/build-app-icons.mjs
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public', 'icons');
const PUBLIC = path.join(ROOT, 'public');
const SOURCE = path.join(ROOT, 'app-store-assets', 'AppIcon-source.png');

const meta = await sharp(SOURCE).metadata();
if (meta.width !== meta.height || !meta.width) throw new Error(`图标源必须是正方形：${meta.width}x${meta.height}`);

await fs.mkdir(OUT, { recursive: true });

async function png(size, file) {
  await sharp(SOURCE).resize(size, size, { fit: 'cover' }).png({ compressionLevel: 9 }).toFile(file);
}

async function maskable(size, file) {
  // maskable 安全区：内容缩到 84%，四周填满与图标底色相近的浅蓝
  const inner = Math.round(size * 0.84);
  const offset = Math.round((size - inner) / 2);
  const bg = '#E9F2FE';
  const layer = await sharp(SOURCE).resize(inner, inner, { fit: 'cover' }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: bg } })
    .composite([{ input: layer, left: offset, top: offset }])
    .png({ compressionLevel: 9 })
    .toFile(file);
}

await png(192, path.join(OUT, 'icon-192.png'));
await png(512, path.join(OUT, 'icon-512.png'));
await maskable(512, path.join(OUT, 'icon-maskable-512.png'));
await png(180, path.join(OUT, 'apple-touch-icon.png'));
await png(32, path.join(OUT, 'favicon-32.png'));
await png(48, path.join(OUT, 'favicon-48.png'));

// favicon.svg：内嵌 128px PNG（保持与原 SVG 引用路径兼容）
const favPng = await sharp(SOURCE).resize(128, 128, { fit: 'cover' }).png({ compressionLevel: 9 }).toBuffer();
const favSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64"><image width="64" height="64" href="data:image/png;base64,${favPng.toString('base64')}"/></svg>`;
await fs.writeFile(path.join(PUBLIC, 'favicon.svg'), favSvg, 'utf8');

// app-icon.ico（Windows 桌面快捷方式）：16/32/48/64/128/256，PNG-in-ICO
const icoSizes = [16, 32, 48, 64, 128, 256];
const icoImages = await Promise.all(icoSizes.map((s) => sharp(SOURCE).resize(s, s, { fit: 'cover' }).png({ compressionLevel: 9 }).toBuffer()));
const header = Buffer.alloc(6 + 16 * icoSizes.length);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(icoSizes.length, 4);
let offset = header.length;
icoSizes.forEach((size, index) => {
  const entry = 6 + 16 * index;
  header.writeUInt8(size >= 256 ? 0 : size, entry);
  header.writeUInt8(size >= 256 ? 0 : size, entry + 1);
  header.writeUInt8(0, entry + 2);
  header.writeUInt8(0, entry + 3);
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(icoImages[index].length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += icoImages[index].length;
});
await fs.writeFile(path.join(OUT, 'app-icon.ico'), Buffer.concat([header, ...icoImages]));

// App Store Connect 要求 1024×1024、不透明、无圆角
const storeDir = path.join(ROOT, 'app-store-assets');
await fs.mkdir(storeDir, { recursive: true });
await sharp(SOURCE).resize(1024, 1024, { fit: 'cover' }).flatten({ background: '#EEF5FE' }).png({ compressionLevel: 9 }).toFile(path.join(storeDir, 'AppIcon-1024.png'));

console.log('PWA 图标、favicon 与 App Store 图标已从 AppIcon-source.png 生成');
