#!/usr/bin/env node
/** 生成 PWA 图标与 favicon（原创雷达 + ¥ 标识）。 */
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const OUT = path.join(ROOT, 'public', 'icons');
const PUBLIC = path.join(ROOT, 'public');

const iconSvg = (size = 512) => `
<svg width="${size}" height="${size}" viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bg" cx="82%" cy="6%" r="112%">
      <stop offset="0%" stop-color="#6FCBFF"/>
      <stop offset="48%" stop-color="#1E8FE0"/>
      <stop offset="100%" stop-color="#0A3E66"/>
    </radialGradient>
    <linearGradient id="sweep" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#EAF9FF" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#EAF9FF" stop-opacity="0"/>
    </linearGradient>
    <filter id="soft" x="-40%" y="-40%" width="180%" height="180%">
      <feGaussianBlur stdDeviation="10"/>
    </filter>
  </defs>
  <rect width="512" height="512" fill="url(#bg)"/>
  <circle cx="256" cy="256" r="224" fill="none" stroke="#EAF9FF" stroke-opacity="0.10" stroke-width="2"/>
  <circle cx="256" cy="256" r="172" fill="none" stroke="#EAF9FF" stroke-opacity="0.18" stroke-width="2"/>
  <circle cx="256" cy="256" r="120" fill="none" stroke="#EAF9FF" stroke-opacity="0.32" stroke-width="3"/>
  <path d="M256 256 L256 32 A224 224 0 0 1 449 128 Z" fill="url(#sweep)" opacity="0.45"/>
  <path d="M256 84 A172 172 0 0 1 414 180" fill="none" stroke="#EAF9FF" stroke-width="10" stroke-linecap="round"/>
  <path d="M256 136 A120 120 0 0 1 362 196" fill="none" stroke="#EAF9FF" stroke-width="5" stroke-linecap="round" stroke-opacity="0.75"/>
  <circle cx="405" cy="164" r="34" fill="#FF7A52" opacity="0.22" filter="url(#soft)"/>
  <circle cx="405" cy="164" r="20" fill="#FF7A52"/>
  <circle cx="405" cy="164" r="30" fill="none" stroke="#FF7A52" stroke-opacity="0.4" stroke-width="3"/>
  <circle cx="256" cy="256" r="78" fill="#F8FCFF"/>
  <circle cx="256" cy="256" r="78" fill="none" stroke="#C8F0FF" stroke-opacity="0.65" stroke-width="3"/>
  <g stroke="#0A3556" stroke-width="13" stroke-linecap="round" stroke-linejoin="round" fill="none">
    <path d="M220 214 L256 256 L292 214"/>
    <path d="M256 256 V310"/>
    <path d="M224 268 H288"/>
    <path d="M224 291 H288"/>
  </g>
</svg>`;

const faviconSvg = iconSvg(64).replace('<svg width="64" height="64"', '<svg width="64" height="64"');

await fs.mkdir(OUT, { recursive: true });
const svgBuffer = Buffer.from(iconSvg(512), 'utf8');

async function png(size, file, maskable = false) {
  let img = sharp(svgBuffer).resize(size, size);
  if (maskable) {
    // 留出安全区：内容缩到 84%
    const inner = Math.round(size * 0.84);
    const canvas = sharp({
      create: { width: size, height: size, channels: 4, background: '#0A3E66' },
    });
    const layer = await sharp(svgBuffer).resize(inner, inner).png().toBuffer();
    const offset = Math.round((size - inner) / 2);
    await canvas.composite([{ input: layer, left: offset, top: offset }]).png().toFile(file);
    return;
  }
  await img.png().toFile(file);
}

await png(192, path.join(OUT, 'icon-192.png'));
await png(512, path.join(OUT, 'icon-512.png'));
await png(512, path.join(OUT, 'icon-maskable-512.png'), true);
await png(180, path.join(OUT, 'apple-touch-icon.png'));
await png(32, path.join(OUT, 'favicon-32.png'));
await png(48, path.join(OUT, 'favicon-48.png'));
await fs.writeFile(path.join(PUBLIC, 'favicon.svg'), iconSvg(64), 'utf8');

// App Store Connect 要求 1024×1024、不透明、无圆角
const storeDir = path.join(ROOT, 'app-store-assets');
await fs.mkdir(storeDir, { recursive: true });
await sharp(svgBuffer)
  .resize(1024, 1024)
  .flatten({ background: '#0A3E66' })
  .png()
  .toFile(path.join(storeDir, 'AppIcon-1024.png'));

console.log('PWA icons generated in public/icons；App Store 图标：app-store-assets/AppIcon-1024.png');
