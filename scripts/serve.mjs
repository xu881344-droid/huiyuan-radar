#!/usr/bin/env node
/**
 * 会员雷达本地预览/桌面启动服务：
 * - 静态托管 dist/，支持 SPA 回退、gzip 压缩与合理缓存头
 * - /download/<file> 可直接下载 release/ 下的 APK 与说明
 * - 默认监听 0.0.0.0:4173（局域网手机可访问）；如端口已占用则安静退出
 */
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
function argValue(name) {
  const prefix = `--${name}=`;
  const hit = process.argv.find((arg) => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

const DIST = path.resolve(ROOT, argValue('dir') || process.env.DIST_DIR || 'dist');
const RELEASE = path.join(ROOT, 'release');
const HOST = argValue('host') || process.env.HOST || '0.0.0.0';
const PORT = Number(argValue('port') || process.env.PORT || 4173);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.apk': 'application/vnd.android.package-archive',
};

const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt', '.md']);

function cacheControl(relPath) {
  if (relPath.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  if (relPath === '/' || relPath === '/index.html' || relPath === '/sw.js' || relPath.startsWith('/registerSW') || relPath.startsWith('/workbox-')) {
    return 'no-cache';
  }
  if (relPath.startsWith('/data/')) return 'no-cache';
  return 'public, max-age=86400';
}

function safeJoin(base, requestPath) {
  const normalized = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, '');
  const target = path.join(base, normalized);
  if (target !== base && !target.startsWith(base + path.sep)) return null;
  return target;
}

async function sendFile(req, res, filePath, relPath, { download = false } = {}) {
  let stat;
  try {
    stat = await fsp.stat(filePath);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME[ext] || 'application/octet-stream';
  const headers = {
    'Content-Type': contentType,
    'Cache-Control': download ? 'no-cache' : cacheControl(relPath),
    'X-Content-Type-Options': 'nosniff',
  };
  if (download) {
    headers['Content-Disposition'] = `attachment; filename="${encodeURIComponent(path.basename(filePath))}"`;
  }
  let body = await fsp.readFile(filePath);
  if (!download && COMPRESSIBLE.has(ext) && body.length > 1024 && String(req.headers['accept-encoding'] || '').includes('gzip')) {
    body = zlib.gzipSync(body, { level: 6 });
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
  }
  headers['Content-Length'] = String(body.length);
  res.writeHead(200, headers);
  if (req.method === 'HEAD') res.end();
  else res.end(body);
  return true;
}

const server = http.createServer(async (req, res) => {
  try {
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      res.end('Method Not Allowed');
      return;
    }
    const url = new URL(req.url || '/', 'http://localhost');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400);
      res.end('Bad Request');
      return;
    }

    if (pathname.startsWith('/download/')) {
      const fileName = path.basename(pathname);
      const filePath = safeJoin(RELEASE, fileName);
      if (filePath && (await sendFile(req, res, filePath, pathname, { download: true }))) return;
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('安装包暂未生成。');
      return;
    }

    let relPath = pathname === '/' ? '/index.html' : pathname;
    const target = safeJoin(DIST, relPath.replace(/^\/+/, ''));
    if (target && (await sendFile(req, res, target, pathname))) return;

    // 带扩展名的资源缺失时返回 404，避免把 index.html 当成 JS/CSS
    if (path.extname(pathname)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    // SPA 回退
    const fallback = path.join(DIST, 'index.html');
    if (await sendFile(req, res, fallback, '/index.html')) return;
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('尚未构建：请先运行 pnpm build');
  } catch (err) {
    console.error('[serve] error:', err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal Server Error');
    } else {
      res.end();
    }
  }
});

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.log(`[serve] 端口 ${PORT} 已被占用，会员雷达服务应已在运行。`);
    process.exit(0);
  }
  console.error('[serve] 启动失败：', err.message);
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const urls = [];
  if (HOST === '0.0.0.0' || HOST === '::') {
    urls.push(`本机：http://127.0.0.1:${PORT}/`);
    for (const list of Object.values(os.networkInterfaces())) {
      for (const item of list || []) {
        if (item.family === 'IPv4' && !item.internal) urls.push(`局域网：http://${item.address}:${PORT}/`);
      }
    }
  } else {
    urls.push(`http://${HOST}:${PORT}/`);
  }
  console.log('[serve] 会员雷达已启动');
  for (const line of urls) console.log('  ' + line);
  try {
    const apk = fs.readdirSync(RELEASE).find((name) => name.endsWith('.apk'));
    if (apk) console.log(`  Android 安装包：http://127.0.0.1:${PORT}/download/${encodeURIComponent(apk)}`);
  } catch {
    // release 目录不存在时忽略
  }
});
