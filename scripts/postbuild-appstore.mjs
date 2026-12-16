#!/usr/bin/env node
/**
 * App Store 安全模式构建后处理（dist-appstore）：
 * - 移除第三方 App 图标与相关引用，避免 5.2.1 / 商标风险进入 iOS 安装包与截图
 * - 移除 PWA/调试冗余文件
 * - 校验产品图标与基础文件仍在
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const DIST = path.join(ROOT, 'dist-appstore');

async function exists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

if (!(await exists(DIST))) {
  console.error('[postbuild-appstore] 找不到 dist-appstore，请先运行 vite build --mode appstore');
  process.exit(1);
}

// 1) 删除第三方应用图标目录
const thirdPartyIcons = path.join(DIST, 'icons', 'apps');
if (await exists(thirdPartyIcons)) {
  await fs.rm(thirdPartyIcons, { recursive: true, force: true });
  console.log('[postbuild-appstore] 已移除 dist-appstore/icons/apps（第三方图标）');
}

// 2) 清理可能残留的 webp 第三方图标
async function removeWebp(dir) {
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await removeWebp(full);
    } else if (entry.name.toLowerCase().endsWith('.webp')) {
      await fs.rm(full, { force: true });
    }
  }
}
await removeWebp(DIST);

// 3) 清理 PWA/调试文件（安全模式不需要 Service Worker）
for (const name of ['sw.js', 'registerSW.js', 'workbox-f641ca17.js', 'manifest.webmanifest']) {
  const target = path.join(DIST, name);
  if (await exists(target)) {
    await fs.rm(target, { force: true });
  }
}

// 4) 清洗价格库中的第三方图标字段（保留品牌名称与来源文字）
const catalogPath = path.join(DIST, 'data', 'catalog.json');
if (await exists(catalogPath)) {
  const catalog = JSON.parse(await fs.readFile(catalogPath, 'utf8'));
  let stripped = 0;
  for (const service of catalog.services || []) {
    if (service.icon || service.iconSource || service.appStoreArtist) stripped += 1;
    service.icon = null;
    delete service.iconSource;
    delete service.appStoreArtist;
  }
  await fs.writeFile(catalogPath, JSON.stringify(catalog), 'utf8');
  console.log(`[postbuild-appstore] 已清除 ${stripped} 个应用的第三方图标字段；保留 ${catalog.services?.length || 0} 个应用 / ${(catalog.services || []).reduce((n, s) => n + (s.plans?.length || 0), 0)} 个方案`);
}

// 5) 校验
const required = ['index.html', 'data/catalog.json', 'icons/icon-192.png', 'icons/icon-512.png', 'legal/privacy.html'];
for (const rel of required) {
  if (!(await exists(path.join(DIST, rel)))) {
    console.error(`[postbuild-appstore] 缺少必要文件：${rel}`);
    process.exit(1);
  }
}
if (await exists(path.join(DIST, 'icons', 'apps'))) {
  console.error('[postbuild-appstore] 第三方图标目录仍然存在！');
  process.exit(1);
}
console.log('[postbuild-appstore] 校验通过：安全模式产物无第三方图标、无 Service Worker。');
