#!/usr/bin/env node
/**
 * 会员雷达 · 实时更新服务（静态托管 dist + 动态价格库 + SSE + 定时刷新）
 *
 * 能力：
 *  - 静态托管 dist/（--dir=），SPA 回退、gzip、缓存头；/download/<file> 下载 release/ 下 APK
 *  - GET  /api/catalog            live-data/catalog.json（无则回退 dist/data/catalog.json）
 *  - GET  /data/catalog.json      动态返回实时价格库（带 ETag/Last-Modified/304；前端直接 fetch 即可拿到实时数据）
 *  - GET  /api/health             健康检查 + 刷新状态 + 覆盖率摘要
 *  - GET  /api/events             SSE：catalog-updated / refresh-failed / hello，心跳保活
 *  - POST /api/refresh            手动触发刷新（可选 token；未配置 token 时仅本机可调用）；默认等待完成并返回结果，?async=1 立即返回
 *  - 启动时种子 live-data（如不存在），后台按 REFRESH_INTERVAL_MINUTES（默认 30）定时刷新；--no-refresh 禁用自动刷新
 *
 * 用法：
 *   node scripts/live-server.mjs                       # 0.0.0.0:4173，自动刷新
 *   node scripts/live-server.mjs --port=4188 --host=127.0.0.1 --no-refresh
 *   node scripts/live-server.mjs --refresh-interval=15 --token=secret
 *   node scripts/live-server.mjs --api-base=http://127.0.0.1:4199/api/apps   # 测试/代理
 *
 * 环境变量：PORT、HOST、DIST_DIR、LIVE_DATA_DIR、RELEASE_DIR、REFRESH_INTERVAL_MINUTES、
 *           REFRESH_DISABLED=1、REFRESH_TOKEN、APPSTORE_API_BASE
 *
 * 说明：本服务不替代 scripts/serve.mjs；需要在页面里看到自动更新/SSE 时使用本服务或直接访问 /data/catalog.json。
 */
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const REFRESH_SCRIPT = path.join(ROOT, 'scripts', 'refresh-prices.mjs');
const SERVER_NAME = 'huiyuan-radar-live';
const DEFAULT_API_BASE = 'https://apps.apple.com/api/apps';

