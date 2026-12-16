/**
 * 实时更新客户端工具（仅被 src/state/AppStore.tsx 使用）
 *
 * - 轮询 ./data/catalog.json：带 ETag/If-None-Match，304 时零解析开销；
 *   若浏览器/代理对 304 处理异常，会自动退化为无 If-None-Match 的 no-store 请求。
 * - 探测 ./api/health：只有命中 live-server 时才接入 SSE（./api/events）；
 *   静态托管（serve.mjs / 纯静态）下自动走轮询。
 * - 轮询间隔默认 90 秒（60–120 秒区间）；测试可通过 window.__HUIYUAN_LIVE_POLL_MS__ 覆盖。
 */
import { validateCatalog } from './catalog';
import type { Catalog } from './types';

export type LiveMode = 'poll' | 'sse';

export interface LiveCatalogInfo {
  source?: string | null;
  etag?: string | null;
  updatedAt?: string | null;
  version?: string | null;
  liveVersion?: number | null;
  priceChangedAt?: string | null;
  services?: number | null;
  plans?: number | null;
}

export interface LiveServerInfo {
  name: string;
  version?: string | null;
  autoRefresh?: boolean;
  intervalMinutes?: number;
  lastRefreshAt?: string | null;
  nextRefreshAt?: string | null;
  catalog?: LiveCatalogInfo | null;
}

export interface LiveFetchResult {
  notModified: boolean;
  catalog: Catalog | null;
  etag: string | null;
  updatedAt: string | null;
  liveVersion: number | null;
}

export interface LiveCatalogEvent {
  type?: string;
  at?: string;
  trigger?: string;
  catalog?: LiveCatalogInfo | null;
  stats?: {
    lastRefreshAt?: string | null;
    plansMatched?: number;
    plansChanged?: number;
    plansUnmatched?: number;
    plansFailed?: number;
    appsFailed?: number;
    changedPlanIds?: string[];
    [key: string]: unknown;
  } | null;
  refresh?: {
    autoRefresh?: boolean;
    intervalMinutes?: number;
    inFlight?: boolean;
    lastRefreshAt?: string | null;
  } | null;
}

export interface LiveEventHandlers {
  onOpen?: () => void;
  onHello?: (payload: LiveCatalogEvent) => void;
  onCatalogUpdated?: (payload: LiveCatalogEvent) => void;
  onRefreshFailed?: (payload: LiveCatalogEvent) => void;
  onShutdown?: (payload: LiveCatalogEvent) => void;
  onError?: () => void;
}

const DEFAULT_POLL_MS = 90_000;
const MIN_OVERRIDE_MS = 500;

/** 轮询间隔（毫秒）。默认 90 秒；测试钩子可设为更短以加速验收。 */
export function getLivePollIntervalMs(): number {
  const raw = (globalThis as { __HUIYUAN_LIVE_POLL_MS__?: unknown }).__HUIYUAN_LIVE_POLL_MS__;
  const n = Number(raw);
  if (Number.isFinite(n) && n >= MIN_OVERRIDE_MS) return n;
  return DEFAULT_POLL_MS;
}

function envCatalogUrl(): string | null {
  const raw = (import.meta.env.VITE_CATALOG_URL as string | undefined)?.trim();
  if (!raw) return null;
  try {
    return new URL(raw, document.baseURI).toString();
  } catch {
    return null;
  }
}

/**
 * 解析实时端点：
 * - 桌面/同源部署（默认）：相对 ./data/catalog.json、./api/health、./api/events；
 * - 移动端/远程部署：构建时设置 VITE_CATALOG_URL=https://域名/data/catalog.json 后，
 *   轮询走该远程价格库，SSE/health 走同源 /api/*；未部署 /api 时自动回退为轮询。
 */
