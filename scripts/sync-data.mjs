#!/usr/bin/env node
/**
 * 将价格库从 src/data/catalog.json 同步到 public/data/catalog.json。
 * 运行时应用通过 HTTP 拉取 public 下的 JSON，便于不重新打包即可更新价格。
 * 此处同时压缩 JSON，减小首屏传输体积。
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'src', 'data', 'catalog.json');
const OUT_DIR = path.join(ROOT, 'public', 'data');
const OUT = path.join(OUT_DIR, 'catalog.json');

async function main() {
  let raw;
  try {
    raw = await fs.readFile(SRC, 'utf8');
  } catch {
    console.error('[sync-data] 未找到 src/data/catalog.json，先运行 npm run merge:data');
    process.exit(1);
  }
  const json = JSON.parse(raw);
  if (!json.meta || !Array.isArray(json.services)) {
    throw new Error('catalog.json 缺少 meta 或 services');
  }
  await fs.mkdir(OUT_DIR, { recursive: true });
  await fs.writeFile(OUT, JSON.stringify(json), 'utf8');
  const bytes = Buffer.byteLength(JSON.stringify(json));
  console.log(`[sync-data] public/data/catalog.json 已同步：${json.services.length} 个应用，${json.services.reduce((n, s) => n + (s.plans?.length || 0), 0)} 个方案，${(bytes / 1024).toFixed(1)} KB`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