function argValue(argv, name) {
  const prefix = `--${name}=`;
  const hit = argv.find((arg) => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}
function hasFlag(argv, name) {
  return argv.includes(`--${name}`) || argv.includes(`-${name[0]}`);
}
function readPkgVersion() {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

const argv = process.argv.slice(2);
const HELP = hasFlag(argv, 'help');
if (HELP) {
  console.log(`会员雷达 · 实时更新服务

用法：node scripts/live-server.mjs [选项]
  --port=<n>                 监听端口，默认 4173（环境变量 PORT）
  --host=<host>              监听地址，默认 0.0.0.0（环境变量 HOST）
  --dir=<path>               静态站点目录，默认 dist
  --data-dir=<path>          运行数据目录，默认 live-data
  --release-dir=<path>       APK 下载目录，默认 release
  --refresh-interval=<min>   自动刷新间隔（分钟），默认 30，可为小数（测试用）
  --auto-app=<a,b>           自动刷新只处理指定 App（service id 或 App Store ID；默认全量）
  --no-refresh               禁用启动刷新与定时刷新（仍可 POST /api/refresh 手动触发）
  --no-startup-refresh       仅禁用启动时的立即刷新，保留定时刷新
  --token=<secret>           POST /api/refresh 所需 token（环境变量 REFRESH_TOKEN）；未设置时仅本机回环地址可调用
  --api-base=<url>           传给 refresh-prices 的 App Store API 前缀（测试/代理用）
  --refresh-timeout=<sec>    单次刷新子进程超时，默认 3600 秒（应用规模扩大后全量刷新可能 15–25 分钟）
  --quiet                    减少日志
  -h, --help                 显示帮助`);
  process.exit(0);
}

const pkgVersion = readPkgVersion();
const PORT = Number(argValue(argv, 'port') || process.env.PORT || 4173);
const HOST = argValue(argv, 'host') || process.env.HOST || '0.0.0.0';
const DIST = path.resolve(ROOT, argValue(argv, 'dir') || process.env.DIST_DIR || 'dist');
const DATA_DIR = path.resolve(ROOT, argValue(argv, 'data-dir') || process.env.LIVE_DATA_DIR || 'live-data');
const RELEASE = path.resolve(ROOT, argValue(argv, 'release-dir') || process.env.RELEASE_DIR || 'release');
const LIVE_CATALOG = path.join(DATA_DIR, 'catalog.json');
const LIVE_STATE = path.join(DATA_DIR, 'live-state.json');
const AUTO_REFRESH = !hasFlag(argv, 'no-refresh') && process.env.REFRESH_DISABLED !== '1';
const STARTUP_REFRESH = AUTO_REFRESH && !hasFlag(argv, 'no-startup-refresh');
const REFRESH_INTERVAL_MINUTES = Math.max(0.01, Number(argValue(argv, 'refresh-interval') || process.env.REFRESH_INTERVAL_MINUTES || 30) || 30);
// 全量刷新 81 个 App Store 应用通常需要 9–12 分钟（受 429 退避影响）；600 秒过紧会把完整刷新误杀。
const REFRESH_TIMEOUT_MS = Math.max(10_000, Number(argValue(argv, 'refresh-timeout') || process.env.REFRESH_TIMEOUT_SECONDS || 3600) * 1000 || 3_600_000);
const TOKEN = argValue(argv, 'token') || process.env.REFRESH_TOKEN || '';
const API_BASE = argValue(argv, 'api-base') || process.env.APPSTORE_API_BASE || '';
const AUTO_APP = argValue(argv, 'auto-app') || process.env.REFRESH_APPS || '';
const QUIET = hasFlag(argv, 'quiet');

const STARTED_AT = Date.now();
const log = (...args) => {
  if (!QUIET) console.log('[live]', ...args);
};
const logError = (...args) => console.error('[live]', ...args);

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
  '.xml': 'application/xml; charset=utf-8',
  '.apk': 'application/vnd.android.package-archive',
};
const COMPRESSIBLE = new Set(['.html', '.js', '.mjs', '.css', '.json', '.webmanifest', '.svg', '.txt', '.md', '.xml']);

function cacheControlFor(relPath) {
  if (relPath.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  if (
    relPath === '/' ||
    relPath === '/index.html' ||
    relPath === '/sw.js' ||
    relPath.startsWith('/registerSW') ||
    relPath.startsWith('/workbox-') ||
    relPath.startsWith('/data/') ||
    relPath === '/manifest.webmanifest'
  ) {
    return 'no-cache';
  }
  return 'public, max-age=86400';
}

function safeJoin(base, requestPath) {
  const normalized = path.normalize(requestPath).replace(/^(\.\.[/\\])+/, '');
  const target = path.join(base, normalized);
  if (target !== base && !target.startsWith(base + path.sep)) return null;
  return target;
}

async function sendStaticFile(req, res, filePath, relPath, { download = false, method = 'GET' } = {}) {
  let stat;
  try {
    stat = await fsp.stat(filePath);
  } catch {
    return false;
  }
  if (!stat.isFile()) return false;
  const ext = path.extname(filePath).toLowerCase();
  const headers = {
    'Content-Type': MIME[ext] || 'application/octet-stream',
    'Cache-Control': download ? 'no-cache' : cacheControlFor(relPath),
    'X-Content-Type-Options': 'nosniff',
    'Last-Modified': stat.mtime.toUTCString(),
  };
  if (download) headers['Content-Disposition'] = `attachment; filename="${encodeURIComponent(path.basename(filePath))}"`;
  let body = await fsp.readFile(filePath);
  if (!download && COMPRESSIBLE.has(ext) && body.length > 1024 && String(req.headers['accept-encoding'] || '').includes('gzip')) {
    body = zlib.gzipSync(body, { level: 6 });
    headers['Content-Encoding'] = 'gzip';
    headers['Vary'] = 'Accept-Encoding';
  }
  headers['Content-Length'] = String(body.length);
  res.writeHead(200, headers);
  if (method === 'HEAD') res.end();
  else res.end(body);
  return true;
}

// ---------------------------------------------------------------------------
// 价格库读取 / ETag / 缓存
// ---------------------------------------------------------------------------

const catalogState = {
  cache: null, // { path, mtimeMs, size, body, etag, lastModified, meta, source }
  lastError: null,
};

function isValidCatalogObject(obj) {
  return Boolean(obj && typeof obj === 'object' && obj.meta && Array.isArray(obj.services));
}

function catalogCandidates() {
  return [
    { path: LIVE_CATALOG, source: 'live-data' },
    { path: path.join(DIST, 'data', 'catalog.json'), source: 'dist' },
  ];
}

async function resolveCatalogFile() {
  for (const candidate of catalogCandidates()) {
    try {
      const stat = await fsp.stat(candidate.path);
      if (stat.isFile() && stat.size > 0) return { ...candidate, stat };
    } catch {
      // try next
    }
  }
  return null;
}

async function loadCatalog() {
  let lastError = null;
  for (const candidate of catalogCandidates()) {
    let stat;
    try {
      stat = await fsp.stat(candidate.path);
    } catch {
      continue;
    }
    if (!stat.isFile() || !stat.size) continue;
    const cache = catalogState.cache;
    if (cache && cache.path === candidate.path && cache.mtimeMs === stat.mtimeMs && cache.size === stat.size) {
      return cache;
    }
    try {
      const body = await fsp.readFile(candidate.path);
      const json = JSON.parse(body.toString('utf8'));
      if (!isValidCatalogObject(json)) throw new Error('catalog 缺少 meta/services');
      const etag = `"${crypto.createHash('sha1').update(body).digest('hex')}"`;
      const entry = {
        path: candidate.path,
        source: candidate.source,
        mtimeMs: stat.mtimeMs,
        size: stat.size,
        body,
        etag,
        lastModified: stat.mtime.toUTCString(),
        meta: json.meta,
        services: json.services.length,
        plans: json.services.reduce((n, s) => n + (Array.isArray(s?.plans) ? s.plans.length : 0), 0),
      };
      catalogState.cache = entry;
      catalogState.lastError = lastError;
      return entry;
    } catch (err) {
      lastError = `${candidate.source}: ${err?.message || err}`;
    }
  }
  catalogState.lastError = lastError || catalogState.lastError;
  return null;
}

async function readLiveState() {
  try {
    const raw = await fsp.readFile(LIVE_STATE, 'utf8');
    return JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

function etagMatches(header, etag) {
  if (!header || !etag) return false;
  const normalized = String(etag).trim();
  const bare = normalized.replace(/^W\//, '');
  for (const part of String(header).split(',')) {
    const candidate = part.trim();
    if (!candidate) continue;
    if (candidate === '*') return true;
    if (candidate === normalized || candidate.replace(/^W\//, '') === bare) return true;
  }
  return false;
}

function catalogHeaders(entry, { forData = false } = {}) {
  const meta = entry.meta || {};
  return {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    'ETag': entry.etag,
    'Last-Modified': entry.lastModified,
    'X-Content-Type-Options': 'nosniff',
    'X-Catalog-Source': entry.source,
    'X-Catalog-Updated-At': String(meta.updatedAt ?? ''),
    'X-Catalog-Version': String(meta.liveVersion ?? meta.version ?? ''),
    'X-Catalog-Counts': `${entry.services}/${entry.plans}`,
    ...(forData ? { 'X-Live-Catalog': '1' } : {}),
  };
}

async function sendCatalog(req, res, { method = 'GET', forData = false } = {}) {
  const entry = await loadCatalog();
  if (!entry) {
    res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: false, error: 'catalog-unavailable', detail: catalogState.lastError || 'live-data 与 dist 均无 catalog.json' }));
    return;
  }
  const headers = catalogHeaders(entry, { forData });
  if (etagMatches(req.headers['if-none-match'], entry.etag)) {
    res.writeHead(304, headers);
    res.end();
    return;
  }
  if (!req.headers['if-none-match'] && req.headers['if-modified-since']) {
    const since = Date.parse(String(req.headers['if-modified-since']));
    if (Number.isFinite(since) && Math.floor(entry.mtimeMs / 1000) * 1000 <= since + 999) {
      res.writeHead(304, headers);
      res.end();
      return;
    }
  }
  headers['Content-Length'] = String(entry.body.length);
  res.writeHead(200, headers);
  if (method === 'HEAD') res.end();
  else res.end(entry.body);
}

// ---------------------------------------------------------------------------
// SSE
// ---------------------------------------------------------------------------

/** @type {Set<{res: import('node:http').ServerResponse, id: number, connectedAt: number}>} */
const sseClients = new Set();
let sseSeq = 0;

function sseWrite(client, event, data) {
  try {
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    client.res.write(payload);
    return true;
  } catch {
    return false;
  }
}

function broadcastSse(event, data) {
  for (const client of [...sseClients]) {
    if (!sseWrite(client, event, data)) {
      sseClients.delete(client);
      try {
        client.res.end();
      } catch {
        // ignore
      }
    }
  }
}

async function catalogEventPayload(type = 'catalog-updated', extra = {}) {
  const entry = await loadCatalog();
  const state = await readLiveState();
  const meta = entry?.meta ?? {};
  return {
    type,
    at: new Date().toISOString(),
    catalog: entry
      ? {
          source: entry.source,
          etag: entry.etag,
          updatedAt: meta.updatedAt ?? null,
          version: meta.version ?? null,
          liveVersion: meta.liveVersion ?? null,
          priceChangedAt: meta.priceChangedAt ?? null,
          lastModified: entry.lastModified,
          services: entry.services,
          plans: entry.plans,
        }
      : null,
    stats: state
      ? {
          lastRefreshAt: state.lastRefreshAt ?? null,
          lastAttemptAt: state.lastAttemptAt ?? null,
          durationMs: state.durationMs ?? null,
          partial: Boolean(state.partial),
          plansMatched: state.coverage?.plansMatched ?? 0,
          plansChanged: state.coverage?.plansChanged ?? 0,
          plansUnmatched: state.coverage?.plansUnmatched ?? 0,
          plansFailed: state.coverage?.plansFailed ?? 0,
          appsFailed: state.coverage?.appsFailed ?? 0,
          changedPlanIds: Array.isArray(state.changedPlans) ? state.changedPlans.map((p) => p.planId) : [],
          coverage: state.coverage ?? null,
        }
      : null,
    ...extra,
  };
}

async function handleSse(req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
    'X-Content-Type-Options': 'nosniff',
  });
  res.write('retry: 3000\n\n');
  const client = { res, id: ++sseSeq, connectedAt: Date.now() };
  sseClients.add(client);
  log(`SSE 客户端接入（当前 ${sseClients.size} 个）`);
  try {
    const hello = await catalogEventPayload('hello', {
      server: SERVER_NAME,
      version: pkgVersion,
      serverTime: new Date().toISOString(),
      refresh: {
        autoRefresh: AUTO_REFRESH,
        intervalMinutes: REFRESH_INTERVAL_MINUTES,
        inFlight: Boolean(runtime.current),
        lastRefreshAt: runtime.lastFinishedAt ?? null,
      },
    });
    sseWrite(client, 'hello', hello);
    // 连接即推送当前版本，客户端无需等下一次刷新
    sseWrite(client, 'catalog-updated', await catalogEventPayload('catalog-updated'));
  } catch (err) {
    logError('SSE 初始化失败：', err?.message || err);
  }
  const cleanup = () => {
    if (sseClients.delete(client)) log(`SSE 客户端断开（当前 ${sseClients.size} 个）`);
  };
  req.on('close', cleanup);
  req.on('error', cleanup);
  res.on('error', cleanup);
}

const heartbeat = setInterval(() => {
  for (const client of [...sseClients]) {
    try {
      client.res.write(`: ping ${Date.now()}\n\n`);
    } catch {
      sseClients.delete(client);
      try {
        client.res.end();
      } catch {
        // ignore
      }
    }
  }
}, 20_000);
heartbeat.unref?.();

// ---------------------------------------------------------------------------
// 刷新子进程
// ---------------------------------------------------------------------------

const runtime = {
  current: null, // { promise, startedAt, child, source, args }
  activeChild: null,
  lastStartedAt: null,
  lastFinishedAt: null,
  lastResult: null,
  timer: null,
  nextScheduledAt: null,
  lastError: null,
};

function isLoopback(req) {
  const addr = req.socket?.remoteAddress || '';
  return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function checkRefreshAuth(req, url) {
  if (TOKEN) {
    const auth = String(req.headers.authorization || '');
    const bearer = auth.toLowerCase().startsWith('bearer ') ? auth.slice(7).trim() : '';
    const header = String(req.headers['x-refresh-token'] || '').trim();
    const query = url.searchParams.get('token') || '';
    return [bearer, header, query].some((v) => v && v === TOKEN);
  }
  return isLoopback(req);
}

function buildRefreshArgs(opts = {}) {
  const args = [REFRESH_SCRIPT, `--data-dir=${DATA_DIR}`, `--interval=${REFRESH_INTERVAL_MINUTES}`];
  if (API_BASE) args.push(`--api-base=${API_BASE}`);
  // 控制单轮全量刷新时长：每 App 最多 8 页（约 80 个内购项）、请求间隔 500ms/App 间隔 100ms。
  // 200+ 应用规模下仍可能 15–25 分钟，默认超时 3600 秒；需要更完整分页可用 CLI 手动刷新。
  args.push('--max-pages=8', '--delay=500', '--app-delay=100');
  if (opts.reset) args.push('--reset');
  if (opts.dryRun) args.push('--dry-run');
  if (opts.offline) args.push('--offline');
  if (opts.app) {
    const list = Array.isArray(opts.app) ? opts.app : String(opts.app).split(',');
    const clean = list.map((s) => String(s).trim()).filter((s) => /^[a-z0-9-]+$/i.test(s));
    if (clean.length) args.push(`--app=${clean.join(',')}`);
  }
  if (Number.isFinite(Number(opts.limit)) && Number(opts.limit) > 0) args.push(`--limit=${Math.floor(Number(opts.limit))}`);
  if (opts.verbose) args.push('--verbose');
  return args;
}

function spawnRefresh(args, timeoutMs) {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const child = spawn(process.execPath, args, {
      cwd: ROOT,
      env: { ...process.env, NO_COLOR: '1' },
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    runtime.activeChild = child;
    const stdout = [];
    const stderr = [];
    let timedOut = false;
    const pushLine = (target, chunk) => {
      for (const line of String(chunk).split(/\r?\n/)) {
        if (!line.trim()) continue;
        target.push(line);
        if (target.length > 400) target.shift();
        log(line.replace(/^\[refresh\]\s*/, '刷新：'));
      }
    };
    child.stdout?.on('data', (chunk) => pushLine(stdout, chunk));
    child.stderr?.on('data', (chunk) => pushLine(stderr, chunk));
    const timer = setTimeout(() => {
      timedOut = true;
      try {
        child.kill('SIGTERM');
      } catch {
        // ignore
      }
      setTimeout(() => {
        try {
          child.kill('SIGKILL');
        } catch {
          // ignore
        }
      }, 3000).unref?.();
    }, timeoutMs);
    child.on('error', (err) => {
      clearTimeout(timer);
      if (runtime.activeChild === child) runtime.activeChild = null;
      resolve({ code: -1, signal: null, stdout, stderr: [...stderr, String(err?.message || err)], durationMs: Date.now() - startedAt, timedOut, child });
    });
    child.on('close', (code, signal) => {
      clearTimeout(timer);
      if (runtime.activeChild === child) runtime.activeChild = null;
      resolve({ code: code ?? -1, signal: signal ?? null, stdout, stderr, durationMs: Date.now() - startedAt, timedOut, child });
    });
  });
}

function scheduleAutoRefresh(delayMs) {
  if (!AUTO_REFRESH) return;
  if (runtime.timer) clearTimeout(runtime.timer);
  const wait = Math.max(0, delayMs);
  runtime.nextScheduledAt = new Date(Date.now() + wait).toISOString();
  runtime.timer = setTimeout(() => {
    runtime.timer = null;
    void performRefresh({ source: 'auto' }).catch((err) => logError('自动刷新异常：', err?.message || err));
  }, wait);
  runtime.timer.unref?.();
}

async function performRefresh(opts = {}) {
  if (runtime.current) return { ok: false, code: 409, busy: true, error: 'refresh-in-progress', startedAt: runtime.current.startedAt };
  const source = opts.source || 'manual';
  if (source === 'auto' && AUTO_APP && !opts.app) opts = { ...opts, app: AUTO_APP };
  const args = buildRefreshArgs(opts);
  const startedAt = new Date().toISOString();
  runtime.lastStartedAt = startedAt;
  runtime.lastError = null;
  if (runtime.timer) {
    clearTimeout(runtime.timer);
    runtime.timer = null;
    runtime.nextScheduledAt = null;
  }
  log(`开始刷新（${source}${opts.dryRun ? '，dry-run' : ''}${opts.app ? `，app=${Array.isArray(opts.app) ? opts.app.join(',') : opts.app}` : ''}）`);
  const task = (async () => {
    let result;
    try {
      result = await spawnRefresh(args, REFRESH_TIMEOUT_MS);
    } catch (err) {
      result = { code: -1, signal: null, stdout: [], stderr: [String(err?.message || err)], durationMs: 0, timedOut: false };
    }
    const finishedAt = new Date().toISOString();
    runtime.lastFinishedAt = finishedAt;
    const ok = result.code === 0;
    const timedOut = Boolean(result.timedOut);
    const state = opts.dryRun ? null : await readLiveState();
    const catalog = opts.dryRun ? null : await loadCatalog();
    const error = ok
      ? null
      : timedOut
        ? `刷新超时（${Math.round(REFRESH_TIMEOUT_MS / 1000)}s）`
        : state?.failedApps?.length
          ? `刷新失败：${state.failedApps.slice(0, 3).map((a) => `${a.appName}(${a.appStoreId}): ${a.error}`).join('；')}`
          : (result.stderr.slice(-3).join(' | ') || `刷新进程退出码 ${result.code}`);
    const summary = {
      ok,
      code: result.code,
      source,
      dryRun: Boolean(opts.dryRun),
      startedAt,
      finishedAt,
      durationMs: result.durationMs,
      timedOut,
      error,
      partial: Boolean(state?.partial),
      state: state
        ? {
            lastRefreshAt: state.lastRefreshAt ?? null,
            nextRefreshAt: state.nextRefreshAt ?? null,
            coverage: state.coverage ?? null,
            changedPlans: (state.changedPlans ?? []).map((p) => ({
              planId: p.planId,
              serviceId: p.serviceId,
              planName: p.planName,
              oldPrice: p.oldPrice,
              newPrice: p.newPrice,
            })),
            failedApps: state.failedApps ?? [],
            unmatchedCount: state.unmatchedPlans?.length ?? 0,
          }
        : null,
      catalog: catalog
        ? {
            source: catalog.source,
            etag: catalog.etag,
            updatedAt: catalog.meta?.updatedAt ?? null,
            liveVersion: catalog.meta?.liveVersion ?? null,
            priceChangedAt: catalog.meta?.priceChangedAt ?? null,
            services: catalog.services,
            plans: catalog.plans,
          }
        : null,
      stdout: result.stdout.slice(-30),
      stderr: result.stderr.slice(-20),
    };
    runtime.lastResult = { ok, code: result.code, source, finishedAt, error, durationMs: result.durationMs };
    if (ok) {
      runtime.lastError = null;
      if (!opts.dryRun) {
        const payload = await catalogEventPayload('catalog-updated', { trigger: source });
        broadcastSse('catalog-updated', payload);
      }
      log(`刷新完成（${source}）：${(result.durationMs / 1000).toFixed(1)}s${state?.coverage ? `，匹配 ${state.coverage.plansMatched}/${state.coverage.appStoreEligiblePlans}，变化 ${state.coverage.plansChanged}，未匹配 ${state.coverage.plansUnmatched}` : ''}`);
    } else {
      runtime.lastError = error;
      logError(`刷新失败（${source}）：${error}`);
      broadcastSse('refresh-failed', { type: 'refresh-failed', at: finishedAt, error, source, code: result.code, state: state ? { lastRefreshAt: state.lastRefreshAt ?? null, failedApps: state.failedApps ?? [] } : null });
    }
    return summary;
  })();

  runtime.current = { promise: task, startedAt, source, args, child: null };
  try {
    return await task;
  } finally {
    runtime.current = null;
    if (AUTO_REFRESH && !opts.dryRun) {
      // 成功后按正常间隔；失败（超时/限流/子进程异常）时最多 10 分钟重试，避免整轮失败后长时间停在旧数据。
      const failed = runtime.lastResult && runtime.lastResult.ok === false;
      const waitMinutes = failed ? Math.min(REFRESH_INTERVAL_MINUTES, 10) : REFRESH_INTERVAL_MINUTES;
      scheduleAutoRefresh(waitMinutes * 60_000);
      if (failed) log(`自动刷新失败，${waitMinutes} 分钟后重试`);
    }
  }
}

// ---------------------------------------------------------------------------
// HTTP 服务
// ---------------------------------------------------------------------------

async function readJsonBody(req, limit = 16 * 1024) {
  return new Promise((resolve) => {
    let size = 0;
    const chunks = [];
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > limit) {
        req.destroy();
        resolve(null);
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        resolve(null);
      }
    });
    req.on('error', () => resolve(null));
  });
}

