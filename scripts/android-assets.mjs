#!/usr/bin/env node
/**
 * 会员雷达 · Android 品牌资源生成器
 * ------------------------------------------------------------------
 * 用应用自己的 PWA 图标（public/icons/icon-512.png、icon-maskable-512.png）
 * 生成 Android 启动图标（mipmap）与启动页（splash），不依赖 Capacitor 默认素材。
 *
 * 产物（android/app/src/main/res/）：
 *   mipmap-{m,h,xh,xxh,xxxh}dpi/ic_launcher.png          传统圆角方形图标
 *   mipmap-{...}/ic_launcher_round.png                   传统圆形图标
 *   mipmap-{...}/ic_launcher_foreground.png              Android 8+ 自适应图标前景（108dp 画布，安全区 66dp）
 *   mipmap-anydpi-v26/ic_launcher*.xml                   自适应图标描述
 *   drawable 及 drawable-port-* / drawable-land-* 下 splash.png   启动页（Android 11 及以下 / 窗口背景）
 *   values/colors.xml, ic_launcher_background.xml, styles.xml, strings.xml
 *
 * 用法：
 *   node scripts/android-assets.mjs
 *   （需要先执行 `npx cap add android` 生成 android/ 工程；可重复执行，幂等覆盖）
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const RES = path.join(ROOT, 'android', 'app', 'src', 'main', 'res');
const ICON_SQUARE = path.join(ROOT, 'public', 'icons', 'icon-512.png');
const ICON_MASKABLE = path.join(ROOT, 'public', 'icons', 'icon-maskable-512.png');

// 品牌色（取自应用图标）
export const BRAND = {
  ink: '#082A44', // 图标/启动页深蓝底色
  cream: '#EEF7FF', // 应用主题底色
  lime: '#9FE1FF', // 雷达弧线
  moss: '#9CC4DD', // 次级文字
  coral: '#FF7A52', // 雷达红点
};

const APP_NAME = '会员雷达';
const APP_SUBTITLE = '会员价格 · 关注清单 · 到价提醒';

/** Android 各密度倍率（mdpi = 1x；108dp 自适应前景画布） */
const DENSITIES = [
  ['mdpi', 1],
  ['hdpi', 1.5],
  ['xhdpi', 2],
  ['xxhdpi', 3],
  ['xxxhdpi', 4],
];

/** 启动页尺寸（与 Capacitor 模板保持一致，覆盖常见竖屏/横屏） */
const SPLASH = [
  ['drawable', 480, 320],
  ['drawable-land-mdpi', 480, 320],
  ['drawable-land-hdpi', 800, 480],
  ['drawable-land-xhdpi', 1280, 720],
  ['drawable-land-xxhdpi', 1600, 960],
  ['drawable-land-xxxhdpi', 1920, 1280],
  ['drawable-port-mdpi', 320, 480],
  ['drawable-port-hdpi', 480, 800],
  ['drawable-port-xhdpi', 720, 1280],
  ['drawable-port-xxhdpi', 960, 1600],
  ['drawable-port-xxxhdpi', 1280, 1920],
];

async function writePng(dir, file, buffer) {
  await fs.mkdir(path.join(RES, dir), { recursive: true });
  await fs.writeFile(path.join(RES, dir, file), buffer);
}

function roundedMask(size, radius) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><rect width="${size}" height="${size}" rx="${radius}" ry="${radius}" fill="#fff"/></svg>`,
  );
}

function circleMask(size) {
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="#fff"/></svg>`,
  );
}

/** 传统图标：圆角方形（launcher）与圆形（roundIcon） */
async function buildLegacyIcons() {
  for (const [density, scale] of DENSITIES) {
    const size = Math.round(48 * scale); // mdpi 48 → xxxhdpi 192
    const base = await sharp(ICON_SQUARE).resize(size, size, { fit: 'cover' }).png().toBuffer();
    const square = await sharp(base)
      .composite([{ input: roundedMask(size, Math.round(size * 0.22)), blend: 'dest-in' }])
      .png()
      .toBuffer();
    await writePng(`mipmap-${density}`, 'ic_launcher.png', square);

    const round = await sharp(base)
      .composite([{ input: circleMask(size), blend: 'dest-in' }])
      .png()
      .toBuffer();
    await writePng(`mipmap-${density}`, 'ic_launcher_round.png', round);
  }
}

