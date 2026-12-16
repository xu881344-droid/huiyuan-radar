import type { Catalog } from './types';
import { nowISO } from './format';

export const CATALOG_CACHE_KEY = 'huiyuan.catalog.v1';
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 7;

export function getCatalogUrl(): string {
  const envUrl = (import.meta.env.VITE_CATALOG_URL as string | undefined)?.trim();
  const raw = envUrl || './data/catalog.json';
  try {
    return new URL(raw, document.baseURI).toString();
  } catch {
    return raw;
  }
}

export function validateCatalog(raw: unknown): Catalog {
  if (!raw || typeof raw !== 'object') throw new Error('价格库格式错误');
  const data = raw as Partial<Catalog>;
  if (!data.meta || typeof data.meta.updatedAt !== 'string' || !Array.isArray(data.services)) {
    throw new Error('价格库缺少必要字段');
  }
  const services = data.services.filter(
    (s): s is NonNullable<typeof s> =>
      Boolean(s && typeof s.id === 'string' && typeof s.name === 'string' && Array.isArray(s.plans)),
  );
  if (!services.length) throw new Error('价格库为空');
  return { meta: data.meta, services };
}

export function readCatalogCache(): { catalog: Catalog; cachedAt: string | null } | null {
  try {
    const raw = localStorage.getItem(CATALOG_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { cachedAt?: string; catalog?: unknown };
    if (parsed.cachedAt && Date.now() - new Date(parsed.cachedAt).getTime() > CACHE_TTL_MS) {
      // 过期缓存仍可用于离线兜底，但优先请求网络
    }
    const catalog = validateCatalog(parsed.catalog);
    return { catalog, cachedAt: parsed.cachedAt ?? null };
  } catch {
    return null;
  }
}

export function writeCatalogCache(catalog: Catalog): void {
  try {
    localStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify({ cachedAt: nowISO(), catalog }));
  } catch {
    // 本地缓存失败不阻塞使用（可能超出配额或处于隐私模式）
  }
}

export async function fetchCatalog(): Promise<Catalog> {
  const url = getCatalogUrl();
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 9000);
  try {
    const res = await fetch(url, {
      cache: 'no-store',
      headers: { Accept: 'application/json' },
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`价格库请求失败（HTTP ${res.status}）`);
    const json: unknown = await res.json();
    return validateCatalog(json);
  } finally {
    window.clearTimeout(timer);
  }
}