async function handleHealth(req, res) {
  const catalog = await loadCatalog();
  const state = await readLiveState();
  const meta = catalog?.meta ?? {};
  const payload = {
    ok: true,
    name: SERVER_NAME,
    version: pkgVersion,
    serverTime: new Date().toISOString(),
    uptimeSec: Math.round((Date.now() - STARTED_AT) / 1000),
    node: process.version,
    port: PORT,
    host: HOST,
    catalog: catalog
      ? {
          source: catalog.source,
          etag: catalog.etag,
          updatedAt: meta.updatedAt ?? null,
          version: meta.version ?? null,
          liveVersion: meta.liveVersion ?? null,
          priceChangedAt: meta.priceChangedAt ?? null,
          services: catalog.services,
          plans: catalog.plans,
          liveCoverage: meta.liveCoverage ?? null,
          error: catalogState.lastError,
        }
      : { source: null, error: catalogState.lastError || 'catalog-unavailable' },
    refresh: {
      autoRefresh: AUTO_REFRESH,
      startupRefresh: STARTUP_REFRESH,
      intervalMinutes: REFRESH_INTERVAL_MINUTES,
      inFlight: Boolean(runtime.current),
      lastStartedAt: runtime.lastStartedAt,
      lastFinishedAt: runtime.lastFinishedAt,
      nextRefreshAt: runtime.nextScheduledAt ?? state?.nextRefreshAt ?? null,
      lastRefreshAt: state?.lastRefreshAt ?? null,
      lastAttemptAt: state?.lastAttemptAt ?? null,
      lastError: runtime.lastError ?? state?.lastError ?? null,
      lastResult: runtime.lastResult,
      tokenRequired: Boolean(TOKEN),
    },
    liveState: state
      ? {
          mode: state.mode ?? null,
          partial: Boolean(state.partial),
          durationMs: state.durationMs ?? null,
          coverage: state.coverage ?? null,
          failedApps: (state.failedApps ?? []).length,
          changedPlans: (state.changedPlans ?? []).length,
          unmatchedPlans: (state.unmatchedPlans ?? []).length,
        }
      : null,
    sseClients: sseClients.size,
    apk: listApks(),
  };
  const body = Buffer.from(JSON.stringify(payload));
  res.writeHead(200, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': String(body.length),
  });
  if (req.method === 'HEAD') res.end();
  else res.end(body);
}