function liveUrl(path: string): string {
  const env = envCatalogUrl();
  if (env) {
    if (path.includes('catalog.json')) return env;
    try {
      return new URL(path.replace(/^\.\//, ''), new URL(env).origin + '/').toString();
    } catch {
      // 回退到页面相对路径
    }
  }
  try {
    return new URL(path, document.baseURI).toString();
  } catch {
    return path;
  }
}

function headerNumber(value: string | null): number | null {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function parseLiveCatalogInfo(json: unknown): LiveCatalogInfo | null {
  if (!json || typeof json !== 'object') return null;
  const raw = json as Record<string, unknown>;
  return {
    source: typeof raw.source === 'string' ? raw.source : null,
    etag: typeof raw.etag === 'string' ? raw.etag : null,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : null,
    version: typeof raw.version === 'string' ? raw.version : null,
    liveVersion: typeof raw.liveVersion === 'number' ? raw.liveVersion : null,
    priceChangedAt: typeof raw.priceChangedAt === 'string' ? raw.priceChangedAt : null,
    services: typeof raw.services === 'number' ? raw.services : null,
    plans: typeof raw.plans === 'number' ? raw.plans : null,
  };
}

/** 探测当前页面是否由 live-server 提供（静态托管返回 null）。 */
export async function probeLiveServer(timeoutMs = 2500): Promise<LiveServerInfo | null> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(liveUrl('./api/health'), {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('json')) return null;
    const json = (await res.json()) as Record<string, unknown>;
    if (!json || json.name !== 'huiyuan-radar-live' || json.ok !== true) return null;
    const refresh = (json.refresh && typeof json.refresh === 'object' ? json.refresh : {}) as Record<string, unknown>;
    return {
      name: 'huiyuan-radar-live',
      version: typeof json.version === 'string' ? json.version : null,
      autoRefresh: typeof refresh.autoRefresh === 'boolean' ? refresh.autoRefresh : undefined,
      intervalMinutes: typeof refresh.intervalMinutes === 'number' ? refresh.intervalMinutes : undefined,
      lastRefreshAt: typeof refresh.lastRefreshAt === 'string' ? refresh.lastRefreshAt : null,
      nextRefreshAt: typeof refresh.nextRefreshAt === 'string' ? refresh.nextRefreshAt : null,
      catalog: parseLiveCatalogInfo(json.catalog),
    };
  } catch {
    return null;
  } finally {
    window.clearTimeout(timer);
  }
}

async function requestCatalog(etag: string | null | undefined, timeoutMs: number): Promise<LiveFetchResult> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (etag) headers['If-None-Match'] = etag;
    const res = await fetch(liveUrl('./data/catalog.json'), {
      cache: 'no-store',
      headers,
      signal: controller.signal,
    });
    if (res.status === 304) {
      return { notModified: true, catalog: null, etag: etag ?? res.headers.get('etag'), updatedAt: null, liveVersion: null };
    }
    if (!res.ok) throw new Error(`实时价格库请求失败（HTTP ${res.status}）`);
    const etagHeader = res.headers.get('etag');
    const updatedAt = res.headers.get('x-catalog-updated-at') || null;
    const liveVersion = headerNumber(res.headers.get('x-catalog-version'));
    const json: unknown = await res.json();
    const catalog = validateCatalog(json);
    return { notModified: false, catalog, etag: etagHeader, updatedAt, liveVersion };
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * 拉取实时价格库（带 ETag 条件请求）。
 * 304 → notModified；200 → 校验后的 catalog。若 304 在当前环境被当作异常（部分 WebView/代理），
 * 自动退化为不带 If-None-Match 的请求重试一次。
 */
export async function fetchLiveCatalog(opts: { etag?: string | null; timeoutMs?: number } = {}): Promise<LiveFetchResult> {
  const timeoutMs = opts.timeoutMs ?? 9000;
  try {
    return await requestCatalog(opts.etag, timeoutMs);
  } catch (err) {
    if (opts.etag) {
      try {
        return await requestCatalog(null, timeoutMs);
      } catch {
        // 保留第一次错误信息更贴近真实原因
      }
    }
    throw err;
  }
}

/** 接入 SSE；失败由调用方退回轮询。返回关闭函数。 */
export function connectLiveEvents(handlers: LiveEventHandlers): () => void {
  if (typeof EventSource === 'undefined') {
    handlers.onError?.();
    return () => {};
  }
  let source: EventSource;
  try {
    source = new EventSource(liveUrl('./api/events'));
  } catch {
    handlers.onError?.();
    return () => {};
  }
  let closed = false;
  const parse = (event: Event): LiveCatalogEvent | null => {
    try {
      return JSON.parse((event as MessageEvent<string>).data) as LiveCatalogEvent;
    } catch {
      return null;
    }
  };
  source.addEventListener('open', () => {
    if (!closed) handlers.onOpen?.();
  });
  source.addEventListener('hello', (event) => {
    if (closed) return;
    const data = parse(event);
    if (data) handlers.onHello?.(data);
  });
  source.addEventListener('catalog-updated', (event) => {
    if (closed) return;
    const data = parse(event);
    if (data) handlers.onCatalogUpdated?.(data);
  });
  source.addEventListener('refresh-failed', (event) => {
    if (closed) return;
    const data = parse(event);
    if (data) handlers.onRefreshFailed?.(data);
  });
  source.addEventListener('shutdown', (event) => {
    if (closed) return;
    const data = parse(event);
    if (data) handlers.onShutdown?.(data);
  });
  source.onerror = () => {
    if (closed) return;
    handlers.onError?.();
  };
  return () => {
    closed = true;
    try {
      source.close();
    } catch {
      // ignore
    }
  };
}

/** 价格库版本标识：用于比较 updatedAt / liveVersion 是否变化。 */
export function catalogRevision(catalog: Catalog | null | undefined): string | null {
  if (!catalog) return null;
  const meta = catalog.meta as Catalog['meta'] & { liveVersion?: number | null };
  return `${meta.updatedAt ?? ''}|${meta.liveVersion ?? ''}`;
}
