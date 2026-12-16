#!/usr/bin/env node
/** 生成 iOS App 图标与启动图（与 Android/PWA 使用同一套视觉）。 */
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const ICON = path.join(ROOT, 'app-store-assets', 'AppIcon-1024.png');
const APPICON_DIR = path.join(ROOT, 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset');
const SPLASH_DIR = path.join(ROOT, 'ios', 'App', 'App', 'Assets.xcassets', 'Splash.imageset');

await fs.mkdir(APPICON_DIR, { recursive: true });
await fs.mkdir(SPLASH_DIR, { recursive: true });

// 1) App 图标：直接使用 1024×1024 不透明图标
await fs.copyFile(ICON, path.join(APPICON_DIR, 'AppIcon-512@2x.png'));

// 2) 启动图：天蓝/深海蓝底 + 雷达圆环 + 居中图标（2732×2732，兼容各尺寸启动屏）
const splashSvg = `
<svg width="2732" height="2732" viewBox="0 0 2732 2732" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <radialGradient id="bg" cx="50%" cy="42%" r="75%">
      <stop offset="0%" stop-color="#2F93D8"/>
      <stop offset="46%" stop-color="#14557F"/>
      <stop offset="100%" stop-color="#051A2C"/>
    </radialGradient>
    <radialGradient id="glow" cx="50%" cy="45%" r="46%">
      <stop offset="0%" stop-color="#9FE1FF" stop-opacity="0.26"/>
      <stop offset="70%" stop-color="#9FE1FF" stop-opacity="0.06"/>
      <stop offset="100%" stop-color="#9FE1FF" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="2732" height="2732" fill="url(#bg)"/>
  <circle cx="1366" cy="1366" r="900" fill="url(#glow)"/>
  <circle cx="1366" cy="1366" r="720" fill="none" stroke="#9FE1FF" stroke-opacity="0.12" stroke-width="3"/>
  <circle cx="1366" cy="1366" r="540" fill="none" stroke="#9FE1FF" stroke-opacity="0.20" stroke-width="3"/>
  <circle cx="1366" cy="1366" r="380" fill="none" stroke="#9FE1FF" stroke-opacity="0.30" stroke-width="4"/>
  <path d="M1366 1366 L1366 646 A720 720 0 0 1 1969 989 Z" fill="#9FE1FF" fill-opacity="0.10"/>
  <path d="M1366 826 A540 540 0 0 1 1790 1046" fill="none" stroke="#9FE1FF" stroke-opacity="0.70" stroke-width="8" stroke-linecap="round"/>
  <circle cx="1900" cy="980" r="22" fill="#FF7A52"/>
</svg>`;

for (const name of ['splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png']) {
  const target = path.join(SPLASH_DIR, name);
  const base = await sharp(Buffer.from(splashSvg)).resize(2732, 2732).png().toBuffer();
  const icon = await sharp(ICON).resize(520, 520).png().toBuffer();
  const glow = await sharp(icon).blur(40).ensureAlpha(0.5).png().toBuffer();
  await sharp(base)
    .composite([
      { input: glow, left: Math.round((2732 - 520) / 2), top: Math.round((2732 - 520) / 2) },
      { input: icon, left: Math.round((2732 - 520) / 2), top: Math.round((2732 - 520) / 2) },
    ])
    .png()
    .toFile(target);
}

console.log('iOS AppIcon 与 Splash 已更新');