function listApks() {
  try {
    return fs
      .readdirSync(RELEASE)
      .filter((name) => name.toLowerCase().endsWith('.apk'))
      .map((name) => ({ name, url: `/download/${encodeURIComponent(name)}`, size: fs.statSync(path.join(RELEASE, name)).size }));
  } catch {
    return [];
  }
}

async function handleRefreshRequest(req, res, url) {
  if (!checkRefreshAuth(req, url)) {
    const body = Buffer.from(JSON.stringify({ ok: false, error: TOKEN ? 'unauthorized: 需要有效 token' : 'forbidden: 未配置 REFRESH_TOKEN 时仅允许本机调用 /api/refresh' }));
    res.writeHead(TOKEN ? 401 : 403, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': String(body.length) });
    res.end(body);
    return;
  }
  const rawBody = await readJsonBody(req);
  if (rawBody === null) {
    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'invalid-json-body' }));
    return;
  }
  const opts = {
    source: 'manual',
    app: rawBody?.app,
    limit: rawBody?.limit,
    dryRun: Boolean(rawBody?.dryRun) || url.searchParams.get('dry-run') === '1',
    reset: Boolean(rawBody?.reset),
    offline: Boolean(rawBody?.offline),
    verbose: Boolean(rawBody?.verbose),
  };
  if (runtime.current) {
    res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: false, error: 'refresh-in-progress', startedAt: runtime.current.startedAt, source: runtime.current.source }));
    return;
  }
  if (url.searchParams.get('async') === '1') {
    // 异步触发：立即返回，结果通过 SSE / /api/health 观察
    const promise = performRefresh(opts);
    promise.catch((err) => logError('手动刷新异常：', err?.message || err));
    res.writeHead(202, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
    res.end(JSON.stringify({ ok: true, accepted: true, async: true, message: '刷新已开始，请通过 /api/events 或 /api/health 观察结果' }));
    return;
  }
  const result = await performRefresh(opts);
  const status = result.ok ? 200 : result.code === 409 ? 409 : result.timedOut ? 504 : 500;
  const body = Buffer.from(JSON.stringify(result));
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': String(body.length) });
  res.end(body);
}