/** Android 8+ 自适应图标前景：108dp 画布，图标缩到 73%，内容落在 66dp 安全区内 */
async function buildAdaptiveForeground() {
  const SF = 0.73;
  for (const [density, scale] of DENSITIES) {
    const canvas = Math.round(108 * scale);
    const inner = Math.round(canvas * SF);
    const offset = Math.round((canvas - inner) / 2);
    const fg = await sharp(ICON_MASKABLE)
      .resize(inner, inner, { fit: 'cover' })
      .png()
      .toBuffer();
    const composed = await sharp({
      create: { width: canvas, height: canvas, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } },
    })
      .composite([{ input: fg, left: offset, top: offset }])
      .png()
      .toBuffer();
    await writePng(`mipmap-${density}`, 'ic_launcher_foreground.png', composed);
  }
}

/** 启动页：深海蓝底 + 居中应用图标 + 名称/副标题 + 品牌强调线 */
async function buildSplash() {
  for (const [dir, w, h] of SPLASH) {
    const min = Math.min(w, h);
    const iconSize = Math.round(min * 0.38);
    const iconCenterY = Math.round(h * 0.43);
    const iconTop = Math.round(iconCenterY - iconSize / 2);
    const iconLeft = Math.round((w - iconSize) / 2);
    const titleSize = Math.round(min * 0.085);
    const subtitleSize = Math.round(min * 0.034);
    const titleBase = Math.round(iconCenterY + iconSize / 2 + min * 0.14);
    const subtitleBase = Math.round(titleBase + min * 0.075);
    const lineY = Math.round(subtitleBase + min * 0.055);
    const lineW = Math.round(min * 0.12);
    const lineH = Math.max(2, Math.round(min * 0.004));
    const fontStack = "'Microsoft YaHei','PingFang SC','Noto Sans CJK SC','Source Han Sans SC',sans-serif";

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <radialGradient id="glow" cx="50%" cy="${Math.round((iconCenterY / h) * 100)}%" r="62%">
      <stop offset="0%" stop-color="#2F93D8" stop-opacity="0.95"/>
      <stop offset="55%" stop-color="#14557F" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="${BRAND.ink}" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="line" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="${BRAND.lime}"/>
      <stop offset="100%" stop-color="${BRAND.coral}"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="${BRAND.ink}"/>
  <rect width="${w}" height="${h}" fill="url(#glow)"/>
  <text x="${w / 2}" y="${titleBase}" text-anchor="middle" font-family="${fontStack}" font-size="${titleSize}" font-weight="700" letter-spacing="${Math.round(titleSize * 0.08)}" fill="${BRAND.cream}">${APP_NAME}</text>
  <text x="${w / 2}" y="${subtitleBase}" text-anchor="middle" font-family="${fontStack}" font-size="${subtitleSize}" font-weight="400" letter-spacing="${Math.round(subtitleSize * 0.06)}" fill="${BRAND.moss}">${APP_SUBTITLE}</text>
  <rect x="${(w - lineW) / 2}" y="${lineY}" width="${lineW}" height="${lineH}" rx="${lineH / 2}" fill="url(#line)"/>
</svg>`;

    // 使用应用图标的圆角方形版本（与桌面图标一致），避免 maskable 方形边缘在深色底上露出硬边
    const radius = Math.round(iconSize * 0.22);
    const icon = await sharp(ICON_SQUARE)
      .resize(iconSize, iconSize, { fit: 'cover' })
      .composite([{ input: roundedMask(iconSize, radius), blend: 'dest-in' }])
      .png()
      .toBuffer();

    // 柔光阴影 + 细描边，让图标块从深蓝背景中浮起
    const shadowSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs><filter id="blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${Math.max(2, Math.round(min * 0.018))}"/></filter></defs>
  <rect x="${iconLeft}" y="${iconTop + Math.round(min * 0.012)}" width="${iconSize}" height="${iconSize}" rx="${radius}" fill="#000000" opacity="0.65" filter="url(#blur)"/>
</svg>`;
    const borderSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <rect x="${iconLeft + 1}" y="${iconTop + 1}" width="${iconSize - 2}" height="${iconSize - 2}" rx="${radius}" fill="none" stroke="${BRAND.lime}" stroke-opacity="0.32" stroke-width="${Math.max(1, Math.round(min * 0.004))}"/>
</svg>`;

    const png = await sharp(Buffer.from(svg))
      .composite([
        { input: Buffer.from(shadowSvg) },
        { input: icon, left: iconLeft, top: iconTop },
        { input: Buffer.from(borderSvg) },
      ])
      .png()
      .toBuffer();
    await writePng(dir, 'splash.png', png);
  }
}

async function writeXmlResources() {
  const values = path.join(RES, 'values');
  await fs.mkdir(values, { recursive: true });

  await fs.writeFile(
    path.join(values, 'colors.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <!-- 会员雷达品牌色（取自应用图标） -->
    <color name="colorPrimary">${BRAND.ink}</color>
    <color name="colorPrimaryDark">${BRAND.ink}</color>
    <color name="colorAccent">${BRAND.lime}</color>
    <color name="splash_background">${BRAND.ink}</color>
    <color name="app_background">${BRAND.cream}</color>
</resources>
`,
    'utf8',
  );

  await fs.writeFile(
    path.join(values, 'ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="ic_launcher_background">${BRAND.ink}</color>
</resources>
`,
    'utf8',
  );

  await fs.writeFile(
    path.join(values, 'strings.xml'),
    `<?xml version='1.0' encoding='utf-8'?>
<resources>
    <string name="app_name">${APP_NAME}</string>
    <string name="title_activity_main">${APP_NAME}</string>
    <string name="package_name">com.huiyuan.radar</string>
    <string name="custom_url_scheme">com.huiyuan.radar</string>
</resources>
`,
    'utf8',
  );

  await fs.writeFile(
    path.join(values, 'styles.xml'),
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <!-- 基础主题：强制浅色，匹配应用 #EEF7FF 的浅色界面 -->
    <style name="AppTheme" parent="Theme.AppCompat.Light.DarkActionBar">
        <item name="colorPrimary">@color/colorPrimary</item>
        <item name="colorPrimaryDark">@color/colorPrimaryDark</item>
        <item name="colorAccent">@color/colorAccent</item>
    </style>

    <style name="AppTheme.NoActionBar" parent="Theme.AppCompat.Light.NoActionBar">
        <item name="windowActionBar">false</item>
        <item name="windowNoTitle">true</item>
        <item name="android:background">@null</item>
        <item name="android:windowBackground">@color/app_background</item>
        <item name="android:windowLightStatusBar">true</item>
    </style>

    <!-- 启动主题：Android 12+ 走 SplashScreen API（深蓝底 + 应用自适应图标），
         Android 11 及以下走 @drawable/splash 品牌启动图 -->
    <style name="AppTheme.NoActionBarLaunch" parent="Theme.SplashScreen">
        <item name="windowSplashScreenBackground">@color/splash_background</item>
        <item name="windowSplashScreenAnimatedIcon">@mipmap/ic_launcher</item>
        <item name="postSplashScreenTheme">@style/AppTheme.NoActionBar</item>
        <item name="android:background">@drawable/splash</item>
        <item name="android:windowLightStatusBar">false</item>
    </style>
</resources>
`,
    'utf8',
  );

  // 自适应图标（Android 8+）：深蓝背景 + 自家图标前景
  const anydpi = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background"/>
    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>
</adaptive-icon>
`;
  await fs.mkdir(path.join(RES, 'mipmap-anydpi-v26'), { recursive: true });
  await fs.writeFile(path.join(RES, 'mipmap-anydpi-v26', 'ic_launcher.xml'), anydpi, 'utf8');
  await fs.writeFile(path.join(RES, 'mipmap-anydpi-v26', 'ic_launcher_round.xml'), anydpi, 'utf8');

  // 清理 Capacitor 默认图标素材，避免安装包里残留默认品牌
  for (const stale of [
    path.join(RES, 'drawable-v24', 'ic_launcher_foreground.xml'),
    path.join(RES, 'drawable', 'ic_launcher_background.xml'),
  ]) {
    await fs.rm(stale, { force: true });
  }
  const drawableV24 = path.join(RES, 'drawable-v24');
  if ((await fs.readdir(drawableV24).catch(() => [])).length === 0) {
    await fs.rm(drawableV24, { recursive: true, force: true });
  }
}

async function main() {
  if (!(await fs.stat(RES).catch(() => null))) {
    console.error(`[android-assets] 未找到 ${RES}，请先执行：pnpm exec cap add android`);
    process.exit(1);
  }
  for (const src of [ICON_SQUARE, ICON_MASKABLE]) {
    if (!(await fs.stat(src).catch(() => null))) {
      console.error(`[android-assets] 缺少源图标：${src}`);
      process.exit(1);
    }
  }
  await buildLegacyIcons();
  await buildAdaptiveForeground();
  await buildSplash();
  await writeXmlResources();
  console.log('[android-assets] 已生成：启动图标（5 套密度 + 自适应图标）与启动页（11 张）');
}

main().catch((err) => {
  console.error('[android-assets] 失败：', err);
  process.exit(1);
});