async function handleApi(req, res, url) {
  const pathname = url.pathname;
  const method = req.method || 'GET';
  if (pathname === '/api/health') {
    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
    return handleHealth(req, res);
  }
  if (pathname === '/api/catalog') {
    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');
    return sendCatalog(req, res, { method });
  }
  if (pathname === '/api/events') {
    if (method !== 'GET') return methodNotAllowed(res, 'GET');
    return handleSse(req, res);
  }
  if (pathname === '/api/refresh') {
    if (method !== 'POST') return methodNotAllowed(res, 'POST');
    return handleRefreshRequest(req, res, url);
  }
  res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify({ ok: false, error: 'not-found', path: pathname }));
}

function methodNotAllowed(res, allow) {
  res.writeHead(405, { Allow: allow, 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ ok: false, error: 'method-not-allowed', allow }));
}

async function handleRequest(req, res) {
  try {
    const method = req.method || 'GET';
    // 允许远程页面 / Capacitor APK / iOS 通过 VITE_CATALOG_URL 跨域访问价格库、SSE 与刷新接口
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, HEAD, POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Refresh-Token, If-None-Match, If-Modified-Since');
    res.setHeader('Access-Control-Expose-Headers', 'ETag, Last-Modified, X-Catalog-Source, X-Catalog-Updated-At, X-Catalog-Version, X-Live-Catalog, X-Catalog-Counts');
    res.setHeader('Access-Control-Max-Age', '600');
    if (method === 'OPTIONS') {
      res.writeHead(204);
      res.end();
      return;
    }
    const url = new URL(req.url || '/', 'http://localhost');
    let pathname;
    try {
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Bad Request');
      return;
    }

    if (pathname === '/api' || pathname.startsWith('/api/')) return handleApi(req, res, url);

    if (method !== 'GET' && method !== 'HEAD') return methodNotAllowed(res, 'GET, HEAD');

    // 动态价格库：让现有前端 fetch('./data/catalog.json') 直接拿到实时数据
    if (pathname === '/data/catalog.json') {
      return sendCatalog(req, res, { method, forData: true });
    }

    if (pathname.startsWith('/download/')) {
      const fileName = path.basename(pathname);
      const filePath = safeJoin(RELEASE, fileName);
      if (filePath && (await sendStaticFile(req, res, filePath, pathname, { download: true, method }))) return;
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('安装包暂未生成。');
      return;
    }

    let relPath = pathname === '/' ? '/index.html' : pathname;
    const target = safeJoin(DIST, relPath.replace(/^\/+/, ''));
    if (target && (await sendStaticFile(req, res, target, pathname, { method }))) return;

    if (path.extname(pathname)) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const fallback = path.join(DIST, 'index.html');
    if (await sendStaticFile(req, res, fallback, '/index.html', { method })) return;
    res.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('尚未构建：请先运行 pnpm build');
  } catch (err) {
    logError('请求处理异常：', err?.stack || err);
    if (!res.headersSent) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Internal Server Error');
    } else {
      res.end();
    }
  }
}

const server = http.createServer((req, res) => {
  void handleRequest(req, res);
});
// SSE 长连接：关闭 Node 默认请求/保活超时对长响应的限制
server.requestTimeout = 0;
server.headersTimeout = 60_000;
server.keepAliveTimeout = 65_000;
server.on('clientError', (err, socket) => {
  try {
    socket.end('HTTP/1.1 400 Bad Request\r\n\r\n');
  } catch {
    // ignore
  }
});

async function seedLiveDataIfNeeded() {
  await fsp.mkdir(DATA_DIR, { recursive: true });
  try {
    const stat = await fsp.stat(LIVE_CATALOG);
    if (stat.isFile() && stat.size > 0) {
      const check = await loadCatalog();
      if (!check || check.source !== 'live-data') {
        log(`警告：${path.relative(ROOT, LIVE_CATALOG)} 无法读取或格式异常，将回退 dist/data/catalog.json（不会覆盖现有文件）`);
      }
      return false;
    }
  } catch {
    // 不存在则种子
  }
  const baselineCandidates = [path.join(DIST, 'data', 'catalog.json'), path.join(ROOT, 'src', 'data', 'catalog.json')];
  for (const candidate of baselineCandidates) {
    try {
      const body = await fsp.readFile(candidate);
      const json = JSON.parse(body.toString('utf8'));
      if (!isValidCatalogObject(json)) continue;
      const tmp = `${LIVE_CATALOG}.${process.pid}.seed.tmp`;
      await fsp.writeFile(tmp, body);
      await fsp.rename(tmp, LIVE_CATALOG);
      const state = {
        schemaVersion: 1,
        generator: 'scripts/live-server.mjs(seed)',
        seededAt: new Date().toISOString(),
        seed: { baseline: path.relative(ROOT, candidate).replace(/\\/g, '/'), baselineUpdatedAt: json.meta.updatedAt ?? null },
        lastRefreshAt: null,
        lastAttemptAt: null,
        ok: false,
        partial: false,
        note: '启动种子：已从基线复制到 live-data，等待首次自动刷新；非实时结果。',
        coverage: null,
      };
      const stateTmp = `${LIVE_STATE}.${process.pid}.seed.tmp`;
      await fsp.writeFile(stateTmp, JSON.stringify(state, null, 2) + '\n', 'utf8');
      await fsp.rename(stateTmp, LIVE_STATE);
      log(`已种子 live-data/catalog.json（来自 ${path.relative(ROOT, candidate).replace(/\\/g, '/')}，${json.services.length} 个应用）`);
      return true;
    } catch {
      // try next
    }
  }
  log('未找到可用的基线价格库（dist/data 或 src/data），/api/catalog 将不可用；请先构建或运行 refresh-prices');
  return false;
}

server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    logError(`端口 ${PORT} 已被占用，无法启动 live-server（请换端口或先关闭占用进程）`);
    process.exit(1);
  }
  logError('启动失败：', err?.message || err);
  process.exit(1);
});

// ---------------------------------------------------------------------------
// 启动 & 优雅退出
// ---------------------------------------------------------------------------

let shuttingDown = false;

async function shutdown(signal) {
  if (shuttingDown) return;
  shuttingDown = true;
  log(`收到 ${signal}，正在关闭…`);
  if (runtime.timer) {
    clearTimeout(runtime.timer);
    runtime.timer = null;
  }
  for (const client of [...sseClients]) {
    try {
      sseWrite(client, 'shutdown', { at: new Date().toISOString(), reason: signal });
      client.res.end();
    } catch {
      // ignore
    }
  }
  sseClients.clear();
  try {
    if (runtime.activeChild) runtime.activeChild.kill('SIGTERM');
  } catch {
    // ignore
  }
  const force = setTimeout(() => process.exit(0), 4000);
  force.unref?.();
  server.close(() => {
    log('已关闭');
    process.exit(0);
  });
  // 若没有活动连接，close 回调会立即触发；否则 4 秒后强制退出
}

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

async function main() {
  await seedLiveDataIfNeeded();
  const seededCatalog = await loadCatalog();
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
    log(`会员雷达实时服务已启动（v${pkgVersion}）`);
    for (const line of urls) console.log('  ' + line);
    console.log(`  静态目录：${path.relative(ROOT, DIST) || DIST}`);
    console.log(`  实时价格库：${LIVE_CATALOG}${seededCatalog ? `（${seededCatalog.services} 应用 / ${seededCatalog.plans} 方案，来源 ${seededCatalog.source}）` : '（不可用）'}`);
    console.log(`  自动刷新：${AUTO_REFRESH ? `每 ${REFRESH_INTERVAL_MINUTES} 分钟${STARTUP_REFRESH ? '（启动后立即刷新一次）' : '（跳过启动刷新）'}` : '已禁用（--no-refresh）；可 POST /api/refresh 手动触发'}`);
    console.log(`  手动刷新鉴权：${TOKEN ? '需要 token' : '未设置 token，仅本机回环地址可调用'}`);
    if (HOST === '0.0.0.0') console.log(`  手动触发：curl -X POST http://127.0.0.1:${PORT}/api/refresh${TOKEN ? ' -H "Authorization: Bearer <token>"' : ''}`);
    const apk = listApks()[0];
    if (apk) console.log(`  Android 安装包：http://127.0.0.1:${PORT}${apk.url}`);
    console.log(`  SSE：http://127.0.0.1:${PORT}/api/events · 健康检查：http://127.0.0.1:${PORT}/api/health`);
    if (STARTUP_REFRESH) {
      scheduleAutoRefresh(600);
    } else if (AUTO_REFRESH) {
      // --no-startup-refresh 只跳过“启动后立即刷新”，仍须保留定时刷新：
      // 有历史 nextRefreshAt 则按计划等待（已过期则立即补跑），没有则按间隔排程。
      void readLiveState()
        .then((state) => {
          const due = state?.nextRefreshAt ? new Date(state.nextRefreshAt).getTime() : NaN;
          const wait = Number.isFinite(due)
            ? Math.max(0, due - Date.now())
            : REFRESH_INTERVAL_MINUTES * 60_000;
          scheduleAutoRefresh(wait);
          log(
            wait <= 0
              ? '已跳过启动刷新；上次计划已到期，立即补跑定时刷新'
              : `已跳过启动刷新；下次定时刷新：${new Date(Date.now() + wait).toISOString()}`,
          );
        })
        .catch(() => scheduleAutoRefresh(REFRESH_INTERVAL_MINUTES * 60_000));
    }
  });
}

if (!HELP) {
  main().catch((err) => {
    logError('启动失败：', err?.stack || err);
    process.exit(1);
  });
}
