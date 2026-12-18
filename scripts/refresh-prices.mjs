#!/usr/bin/env node
/**
 * 会员雷达 · App Store 渠道价格刷新（一次性脚本 / 可被 live-server 定时调用）
 *
 * 数据源：中国区 App Store 网页 API
 *   GET https://apps.apple.com/api/apps/v1/catalog/cn/apps/{appStoreId}
 *       ?platform=web&views=categorizations%2Ctop-in-app-purchasables&l=zh-Hans-CN
 *   - 第 1 页：data[0].views['top-in-app-purchasables'].data[] + next
 *   - 后续页：{ next, data: [...] }（页面结构不同，需分开解析）
 *
 * 更新范围（重要）：
 *   - 只自动核验/更新“App Store 渠道方案”：plan.sourceUrl 或 plan.history[].sourceUrl
 *     指向 apps.apple.com/cn/app/id... 的方案。
 *   - 官网活动价（sourceUrl 为官网/媒体等）一律不自动覆盖，仍需人工复核。
 *   - 非中国区 storefront（/tw/、/sk/ 等）的方案不自动改写，记录为 skipped。
 *   - 匹配采用“高置信优先”：名称/档位/周期/自动续费/价格 + 持久化映射（offerName）+
 *     本轮学到的档位-订阅族关系；有歧义就记为 unmatched，绝不用错误价格覆盖。
 *
 * 输出（默认 live-data/）：
 *   catalog.json        合并后的价格库（基线 + 自动核验结果）
 *   live-state.json     本次刷新状态/覆盖率/更新与未匹配清单/失败应用
 *   price-history.json  价格变化事件流水（仅价格变化时追加）
 *   mapping.json        planId -> App Store offerName 的持久化映射（价格变化时可继续追踪）
 *   mapping.overrides.json（可选，人工维护）planId -> offerName 或 { offerName }
 *   cache/appstore/<appId>.json 原始 API 响应缓存（供 --offline 与排查）
 *
 * 用法：
 *   node scripts/refresh-prices.mjs                 # 全量刷新
 *   node scripts/refresh-prices.mjs --dry-run       # 只计算，不写任何文件
 *   node scripts/refresh-prices.mjs --app=iqiyi,bilibili --limit=5
 *   node scripts/refresh-prices.mjs --offline       # 仅用本地缓存（不联网）
 *   node scripts/refresh-prices.mjs --app=393765873 --api-base=http://127.0.0.1:4199/api/apps
 *   node scripts/refresh-prices.mjs --reset         # 忽略 live-data 中已有自动结果，从基线重建
 *
 * 退出码：0 至少一个应用成功；1 全部目标应用失败或参数错误；2 无目标。
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export const DEFAULT_API_BASE = 'https://apps.apple.com/api/apps';
export const DEFAULT_DATA_DIR = path.join(ROOT, 'live-data');
export const DEFAULT_REFRESH_INTERVAL_MINUTES = 30;

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const STORE_VIEW = 'categorizations,top-in-app-purchasables';

// ---------------------------------------------------------------------------
// 通用工具
// ---------------------------------------------------------------------------

export function parseArgs(argv = process.argv.slice(2)) {
  const flags = new Set();
  const values = {};
  for (const arg of argv) {
    if (arg === '--') break;
    if (arg.startsWith('--')) {
      const eq = arg.indexOf('=');
      if (eq === -1) flags.add(arg.slice(2));
      else values[arg.slice(2, eq)] = arg.slice(eq + 1);
    } else if (arg === '-h') {
      flags.add('help');
    }
  }
  return { flags, values };
}

function toBool(v, fallback = false) {
  if (v === undefined) return fallback;
  return !['0', 'false', 'no', 'off'].includes(String(v).toLowerCase());
}

function toNumber(v, fallback) {
  if (v === undefined || v === null || v === '') return fallback;
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function nowIso() {
  return new Date().toISOString();
}

export function todayLocal(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function roundMoney(n) {
  return Math.round(Number(n) * 100) / 100;
}

function money(n) {
  if (n === null || n === undefined || !Number.isFinite(Number(n))) return '¥—';
  return `¥${roundMoney(n)}`;
}

function relPath(abs) {
  const rel = path.relative(ROOT, abs);
  return (rel.startsWith('..') ? abs : rel).replace(/\\/g, '/');
}

async function readJsonSafe(file) {
  try {
    const raw = await fsp.readFile(file, 'utf8');
    return JSON.parse(raw.replace(/^\uFEFF/, ''));
  } catch {
    return null;
  }
}

async function writeJsonAtomic(file, data, { pretty = false } = {}) {
  await fsp.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.tmp`;
  const body = JSON.stringify(data, null, pretty ? 2 : 0);
  await fsp.writeFile(tmp, body + '\n', 'utf8');
  await fsp.rename(tmp, file);
}

function summarizeError(err) {
  if (!err) return 'unknown error';
  const msg = err.message || String(err);
  return msg.length > 300 ? `${msg.slice(0, 300)}…` : msg;
}

// ---------------------------------------------------------------------------
// 命令行配置
// ---------------------------------------------------------------------------

export function usage() {
  return `会员雷达 · App Store 渠道价格刷新

用法：node scripts/refresh-prices.mjs [选项]

选项：
  --once                     兼容参数（脚本本身就是一次性执行）
  --dry-run                  只抓取与匹配，不写 live-data（不落盘、不更新缓存）
  --app=<a,b>                只刷新指定目标：service id（如 iqiyi）或 App Store 数字 ID
  --limit=<n>                最多刷新 n 个 App（按价格库顺序）
  --data-dir=<path>          运行数据目录，默认 live-data
  --seed=<path>              指定基线价格库（默认自动选择 dist/data 或 src/data 中较新的）
  --reset                    不继承 live-data 中已有的自动核验结果，从基线重建
  --api-base=<url>           App Store API 前缀，默认 ${DEFAULT_API_BASE}
                             也可用环境变量 APPSTORE_API_BASE
  --offline                  不联网，只使用 data-dir/cache/appstore 下的缓存
  --no-cache                 不写 API 响应缓存
  --delay=<ms>               每次请求之间的间隔，默认 700
  --app-delay=<ms>           每个 App 之间的额外间隔，默认 300
  --timeout=<ms>             单次请求超时，默认 15000
  --retries=<n>              429/5xx/网络错误重试次数，默认 4
  --max-pages=<n>            每个 App 最多翻页数，默认 10
  --interval=<minutes>       写入 live-state.nextRefreshAt 时使用的刷新间隔，默认 30
  --verbose                  打印每个 App 的匹配/未匹配明细
  --strict                   存在失败 App 时返回退出码 3（供自动化判断）
  -h, --help                 显示本帮助

说明：脚本不会修改 src/data/catalog.json 或 dist/data/catalog.json。
`;
}

export function resolveConfig(argv = process.argv.slice(2)) {
  const { flags, values } = parseArgs(argv);
  const dataDir = path.resolve(ROOT, values['data-dir'] || DEFAULT_DATA_DIR);
  const cfg = {
    help: flags.has('help'),
    once: flags.has('once'),
    dryRun: flags.has('dry-run'),
    reset: flags.has('reset'),
    offline: flags.has('offline'),
    cache: !flags.has('no-cache'),
    verbose: flags.has('verbose'),
    strict: flags.has('strict'),
    appFilters: (values.app || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
    limit: values.limit !== undefined ? Math.max(0, Math.floor(toNumber(values.limit, 0))) : null,
    dataDir,
    seedPath: values.seed ? path.resolve(ROOT, values.seed) : null,
    apiBase: (values['api-base'] || process.env.APPSTORE_API_BASE || DEFAULT_API_BASE).replace(/\/+$/, ''),
    delayMs: Math.max(0, toNumber(values.delay, 700)),
    appDelayMs: Math.max(0, toNumber(values['app-delay'], 300)),
    timeoutMs: Math.max(1000, toNumber(values.timeout, 15000)),
    retries: Math.max(1, Math.floor(toNumber(values.retries, 4))),
    retryBaseMs: Math.max(200, toNumber(values['retry-base'], 2500)),
    maxPages: Math.max(1, Math.floor(toNumber(values['max-pages'], 10))),
    intervalMinutes: Math.max(1, toNumber(values.interval, DEFAULT_REFRESH_INTERVAL_MINUTES)),
  };
  return cfg;
}

// ---------------------------------------------------------------------------
// 基线/历史数据装载
// ---------------------------------------------------------------------------

function isCatalogLike(data) {
  return Boolean(data && typeof data === 'object' && data.meta && Array.isArray(data.services));
}

function catalogTime(catalog) {
  const t = Date.parse(catalog?.meta?.updatedAt || '');
  if (Number.isFinite(t)) return t;
  return 0;
}

/**
 * 选择基线：dist 与 src 中 meta.updatedAt 较新的一个（相同则 dist）。
 * 构建产物 dist 与 src 同步时 updatedAt 相同，优先 dist（部署环境往往只有 dist）。
 */
async function pickBaselinePath(cfg) {
  if (cfg.seedPath) return { path: cfg.seedPath, kind: 'explicit' };
  const dist = path.join(ROOT, 'dist', 'data', 'catalog.json');
  const src = path.join(ROOT, 'src', 'data', 'catalog.json');
  const [distData, srcData] = await Promise.all([readJsonSafe(dist), readJsonSafe(src)]);
  const distOk = isCatalogLike(distData);
  const srcOk = isCatalogLike(srcData);
  if (distOk && srcOk) {
    return catalogTime(distData) >= catalogTime(srcData)
      ? { path: dist, kind: 'dist' }
      : { path: src, kind: 'src' };
  }
  if (distOk) return { path: dist, kind: 'dist' };
  if (srcOk) return { path: src, kind: 'src' };
  return null;
}

function planHistoryKey(plan) {
  return (plan?.history ?? [])
    .map((p) => `${String(p?.date ?? '').slice(0, 10)}|${p?.price}`)
    .join(',');
}

function baselineSnapshot(plan) {
  return {
    price: plan.price,
    listPrice: plan.listPrice ?? null,
    lastChecked: plan.lastChecked ?? null,
    historyKey: planHistoryKey(plan),
  };
}

function snapshotMatches(snapshot, baselinePlan) {
  if (!snapshot || !baselinePlan) return false;
  return (
    Number(snapshot.price) === Number(baselinePlan.price) &&
    (snapshot.listPrice ?? null) === (baselinePlan.listPrice ?? null) &&
    (snapshot.lastChecked ?? null) === (baselinePlan.lastChecked ?? null) &&
    String(snapshot.historyKey ?? '') === planHistoryKey(baselinePlan)
  );
}

export function mergeHistory(base = [], extra = [], limit = 80) {
  const out = [];
  const seen = new Set();
  for (const p of [...(base || []), ...(extra || [])]) {
    if (!p || typeof p !== 'object') continue;
    const date = String(p.date ?? '').slice(0, 10);
    const price = Number(p.price);
    if (!date || !Number.isFinite(price)) continue;
    const key = `${date}|${price}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...p, date, price });
  }
  return out.slice(-limit);
}

/**
 * 组装工作价格库：
 *   baseline（src/dist 最新人工核验）是结构与人工内容的唯一权威；
 *   live-data 中已有自动核验结果仅在“该方案自上次自动核验后未被人为改动”时保留，
 *   这样以后扩充到 100 应用/500+ 方案时，新应用会自动纳入，人工改动也会覆盖旧自动价。
 */
export async function loadSeed(cfg) {
  const basePick = await pickBaselinePath(cfg);
  if (!basePick) {
    throw new Error('找不到基线价格库：请先运行 pnpm build 或确认 src/data/catalog.json 存在');
  }
  const baselineRaw = await readJsonSafe(basePick.path);
  if (!isCatalogLike(baselineRaw)) {
    throw new Error(`基线价格库格式错误：${relPath(basePick.path)}`);
  }
  const baseline = structuredClone(baselineRaw);

  const liveCatalogPath = path.join(cfg.dataDir, 'catalog.json');
  const liveStatePath = path.join(cfg.dataDir, 'live-state.json');
  const useOverlay = !cfg.reset && !cfg.seedPath;
  const prevCatalog = useOverlay ? await readJsonSafe(liveCatalogPath) : null;
  const prevState = useOverlay ? await readJsonSafe(liveStatePath) : null;

  let overlayUsed = false;
  let carriedPlans = 0;
  let baselineResetPlans = [];
  let droppedLivePlans = 0;

  const working = structuredClone(baseline);
  const baselinePlans = new Map();
  for (const service of baseline.services) {
    for (const plan of service.plans ?? []) baselinePlans.set(plan.id, { serviceId: service.id, plan });
  }

  if (isCatalogLike(prevCatalog)) {
    const prevPlans = new Map();
    for (const service of prevCatalog.services) {
      for (const plan of service.plans ?? []) prevPlans.set(plan.id, { serviceId: service.id, plan });
    }
    for (const [planId] of prevPlans) {
      if (!baselinePlans.has(planId)) droppedLivePlans += 1;
    }
    const autoBaseline = prevState?.autoBaseline && typeof prevState.autoBaseline === 'object' ? prevState.autoBaseline : {};
    for (const service of working.services) {
      for (const plan of service.plans ?? []) {
        const prev = prevPlans.get(plan.id);
        if (!prev) continue;
        const snapshot = autoBaseline[plan.id];
        if (!snapshot) continue; // 该方案从未自动核验：以基线（人工）为准
        if (!snapshotMatches(snapshot, plan)) {
          baselineResetPlans.push(plan.id); // 基线被人为更新过：丢弃旧自动价，重新核验
          continue;
        }
        const prevPlan = prev.plan;
        plan.price = prevPlan.price;
        plan.listPrice = prevPlan.listPrice ?? null;
        plan.lastChecked = prevPlan.lastChecked ?? plan.lastChecked ?? null;
        plan.autoCheckedAt = prevPlan.autoCheckedAt ?? null;
        plan.history = mergeHistory(plan.history, prevPlan.history);
        carriedPlans += 1;
        overlayUsed = true;
      }
    }
  }
  const prevLiveVersion = isCatalogLike(prevCatalog) ? Number(prevCatalog.meta?.liveVersion) || 0 : 0;

  return {
    working,
    baseline,
    baselinePlans,
    prevLiveVersion,
    seedInfo: {
      baseline: relPath(basePick.path),
      baselineKind: basePick.kind,
      baselineUpdatedAt: baseline.meta.updatedAt ?? null,
      overlay: overlayUsed ? relPath(liveCatalogPath) : null,
      reset: cfg.reset,
      carriedPlans,
      baselineResetPlans,
      droppedLivePlans,
    },
    prevState: prevState ?? null,
    carriedPlanIds: carriedPlans ? new Set() : new Set(),
    liveCatalogPath,
    liveStatePath,
  };
}

// ---------------------------------------------------------------------------
// 目标选择与覆盖率
// ---------------------------------------------------------------------------

const APP_STORE_HOST_RE = /apps\.apple\.com/i;

export function parseAppStoreUrl(url) {
  if (!url || !APP_STORE_HOST_RE.test(url)) return null;
  const idMatch = String(url).match(/\/id(\d+)/);
  if (!idMatch) return null;
  const storeMatch = String(url).match(/apps\.apple\.com\/([a-z]{2})\/app\//i);
  return { appStoreId: idMatch[1], storefront: storeMatch ? storeMatch[1].toLowerCase() : 'cn' };
}

function appStoreSourceOfPlan(plan) {
  if (plan?.sourceUrl && APP_STORE_HOST_RE.test(plan.sourceUrl)) return plan.sourceUrl;
  const history = Array.isArray(plan?.history) ? plan.history : [];
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const url = history[i]?.sourceUrl;
    if (url && APP_STORE_HOST_RE.test(url)) return url;
  }
  return null;
}

/**
 * 扫描价格库，得到：
 *  - groups: appStoreId -> [{ serviceId, service, plan, appStoreUrl, storefront }]
 *  - manualPlanCount / skippedPlans / servicesWithAppStore
 */
export function collectTargets(catalog, appMetaFile = null, cfg = {}) {
  const appMetaById = new Map();
  for (const app of appMetaFile?.apps ?? []) {
    if (app?.appStoreId != null) appMetaById.set(String(app.appStoreId), app);
  }
  const groups = new Map();
  const skippedPlans = [];
  let totalPlans = 0;
  let manualPlans = 0;
  let appStoreChannelPlans = 0;
  let servicesWithAppStore = 0;
  let manualOnlyServices = 0;

  for (const service of catalog.services) {
    let serviceHasAppStore = false;
    for (const plan of service.plans ?? []) {
      totalPlans += 1;
      const appStoreUrl = appStoreSourceOfPlan(plan);
      if (!appStoreUrl) {
        manualPlans += 1;
        continue;
      }
      appStoreChannelPlans += 1;
      const parsed = parseAppStoreUrl(appStoreUrl);
      if (!parsed) {
        skippedPlans.push({
          planId: plan.id,
          serviceId: service.id,
          appStoreUrl,
          reason: '无法从 sourceUrl 解析 App Store 数字 ID',
        });
        continue;
      }
      if (parsed.storefront !== 'cn') {
        skippedPlans.push({
          planId: plan.id,
          serviceId: service.id,
          appStoreUrl,
          reason: `非中国区 App Store（/${parsed.storefront}/），CN API 不自动改写`,
        });
        continue;
      }
      serviceHasAppStore = true;
      const meta = appMetaById.get(parsed.appStoreId);
      if (!groups.has(parsed.appStoreId)) {
        groups.set(parsed.appStoreId, {
          appStoreId: parsed.appStoreId,
          appName: meta?.appName || service.appStoreName || service.name,
          artist: meta?.artistName || service.appStoreArtist || '',
          serviceIds: new Set(),
          plans: [],
        });
      }
      const group = groups.get(parsed.appStoreId);
      group.serviceIds.add(service.id);
      group.plans.push({
        serviceId: service.id,
        serviceName: service.name,
        plan,
        appStoreId: parsed.appStoreId,
        appStoreUrl,
        storefront: parsed.storefront,
      });
    }
    if (serviceHasAppStore) servicesWithAppStore += 1;
    else manualOnlyServices += 1;
  }

  // 应用过滤：service id 或 App Store 数字 ID
  let targetIds = null;
  if (cfg.appFilters?.length) {
    targetIds = new Set();
    for (const token of cfg.appFilters) {
      if (/^\d+$/.test(token)) {
        if (!groups.has(token)) {
          const known = [...groups.keys()].find((id) => id === token);
          if (!known) {
            // 允许指定一个没有内购方案的目标？没有意义，直接报错提醒。
            throw new Error(`--app=${token} 不是当前价格库中任何 App Store 渠道方案的 App ID`);
          }
        }
        targetIds.add(token);
        continue;
      }
      const service = catalog.services.find((s) => s.id === token);
      if (!service) throw new Error(`--app=${token} 不是已知的 service id 或 App Store 数字 ID`);
      let matched = false;
      for (const [appId, group] of groups) {
        if (group.serviceIds.has(token)) {
          targetIds.add(appId);
          matched = true;
        }
      }
      if (!matched) {
        throw new Error(`--app=${token} 对应应用没有 App Store 渠道方案，无法自动刷新`);
      }
    }
  }

  let ordered = [...groups.values()];
  if (targetIds) ordered = ordered.filter((g) => targetIds.has(g.appStoreId));
  if (cfg.limit != null) ordered = ordered.slice(0, cfg.limit);

  const targetedAppIds = new Set(ordered.map((g) => g.appStoreId));
  let targetedPlans = 0;
  let eligiblePlans = 0;
  let targetedServices = new Set();
  for (const group of ordered) {
    targetedPlans += group.plans.length;
    eligiblePlans += group.plans.length;
    for (const rec of group.plans) {
      targetedServices.add(rec.serviceId);
      rec.servicePlanCount = group.plans.length;
    }
  }

  return {
    groups: ordered,
    allAppStoreGroups: groups,
    targetedAppIds,
    skippedPlans,
    stats: {
      servicesTotal: catalog.services.length,
      plansTotal: totalPlans,
      manualPlans,
      manualOnlyServices,
      appStoreChannelPlans,
      appStoreServices: servicesWithAppStore,
      appStoreEligiblePlans: appStoreChannelPlans - skippedPlans.length,
      skippedNonCnPlans: skippedPlans.length,
      targetedApps: ordered.length,
      targetedServices: targetedServices.size,
      targetedPlans,
      eligiblePlans,
    },
  };
}

// ---------------------------------------------------------------------------
// App Store API 抓取
// ---------------------------------------------------------------------------

function buildFirstPageUrl(apiBase, appId) {
  return `${apiBase}/v1/catalog/cn/apps/${appId}?platform=web&views=${encodeURIComponent(STORE_VIEW)}&l=zh-Hans-CN`;
}

function isRetryableStatus(status) {
  return status === 408 || status === 425 || status === 429 || status === 500 || status === 502 || status === 503 || status === 504;
}

async function fetchJsonWithRetry(url, cfg, label = '') {
  let lastError = null;
  for (let attempt = 1; attempt <= cfg.retries; attempt += 1) {
    let retryWait = null;
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': UA,
          Accept: 'application/json',
          Referer: 'https://apps.apple.com/',
        },
        signal: AbortSignal.timeout(cfg.timeoutMs),
      });
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status}`);
        err.status = res.status;
        if (isRetryableStatus(res.status) && attempt < cfg.retries) {
          const retryAfter = Number(res.headers.get('retry-after'));
          retryWait = Number.isFinite(retryAfter) && retryAfter > 0
            ? Math.min(retryAfter * 1000, 30000)
            : Math.min(cfg.retryBaseMs * 2 ** (attempt - 1), 30000);
          lastError = err;
        } else {
          throw err;
        }
      } else {
        const text = await res.text();
        try {
          return JSON.parse(text);
        } catch {
          throw new Error(`响应不是合法 JSON（HTTP ${res.status}）`);
        }
      }
    } catch (err) {
      lastError = err;
      const message = err?.message || String(err);
      const isHttp4xx = /^HTTP 4\d\d/.test(message) && !/HTTP 429/.test(message);
      if (isHttp4xx || attempt >= cfg.retries) break;
      if (retryWait == null) {
        const isTimeout = err?.name === 'TimeoutError' || err?.name === 'AbortError';
        lastError = new Error(isTimeout ? `请求超时（${cfg.timeoutMs}ms）` : message);
        retryWait = Math.min(cfg.retryBaseMs * 2 ** (attempt - 1), 30000);
      }
    }
    if (retryWait != null && attempt < cfg.retries) {
      await sleep(retryWait);
    }
  }
  throw lastError || new Error('请求失败');
}

function cacheFileFor(cfg, appId) {
  return path.join(cfg.dataDir, 'cache', 'appstore', `${appId}.json`);
}

/**
 * 抓取单个 App 的全部（最多 maxPages 页）内购项目。
 * 返回 { app, items, pages, fromCache, cachedAt, warning }；失败抛错。
 */
export async function fetchAppStoreApp(appId, cfg) {
  const cacheFile = cacheFileFor(cfg, appId);
  if (cfg.offline) {
    const cached = await readJsonSafe(cacheFile);
    if (!cached || !Array.isArray(cached.items)) {
      throw new Error(`离线缓存缺失：${relPath(cacheFile)}（请先联网运行一次刷新）`);
    }
    return {
      app: cached.app ?? null,
      items: cached.items,
      pages: cached.pages ?? 1,
      fromCache: true,
      cachedAt: cached.fetchedAt ?? null,
      warning: cached.warning ?? null,
    };
  }

  const items = [];
  let app = null;
  let pages = 0;
  let warning = null;
  let url = buildFirstPageUrl(cfg.apiBase, appId);
  let pageIndex = 0;

  while (url && pageIndex < cfg.maxPages) {
    if (pageIndex > 0 && cfg.delayMs > 0) await sleep(cfg.delayMs);
    let json;
    try {
      json = await fetchJsonWithRetry(url, cfg, `app=${appId} page=${pageIndex}`);
    } catch (err) {
      if (pageIndex === 0) throw new Error(`App ${appId} 第 1 页抓取失败：${summarizeError(err)}`);
      warning = `第 ${pageIndex + 1} 页抓取失败（已保留前 ${items.length} 项）：${summarizeError(err)}`;
      break;
    }

    let view = null;
    if (pageIndex === 0) {
      const d = json?.data?.[0];
      if (!d) throw new Error(`App ${appId} 未返回应用数据（可能已下架或 API 变更）`);
      app = {
        name: d.attributes?.name ?? null,
        artist: d.attributes?.artistName ?? null,
        url: d.attributes?.url ?? null,
      };
      view = d.views?.['top-in-app-purchasables'];
    } else {
      view = { next: json?.next, data: json?.data };
    }
    if (!view || !Array.isArray(view.data)) break;
    if (!view.data.length) break;
    items.push(...view.data);
    pages += 1;
    pageIndex += 1;
    if (!view.next) break;
    if (pageIndex >= cfg.maxPages) break;
    url = `${cfg.apiBase}${view.next}${view.next.includes('?') ? '&' : '?'}platform=web`;
  }

  const result = {
    appId,
    apiBase: cfg.apiBase,
    fetchedAt: nowIso(),
    app,
    pages,
    items,
    warning,
  };
  if (cfg.cache && items.length) {
    await writeJsonAtomic(cacheFile, result);
  }
  if (cfg.delayMs > 0 && cfg.appDelayMs > 0) await sleep(cfg.appDelayMs);
  return {
    app: result.app,
    items: result.items,
    pages: result.pages,
    fromCache: false,
    cachedAt: result.fetchedAt,
    warning,
  };
}

// ---------------------------------------------------------------------------
// 匹配器（纯函数，可被 QA 单测）
// ---------------------------------------------------------------------------

const CYCLE_BY_PERIOD = {
  P1M: 'month',
  P3M: 'quarter',
  P1Y: 'year',
  P1W: 'week',
  P7D: 'week',
  P1D: 'day',
};

const CYCLE_WORDS =
  /非自动续费|非自动续订|不自动续费|一次性|单次|连续包月|连续包季|连续包年|连续包周|连包月|连包季|连包年|连续订阅|连续订购|连续续订|自动续费|自动续订|自动订阅|自动续期|包月|包季|包年|包周|月付|季付|年付|月度|季度|年度|月卡|季卡|年卡|周卡|1个月|一个月|3个月|三个月|12个月|十二个月|1年|一年|单月|单季|单年|首月|首季|首年|30天|90天|365天|连续/g;

// 促销/首购/试用类修饰词：分组时忽略（避免同一商品因“新春优选/首购/试用”被拆成多个候选）；评分与 canonical 选择时反而会降权
const PROMO_WORDS =
  /新春优选|新春|首购|首单|首次|首月|首季|首年|首周|首开|首充|新人|新客|新用户|前两月|前3月|前三个月|尝鲜|体验|试用|限时|特惠|优惠|促销|活动|惊喜|折扣|特价|专享|福利/g;

// 档位修饰词：用于防止“VIP 方案”被“SVIP 商品”或“普通会员方案”被“全屏/SVIP 商品”误匹配。
// 仅当“商品带有方案没有的档位修饰词”时直接判为不同档位；反之方案多出的修饰词只做降权
// （因为 App Store 商品名常省略“黄金/白金”等档位，如爱奇艺只写“连续包月”）。
const QUALIFIER_WORDS = [
  'svip',
  '超级',
  '白金',
  '铂金',
  '黄金',
  '粉钻',
  '钻石',
  '豪华',
  '至尊',
  '智尊',
  '尊享',
  '旗舰',
  '精英',
  '加强',
  '高级',
  '专业',
  '标准',
  '基础',
  'plus',
  'pro',
  'max',
  'ultra',
  'elite',
  'premium',
  '情侣',
  '儿童',
  '学生',
  '联合',
  '醒图',
  '即梦',
  '酷喵',
  '普通',
  '大会员',
  '绿钻',
  '听书',
  '音乐包',
  '备份',
  '8t',
  '全屏',
  '畅练',
  '直播',
  '体育',
  '足球',
  '创作',
];

// 计算“独有证据”时忽略的通用词：用于避免仅凭“会员/套餐/年卡”等泛化词在价格不一致时误匹配
const GENERIC_IDENTITY_WORDS =
  /内购项|包月套餐|会员卡|自动续费|自动续订|自动订阅|连续|会员|套餐|订阅|年卡|月卡|季卡|周卡|包月|包季|包年|月度|季度|年度|计划|服务|权益|svip|vip|卡/g;

const MEMBER_RE = /会员|vip|svip|订阅|包月|包季|包年|月卡|季卡|年卡|联合|会员卡|音乐包|听书|畅练|套餐|课程|训练营|计划|尊享|权益/;
const CONSUMABLE_RE =
  /b币|乐币|k币|奇点|积分|点券|金币|钻石|充值|代金券|优惠券|红包|模板|草稿|超前点播|付费-?[0-9]+元|^[0-9]+元|购买|导出|单次|次数包|礼物/;

/** 去除渠道/平台后缀括号与“App Store”等字样 */
function stripChannelNoise(text) {
  let s = String(text ?? '');
  s = s.replace(/[（(]\s*(?:app\s*store|appstore|ios|苹果|apple)[^）)]*[）)]/gi, '');
  s = s.replace(/[（(]\s*[^）)]*app\s*store[^）)]*[）)]/gi, '');
  s = s.replace(/\b(?:app\s*store|appstore|ios)\b/gi, '');
  s = s.replace(/苹果(?:渠道|端|商店)?/g, '');
  return s;
}

/** 归一化文本：全角转半角、小写、去渠道、去标点空白 */
export function normalizeText(text) {
  let s = String(text ?? '').normalize('NFKC').toLowerCase();
  s = stripChannelNoise(s);
  s = s.replace(/[×✕✖]/g, '');
  s = s.replace(/[\s·•\-—_/\\:：,，.。;；!！?？'"“”‘’()（）[\]【】「」《》<>+＋&＆|~～*＊]/g, '');
  return s;
}

export function stripCycleWords(normalized) {
  return String(normalized ?? '').replace(CYCLE_WORDS, '');
}

function identityOfName(name) {
  const normalized = normalizeText(name);
  const stripped = stripCycleWords(normalized);
  return stripped || normalized;
}

export function qualifiersOf(text) {
  const normalized = String(text ?? '').normalize('NFKC').toLowerCase();
  const tokens = tokensOf(normalized);
  const set = new Set();
  for (const q of QUALIFIER_WORDS) {
    if (/^[a-z0-9]+$/.test(q)) {
      if (tokens.has(q)) set.add(q);
    } else if (normalized.includes(q)) {
      set.add(q);
    }
  }
  return set;
}

function qualifierDiff(planQuals, itemQuals) {
  const extraItem = [...itemQuals].filter((q) => !planQuals.has(q));
  const missingPlan = [...planQuals].filter((q) => !itemQuals.has(q));
  return { extraItem, missingPlan };
}

/**
 * 计算商品名的“分组标识”与“是否泛化名称”：
 *  - 去掉促销词、周期词后剩余的名称用于分组；
 *  - 若剩余为空/纯数字/纯平台词（如“连续包月”“连续包月2”“连续包月[iphone]”），
 *    视为泛化名称，归到同一个周期基名（用于芒果TV这类商品名只有“连续包月”的 App）。
 */
function analyzeItemName(name) {
  const normalized = normalizeText(name);
  const promoStripped = normalized.replace(PROMO_WORDS, '');
  const rest = stripCycleWords(promoStripped);
  const genericSuffix = /^[0-9]+(天|日)?$/.test(rest) || /^(iphone|ipad|android|安卓|pad|tv|手机|试用)$/.test(rest);
  if (rest === '' || genericSuffix) {
    let base = promoStripped
      .replace(/[0-9]+(天|日)?$/, '')
      .replace(/(iphone|ipad|android|安卓|tv|手机)$/, '');
    if (!base) base = promoStripped;
    return {
      identity: base,
      generic: true,
      stripped: rest,
    };
  }
  return { identity: rest, generic: false, stripped: rest };
}

function tokensOf(str) {
  const set = new Set();
  for (const m of String(str ?? '').matchAll(/[a-z0-9]+/g)) {
    if (m[0].length >= 1) set.add(m[0]);
  }
  for (const m of String(str ?? '').matchAll(/[\u4e00-\u9fff]+/g)) {
    const run = m[0];
    if (run.length === 1) set.add(run);
    for (let i = 0; i < run.length - 1; i += 1) set.add(run.slice(i, i + 2));
  }
  return set;
}

/** 去掉“会员/套餐/年卡/内购项”等通用词后的独有词 tokens */
function distinctiveTokensOf(text) {
  return tokensOf(String(text ?? '').replace(GENERIC_IDENTITY_WORDS, ''));
}

function dice(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const x of a) if (b.has(x)) inter += 1;
  return (2 * inter) / (a.size + b.size);
}

function containsIdentity(longId, shortId) {
  if (!longId || !shortId || longId === shortId) return false;
  // 纯 ASCII 的短标识（如 vip / go / 8t）必须按完整 token 命中，避免 vip 命中 svip
  if (/^[a-z0-9]+$/.test(shortId)) return tokensOf(longId).has(shortId);
  return longId.includes(shortId);
}

function inferCycleFromText(text) {
  const t = normalizeText(text);
  if (!t) return null;
  // 使用统一的显式时长解析：12/24/36/48/60 个月 → year；3 个月 → quarter；1 个月 → month；
  // 6 个月 / 2 个月等无法归入月/季/年的 → 'other'（不参与月/季/年方案匹配）
  const dur = durationMonthsFromText(t);
  if (dur === 12 || dur === 24 || dur === 36 || dur === 48 || dur === 60 || dur === 9999) return 'year';
  if (dur === 3) return 'quarter';
  if (dur === 1) return 'month';
  if (dur != null) return 'other';
  if (/1周|一周|周卡|weekly|p1w|p7d/.test(t)) return 'week';
  if (/\d+\s*天/.test(t)) return 'other';
  if (/yearly|annual|12months?|p1y/.test(t)) return 'year';
  if (/quarterly|3months?|p3m/.test(t)) return 'quarter';
  if (/monthly|1months?|p1m/.test(t)) return 'month';
  return null;
}

/**
 * 显式时长解析（月数）。用于拒绝“2年方案匹配到1年商品”这类错误：
 *  - 优先识别数字：4年→48、2年→24、1年→12、12个月→12、6个月→6、365天→12、90天→3、30天→1、半年→6；
 *  - 再识别中文数字与卡种词：一年→12、两年→24、三年→36、四年→48、年卡/年度/连续包年→12、季卡→3、月卡→1；
 *  - 永久/终身/长期→9999；无法判断→null（不参与时长守卫）。
 */
export function durationMonthsFromText(text) {
  const t = String(text ?? '').normalize('NFKC').toLowerCase();
  if (!t) return null;
  // “包月套餐4”“畅读套餐17”这类内购项名里的数字不是时长，不能按“包月/套餐”推断周期；
  // 交给显式周期/人工 override 处理。
  if (/包月套餐/.test(t) || /套餐\s*[0-9ivx]+$/.test(t)) return null;
  if (/永久|终身|长期/.test(t)) return 9999;
  if (/半年/.test(t)) return 6;
  let m = t.match(/(\d+)\s*年/);
  if (m) return Number(m[1]) * 12;
  if (/两年|二年/.test(t)) return 24;
  if (/三年/.test(t)) return 36;
  if (/四年/.test(t)) return 48;
  if (/五年/.test(t)) return 60;
  if (/一年/.test(t)) return 12;
  m = t.match(/(\d+)\s*个?月/);
  if (m) return Number(m[1]);
  if (/一个月|单月/.test(t)) return 1;
  if (/三个月/.test(t)) return 3;
  if (/十二个月/.test(t)) return 12;
  m = t.match(/(\d+)\s*天/);
  if (m) {
    const days = Number(m[1]);
    if (days >= 360) return 12;
    if (days >= 85) return 3;
    if (days >= 28) return 1;
    return null;
  }
  if (/年卡|年度|连续包年|包年|年费/.test(t)) return 12;
  if (/单年/.test(t)) return 12;
  if (/季卡|季度|连续包季|包季|季费|单季/.test(t)) return 3;
  if (/月卡|月度|连续包月|包月|月费|单月/.test(t)) return 1;
  return null;
}

function parseMoney(v) {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string') {
    const m = v.replace(/,/g, '').match(/-?\d+(?:\.\d+)?/);
    if (m) return Number(m[0]);
  }
  return null;
}

/** 把 API 原始内购项目转成匹配器使用的结构 */
export function normalizeAppStoreItem(raw) {
  const a = raw?.attributes ?? {};
  const offers = Array.isArray(a.offers) ? a.offers : [];
  const offer = offers[0] ?? {};
  const price = parseMoney(offer.price ?? offer.priceFormatted);
  const periodRaw = offer.recurringSubscriptionPeriod ?? null;
  const period = periodRaw ? String(periodRaw).toUpperCase() : null;
  const introRaw = Array.isArray(offer.discounts) ? offer.discounts[0] : null;
  const introPrice = introRaw ? parseMoney(introRaw.price ?? introRaw.priceFormatted) : null;
  const name = String(a.name ?? '').trim();
  const offerName = String(a.offerName ?? raw?.id ?? '').trim();
  const family = a.subscriptionFamilyName ? String(a.subscriptionFamilyName).trim() : '';
  const familyRank = a.subscriptionFamilyRank ?? null;
  const combinedText = `${name} ${family} ${offerName}`;
  const autoRenew = Boolean(period) || /连续|自动续费|自动续订|自动订阅|续订/.test(combinedText);
  // 周期推断：有订阅周期字段时以字段为准；否则只看商品名/订阅族（不能看 offerName：
  // 例如“清言首购VIP”的 offerName 含 month，但它是一次性首购包，不是月卡）。
  const cycle = CYCLE_BY_PERIOD[period] ?? inferCycleFromText(`${name} ${family}`);
  const durationMonths = durationMonthsFromText(`${name} ${family}`);
  const membershipLike =
    a.isSubscription === true ||
    Boolean(period) ||
    MEMBER_RE.test(name) ||
    MEMBER_RE.test(family) ||
    MEMBER_RE.test(offerName);
  const consumable = CONSUMABLE_RE.test(name) && !(a.isSubscription === true || MEMBER_RE.test(name.replace(CONSUMABLE_RE, '')));
  const identity = identityOfName(name);
  const nameAnalysis = analyzeItemName(name);
  const familyNormalized = normalizeText(family);
  const familyIdentity = familyNormalized ? stripCycleWords(familyNormalized) || familyNormalized : '';
  const item = {
    id: String(raw?.id ?? ''),
    raw,
    name,
    offerName,
    key: offerName || String(raw?.id ?? '') || `${name}|${price}`,
    family,
    familyRank,
    familyIdentity,
    familyKey: familyIdentity ? `${familyIdentity}#${familyRank ?? ''}` : '',
    isSubscription: a.isSubscription === true,
    autoRenew,
    period,
    cycle,
    durationMonths,
    price,
    introPrice,
    currency: offer.currencyCode ?? null,
    isMembership: Boolean(membershipLike && !consumable && price != null),
    identity,
    groupIdentity: nameAnalysis.identity,
    genericName: nameAnalysis.generic,
    qualifiers: qualifiersOf(name),
    tokens: tokensOf(identity),
    description: a.description?.standard ?? '',
    url: a.url ?? null,
  };
  item.promoPenalty = offerPenalty(item) * 20;
  return item;
}

function offerPenalty(item) {
  const offer = String(item.offerName ?? '').toLowerCase();
  let penalty = 0;
  if (/(trial|discount|saleonly|promo|promotion|cohort|intro|first|1st|free|newuser|bonus|gift|bf\d+)/i.test(offer)) penalty += 1;
  if (PROMO_WORDS.test(item.name || '')) penalty += 1;
  return penalty;
}

function compareCanonicalItems(a, b) {
  const pa = offerPenalty(a);
  const pb = offerPenalty(b);
  if (pa !== pb) return pa - pb;
  const la = String(a.offerName || '').length;
  const lb = String(b.offerName || '').length;
  if (la !== lb) return la - lb;
  return String(a.offerName || '').localeCompare(String(b.offerName || ''));
}

function pickCanonical(items) {
  return items.slice().sort(compareCanonicalItems)[0];
}

function precomputePlan(rec) {
  const plan = rec.plan;
  const normalizedName = normalizeText(plan.name);
  const nameIdentityRaw = stripCycleWords(normalizedName);
  const identity = nameIdentityRaw || normalizedName;
  const normalizedTier = normalizeText(plan.tier || '');
  const tierIdentity = stripCycleWords(normalizedTier) || normalizedTier;
  return {
    planId: plan.id,
    identity,
    identityRaw: nameIdentityRaw,
    tierIdentity,
    tierTokens: tokensOf(tierIdentity),
    identityTokens: tokensOf(identity),
    price: Number(plan.price),
    listPrice: plan.listPrice == null ? null : Number(plan.listPrice),
    cycle: plan.cycle,
    autoRenew: plan.autoRenew === true ? true : plan.autoRenew === false ? false : null,
    kind: plan.kind ?? 'personal',
    serviceName: rec.serviceName ?? '',
    qualifiers: qualifiersOf(`${plan.name || ''} ${plan.tier || ''}`),
    distinctiveTokens: distinctiveTokensOf(`${identity} ${tierIdentity}`),
    durationMonths: durationMonthsFromText(`${plan.name || ''} ${plan.tier || ''}`),
  };
}

function hardFilterPlanItem(pre, item) {
  if (!item.isMembership) return { ok: false, reason: 'not-membership' };
  if (pre.autoRenew === true && !item.autoRenew) return { ok: false, reason: 'auto-renew-mismatch' };
  if (pre.autoRenew === false && item.autoRenew) return { ok: false, reason: 'auto-renew-mismatch' };
  if (item.cycle !== pre.cycle) {
    // 一次性内购的商品名常常不带周期（如“扇贝大会员”就是一次性年卡）；
    // 仅对“非自动续费方案 + 非自动续费商品 + 周期未知”放行，且后续 Stage A 会要求更强证据。
    const cycleUnknownAllowed = pre.autoRenew === false && item.autoRenew === false && item.cycle == null;
    if (!cycleUnknownAllowed) return { ok: false, reason: 'cycle-mismatch' };
  }
  // 显式时长守卫：计划 4 年 / 商品 1 年、计划 2 年 / 商品 1 年等直接拒绝
  if (pre.durationMonths != null && item.durationMonths != null && pre.durationMonths !== item.durationMonths) {
    return { ok: false, reason: 'duration-mismatch' };
  }
  return { ok: true };
}

/** 专有词重叠：方案去掉通用词后的独有 tokens 是否出现在商品名/订阅族里 */
function hasDistinctiveEvidence(pre, item) {
  if (!pre.distinctiveTokens || !pre.distinctiveTokens.size) return false;
  const itemTokens = new Set([...(item.tokens || []), ...tokensOf(item.familyIdentity || '')]);
  for (const token of pre.distinctiveTokens) {
    if (itemTokens.has(token)) return true;
  }
  return false;
}

/** 计算规划方案与一个内购项目的相似度分数（仅在通过硬过滤后调用） */
export function scorePlanItem(pre, item) {
  const { extraItem, missingPlan } = qualifierDiff(pre.qualifiers || new Set(), item.qualifiers || new Set());
  if (extraItem.length) {
    // 商品属于方案未声明的更高/其他档位（如方案“VIP 会员”遇到“SVIP 会员”“全屏会员”），直接不匹配
    return {
      total: 0,
      nameScore: 0,
      tierScore: 0,
      familyScore: 0,
      priceScore: 0,
      qualifierPenalty: 0,
      blockedByQualifier: extraItem,
      nameBy: null,
      tierBy: null,
      nameDetail: '',
      promoPenalty: 0,
    };
  }
  const qualifierPenalty = Math.min(70, missingPlan.length * 35);
  const promoPenalty = item.promoPenalty || 0;
  let nameScore = 0;
  let nameBy = null;
  let nameDetail = '';
  if (pre.identity && item.identity) {
    if (pre.identity === item.identity) {
      nameScore = 100;
      nameBy = 'name-exact';
    } else if (containsIdentity(item.identity, pre.identity) || containsIdentity(pre.identity, item.identity)) {
      const shortLen = Math.min(pre.identity.length, item.identity.length);
      const longLen = Math.max(pre.identity.length, item.identity.length);
      nameScore = shortLen >= 2 ? (shortLen / longLen >= 0.6 ? 82 : 65) : 0;
      nameBy = nameScore ? 'name-contains' : null;
    } else {
      const d = dice(pre.identityTokens, item.tokens);
      nameDetail = d.toFixed(2);
      if (d >= 0.8) {
        nameScore = 74;
        nameBy = 'name-similar';
      } else if (d >= 0.6) {
        nameScore = 52;
        nameBy = 'name-similar';
      } else if (d >= 0.45) {
        nameScore = 32;
        nameBy = 'name-weak';
      } else if (d >= 0.3) {
        nameScore = 14;
        nameBy = 'name-weak';
      }
    }
  }

  let tierScore = 0;
  let tierBy = null;
  if (pre.tierIdentity && pre.tierIdentity !== pre.identity) {
    if (item.identity && pre.tierIdentity === item.identity) {
      tierScore = 46;
      tierBy = 'tier-name';
    } else if (item.familyIdentity && pre.tierIdentity === item.familyIdentity) {
      tierScore = 46;
      tierBy = 'tier-family';
    } else if (item.identity && pre.tierIdentity.length >= 2 && item.identity.includes(pre.tierIdentity)) {
      tierScore = 34;
      tierBy = 'tier-contains';
    } else if (item.familyIdentity && pre.tierIdentity.length >= 2 && item.familyIdentity.includes(pre.tierIdentity)) {
      tierScore = 34;
      tierBy = 'tier-family';
    } else {
      const d = Math.max(
        item.identity ? dice(pre.tierTokens, tokensOf(item.identity)) : 0,
        item.familyIdentity ? dice(pre.tierTokens, tokensOf(item.familyIdentity)) : 0,
      );
      if (d >= 0.75) {
        tierScore = 30;
        tierBy = 'tier-similar';
      } else if (d >= 0.5) {
        tierScore = 18;
        tierBy = 'tier-similar';
      } else if (d >= 0.34) {
        tierScore = 8;
        tierBy = 'tier-weak';
      }
    }
  }

  let familyScore = 0;
  if (item.familyIdentity && pre.identity) {
    if (item.familyIdentity === pre.identity) {
      familyScore = 30;
    } else if (
      (containsIdentity(item.familyIdentity, pre.identity) || containsIdentity(pre.identity, item.familyIdentity)) &&
      Math.min(item.familyIdentity.length, pre.identity.length) >= 3
    ) {
      familyScore = 20;
    } else {
      const d = dice(pre.identityTokens, tokensOf(item.familyIdentity));
      if (d >= 0.7) familyScore = 16;
      else if (d >= 0.5) familyScore = 8;
    }
  }

  let priceScore = 0;
  if (pre.price != null && Number.isFinite(pre.price) && Math.abs(item.price - pre.price) <= 0.005) priceScore = 30;

  const rawTotal = nameScore + tierScore + familyScore + priceScore;
  return {
    total: Math.max(0, rawTotal - qualifierPenalty - promoPenalty),
    nameScore,
    tierScore,
    familyScore,
    priceScore,
    qualifierPenalty,
    promoPenalty,
    blockedByQualifier: [],
    nameBy,
    tierBy,
    nameDetail,
  };
}

function itemGroupKey(item) {
  return `${item.cycle ?? '?'}|${item.autoRenew ? 'auto' : 'once'}|${item.groupIdentity || item.identity || item.name}|${item.price}`;
}

function briefItem(item, score = null) {
  return {
    name: item.name,
    offerName: item.offerName,
    price: item.price,
    period: item.period,
    cycle: item.cycle,
    autoRenew: item.autoRenew,
    family: item.family || null,
    familyRank: item.familyRank ?? null,
    ...(score ? { score: Math.round(score.total), nameScore: score.nameScore, tierScore: score.tierScore, priceScore: score.priceScore } : {}),
    promoPenalty: item.promoPenalty || 0,
  };
}

/**
 * 核心匹配：plan 记录（含 plan 对象）与某一 App 的归一化内购项目列表。
 *
 * 优先级：
 *   0) 人工 override（planId -> offerName）
 *   1) 持久化映射（offerName），价格变化后仍能继续追踪
 *   2) Stage A：名称/档位/订阅族 + 自动续费 + 周期 + 价格加权；要求高分且领先次优
 *   3) Stage B：同一周期/续费类型下，当前价唯一命中一个商品组（价格辅助，需无冲突）
 *   4) Stage C：本轮/历史映射学到的“档位 -> 订阅族(rank)”关系，唯一命中
 *
 * 返回 { results: Map<planId, match>, diagnostics: Map<planId, diag> }
 */
export function matchPlans({ plans, items, persistedMapping = {}, overrides = {}, appStoreId = '', appName = '', now = nowIso() }) {
  // 人工标记「保留基线、不参与自动匹配」：override 设为 __manual__ / manual / skip / false / { skip: true }
  const isManualSkip = (v) =>
    v === false || v === 'manual' || v === 'manual-skip' || v === '__manual__' || v === 'skip' ||
    (v && typeof v === 'object' && (v.skip === true || v.manual === true));
  const skipIds = new Set(plans.filter((rec) => isManualSkip(overrides?.[rec.plan.id])).map((rec) => rec.plan.id));
  const eligibleItems = items.filter((it) => it.isMembership);
  const itemKey = (it) => it.key;
  const usedKeys = new Set();
  const results = new Map();
  const diagnostics = new Map();
  const preByPlan = new Map();

  for (const rec of plans) {
    const pre = precomputePlan(rec);
    preByPlan.set(rec.plan.id, pre);
    diagnostics.set(rec.plan.id, {
      reason: skipIds.has(rec.plan.id) ? 'manual-skip' : null,
      stageA: [],
      stageB: null,
      rejectCounts: {},
      mappingInvalid: null,
      overrideMissing: false,
    });
  }

  const diagOf = (rec) => diagnostics.get(rec.plan.id);

  // --- 0/1) override 与持久化映射 -----------------------------------------
  for (const rec of plans) {
    const planId = rec.plan.id;
    if (skipIds.has(planId)) continue;
    const diag = diagOf(rec);
    const override = overrides?.[planId];
    const overrideOffer = typeof override === 'string' ? override : override?.offerName;
    const mapping = persistedMapping?.[planId];
    const candidates = [];
    if (overrideOffer) candidates.push({ offerName: String(overrideOffer), matchedBy: 'manual-override' });
    if (mapping?.offerName && (mapping.appStoreId == null || String(mapping.appStoreId) === String(appStoreId))) {
      candidates.push({ offerName: String(mapping.offerName), matchedBy: 'persisted-mapping' });
    }
    for (const cand of candidates) {
      const item = eligibleItems.find((it) => it.offerName === cand.offerName || it.id === cand.offerName);
      if (!item) {
        if (cand.matchedBy === 'manual-override') diag.overrideMissing = true;
        continue;
      }
      if (usedKeys.has(itemKey(item))) continue;
      const hf = hardFilterPlanItem(preByPlan.get(planId), item);
      // 人工 override 视为已确认映射：即使启发式硬过滤（周期/时长/续费类型）不认可，也以人工指定为准
      if (!hf.ok && cand.matchedBy !== 'manual-override') {
        diag.mappingInvalid = hf.reason;
        continue;
      }
      results.set(planId, {
        planId,
        rec,
        item,
        matchedBy: cand.matchedBy,
        stage: cand.matchedBy === 'manual-override' ? 'override' : 'mapping',
        score: null,
        candidates: [],
      });
      usedKeys.add(itemKey(item));
      break;
    }
  }

  // --- Stage A：名称/档位/价格相似度 ---------------------------------------
  for (const rec of plans) {
    const planId = rec.plan.id;
    if (skipIds.has(planId)) continue;
    if (results.has(planId)) continue;
    const pre = preByPlan.get(planId);
    const diag = diagOf(rec);
    const groups = new Map();
    const rejectCounts = {};
    for (const item of eligibleItems) {
      if (usedKeys.has(itemKey(item))) continue;
      const hf = hardFilterPlanItem(pre, item);
      if (!hf.ok) {
        rejectCounts[hf.reason] = (rejectCounts[hf.reason] ?? 0) + 1;
        continue;
      }
      const gkey = itemGroupKey(item);
      if (!groups.has(gkey)) groups.set(gkey, { gkey, items: [], bestItem: null, bestScore: null });
      const g = groups.get(gkey);
      g.items.push(item);
      const score = scorePlanItem(pre, item);
      if (
        !g.bestScore ||
        score.total > g.bestScore.total ||
        (score.total === g.bestScore.total && compareCanonicalItems(item, g.bestItem) < 0)
      ) {
        g.bestItem = item;
        g.bestScore = score;
      }
    }
    diag.rejectCounts = rejectCounts;
    const rankedAll = [...groups.values()].sort((a, b) => b.bestScore.total - a.bestScore.total || a.gkey.localeCompare(b.gkey));
    const ranked = rankedAll.filter((g) => g.bestScore.total > 0);
    diag.stageA = (ranked.length ? ranked : rankedAll).slice(0, 3).map((g) => ({
      ...briefItem(g.bestItem, g.bestScore),
      groupSize: g.items.length,
    }));
    if (!ranked.length) continue;

    const top = ranked[0];
    const second = ranked[1];
    const minScore = pre.kind === 'promo' ? 80 : 55;
    const margin = top.bestScore.total - (second ? second.bestScore.total : -Infinity);
    const evidence = top.bestScore.nameScore + top.bestScore.tierScore + top.bestScore.familyScore;
    if (top.bestScore.total < minScore) continue;
    if (margin < 10) {
      if (top.bestScore.total > 0) diag.reason = 'ambiguous';
      continue;
    }
    if (evidence < 20) continue;
    if (pre.kind === 'promo' && Math.abs(top.bestItem.price - pre.price) > 0.005) continue;
    // 价格不一致时要求更强证据：总分 ≥ 85，或方案独有词（去掉“会员/套餐/年卡”等）确实出现在商品中。
    // 防止“读书会员 年卡（包月套餐4）¥198”被泛化的“1年会员 ¥60”带走；
    // 同时保留“番茄小说超级会员”这类“App 名 + 档位”或“付费会员卡 → 30天付费会员卡”的正向匹配。
    const priceDiffers = pre.price != null && Number.isFinite(pre.price) && Math.abs(top.bestItem.price - pre.price) > 0.005;
    if (priceDiffers && top.bestScore.total < 85 && !hasDistinctiveEvidence(pre, top.bestItem)) {
      diag.reason = diag.reason || 'low-confidence';
      continue;
    }

    const item = pickCanonical(top.items);
    results.set(planId, {
      planId,
      rec,
      item,
      matchedBy: top.bestScore.nameBy || top.bestScore.tierBy || 'similarity',
      stage: 'A',
      score: top.bestScore,
      candidates: ranked.slice(0, 3).map((g) => briefItem(pickCanonical(g.items), g.bestScore)),
    });
    usedKeys.add(itemKey(item));
  }

  // --- Stage B：价格辅助的唯一命中（需无冲突、无歧义） ----------------------
  const stageBClaims = new Map(); // groupKey -> [{ rec, items, item }]
  for (const rec of plans) {
    const planId = rec.plan.id;
    if (skipIds.has(planId)) continue;
    if (results.has(planId)) continue;
    const pre = preByPlan.get(planId);
    const diag = diagOf(rec);
    if (pre.kind === 'promo') continue; // 促销方案不做价格改写
    if (!pre.identityRaw) continue; // 名称去掉周期后为空，无法确认是同一商品
    if (pre.price == null || !Number.isFinite(pre.price)) continue;
    const candidates = eligibleItems.filter(
      (it) =>
        !usedKeys.has(itemKey(it)) &&
        hardFilterPlanItem(pre, it).ok &&
        qualifierDiff(pre.qualifiers, it.qualifiers).extraItem.length === 0 &&
        Math.abs(it.price - pre.price) <= 0.005,
    );
    if (!candidates.length) continue;
    const groups = new Map();
    for (const it of candidates) {
      const gkey = `${itemGroupKey(it)}`;
      if (!groups.has(gkey)) groups.set(gkey, []);
      groups.get(gkey).push(it);
    }
    if (groups.size !== 1) {
      diag.stageB = 'price-multiple';
      diag.stageA = [...groups.values()].slice(0, 3).map((g) => ({ ...briefItem(pickCanonical(g)), priceOnly: true }));
      continue;
    }
    const [gkey, groupItems] = [...groups.entries()][0];
    const claimKey = `${pre.cycle}|${pre.autoRenew}|${pre.price}|${gkey}`;
    if (!stageBClaims.has(claimKey)) stageBClaims.set(claimKey, []);
    stageBClaims.get(claimKey).push({ rec, items: groupItems, claimKey });
  }
  for (const [, claims] of stageBClaims) {
    if (claims.length !== 1) {
      for (const claim of claims) {
        const diag = diagOf(claim.rec);
        diag.stageB = 'price-conflict';
        diag.stageA = claim.items.slice(0, 3).map((it) => ({ ...briefItem(it), priceOnly: true }));
      }
      continue;
    }
    const { rec, items: groupItems } = claims[0];
    const planId = rec.plan.id;
    if (skipIds.has(planId)) continue;
    if (results.has(planId)) continue;
    const item = pickCanonical(groupItems);
    if (usedKeys.has(itemKey(item))) continue;
    results.set(planId, {
      planId,
      rec,
      item,
      matchedBy: 'price-unique',
      stage: 'B',
      score: null,
      candidates: groupItems.slice(0, 3).map((it) => briefItem(it)),
    });
    usedKeys.add(itemKey(item));
  }

  // --- Stage B2：泛化商品名（仅“连续包月/连续包季”等）+ 订阅族归属 App 名 -----
  // 适用于芒果TV 这类 App Store 商品名不含档位的应用：只有“连续包月/连续包季/连续包年”。
  // 条件严格：方案没有任何档位修饰词；该价位所有候选都是泛化名称；订阅族名包含 App/服务名；唯一分组且无冲突。
  const serviceNames = new Set();
  for (const candidateName of [appName, ...plans.map((p) => p.serviceName || '')]) {
    const n = normalizeText(candidateName);
    if (n.length >= 2) serviceNames.add(n);
  }
  const genericClaims = new Map();
  for (const rec of plans) {
    const planId = rec.plan.id;
    if (skipIds.has(planId)) continue;
    if (results.has(planId)) continue;
    const pre = preByPlan.get(planId);
    const diag = diagOf(rec);
    if (pre.kind === 'promo') continue;
    if (!pre.identityRaw) continue;
    if (pre.qualifiers && pre.qualifiers.size > 0) continue;
    if (pre.price == null || !Number.isFinite(pre.price)) continue;
    const candidates = eligibleItems.filter(
      (it) =>
        !usedKeys.has(itemKey(it)) &&
        hardFilterPlanItem(pre, it).ok &&
        Math.abs(it.price - pre.price) <= 0.005 &&
        it.genericName,
    );
    if (!candidates.length) continue;
    const linked = candidates.filter((it) => {
      const fam = it.familyIdentity || '';
      if (!fam) return false;
      for (const sn of serviceNames) if (fam.includes(sn)) return true;
      return false;
    });
    if (!linked.length || linked.length !== candidates.length) continue;
    const groups = new Map();
    for (const it of linked) {
      const gkey = itemGroupKey(it);
      if (!groups.has(gkey)) groups.set(gkey, []);
      groups.get(gkey).push(it);
    }
    if (groups.size !== 1) {
      diag.stageB = diag.stageB || 'price-multiple';
      continue;
    }
    const [gkey, groupItems] = [...groups.entries()][0];
    const claimKey = `${pre.cycle}|${pre.autoRenew}|${pre.price}|${gkey}`;
    if (!genericClaims.has(claimKey)) genericClaims.set(claimKey, []);
    genericClaims.get(claimKey).push({ rec, items: groupItems, claimKey });
  }
  for (const [, claims] of genericClaims) {
    if (claims.length !== 1) {
      for (const claim of claims) diagOf(claim.rec).stageB = 'price-conflict';
      continue;
    }
    const { rec, items: groupItems } = claims[0];
    const planId = rec.plan.id;
    if (skipIds.has(planId)) continue;
    if (results.has(planId)) continue;
    const item = pickCanonical(groupItems);
    if (usedKeys.has(itemKey(item))) continue;
    results.set(planId, {
      planId,
      rec,
      item,
      matchedBy: 'price-generic-family',
      stage: 'B2',
      score: null,
      candidates: groupItems.slice(0, 3).map((it) => briefItem(it)),
    });
    usedKeys.add(itemKey(item));
  }

  // --- Stage C：学到的档位 -> 订阅族(rank) 关系，唯一命中 --------------------
  const learned = new Map(); // tierIdentity -> Map<familyKey, Set<planId>>
  const NAME_BASED = new Set([
    'manual-override',
    'name-exact',
    'name-contains',
    'name-similar',
    'name-weak',
    'tier-name',
    'tier-family',
    'tier-contains',
    'tier-similar',
    'tier-weak',
  ]);
  const learn = (rec, item) => {
    const pre = preByPlan.get(rec.plan.id);
    const tier = pre.tierIdentity;
    if (!tier || !item.familyKey) return;
    if (item.promoPenalty) return; // 不拿促销/首季优惠 SKU 的订阅族去推断其他周期
    if (/^(vip|svip|会员|会员订阅|套餐|订阅)$/.test(tier)) return;
    if (!learned.has(tier)) learned.set(tier, new Map());
    const famMap = learned.get(tier);
    if (!famMap.has(item.familyKey)) famMap.set(item.familyKey, new Set());
    famMap.get(item.familyKey).add(rec.plan.id);
  };
  // 只从“名称/档位证据”或人工 override 命中的方案学习；价格唯一（Stage B）命中的商品不用于跨周期推断，
  // 避免把某个特价 SKU 的订阅族 rank（如乐视视频会员#7 ¥13）错误套到同档位其他周期。
  for (const match of results.values()) {
    if ((match.stage === 'A' || match.stage === 'override') && match.item.promoPenalty === 0) learn(match.rec, match.item);
  }
  // 也利用上一轮持久化映射里记录的订阅族信息（本轮未命中的方案可以先学习已命中方案的档位）
  for (const rec of plans) {
    if (results.has(rec.plan.id)) continue;
      if (skipIds.has(rec.plan.id)) continue;
      const mapping = persistedMapping?.[rec.plan.id];
    if (mapping?.familyKey && mapping?.tierIdentity && NAME_BASED.has(String(mapping.firstMatchedBy || ''))) {
      // 仅采用与本轮学习一致的档位信息；映射自带 tier 时也纳入学习
      const pre = preByPlan.get(rec.plan.id);
      if (pre.tierIdentity && pre.tierIdentity === mapping.tierIdentity) {
        const item = eligibleItems.find((it) => it.offerName === mapping.offerName);
        if (item && item.cycle === pre.cycle && (pre.autoRenew == null || item.autoRenew === pre.autoRenew)) learn(rec, item);
      }
    }
  }
  const learnableTiers = new Set();
  for (const [tier, famMap] of learned) {
    // 仅当同一档位下所有已匹配方案指向同一订阅族时，才把该关系用于推断
    if (famMap.size === 1) learnableTiers.add(tier);
  }

  for (const rec of plans) {
    const planId = rec.plan.id;
    if (skipIds.has(planId)) continue;
    if (results.has(planId)) continue;
    const pre = preByPlan.get(planId);
    const diag = diagOf(rec);
    if (pre.kind === 'promo') continue;
    if (!pre.tierIdentity || !learnableTiers.has(pre.tierIdentity)) continue;
    const famMap = learned.get(pre.tierIdentity);
    const [targetFamilyKey] = [...famMap.keys()];
    if (!targetFamilyKey) continue;
    const candidates = eligibleItems.filter(
      (it) =>
        !usedKeys.has(itemKey(it)) &&
        hardFilterPlanItem(pre, it).ok &&
        qualifierDiff(pre.qualifiers, it.qualifiers).extraItem.length === 0 &&
        it.familyKey === targetFamilyKey,
    );
    if (!candidates.length) continue;
    const groups = new Map();
    for (const it of candidates) {
      const gkey = itemGroupKey(it);
      if (!groups.has(gkey)) groups.set(gkey, []);
      groups.get(gkey).push(it);
    }
    if (groups.size !== 1) {
      diag.reason = 'ambiguous';
      diag.stageA = [...groups.values()].slice(0, 3).map((g) => ({ ...briefItem(pickCanonical(g)), tierFamilyLearned: true }));
      continue;
    }
    const groupItems = [...groups.values()][0];
    const item = pickCanonical(groupItems);
    results.set(planId, {
      planId,
      rec,
      item,
      matchedBy: 'tier-family-learned',
      stage: 'C',
      score: null,
      candidates: groupItems.slice(0, 3).map((it) => briefItem(it)),
    });
    usedKeys.add(itemKey(item));
  }

  // --- 未匹配诊断 ----------------------------------------------------------
  for (const rec of plans) {
    const planId = rec.plan.id;
    if (skipIds.has(planId)) continue;
    if (results.has(planId)) continue;
    const pre = preByPlan.get(planId);
    const diag = diagOf(rec);
    const rc = diag.rejectCounts || {};
    if (diag.reason) continue;
    if (diag.stageB === 'price-conflict') {
      diag.reason = 'price-conflict';
    } else if (diag.stageB === 'price-multiple') {
      diag.reason = 'price-multiple';
    } else if (rec.plan.kind === 'promo') {
      diag.reason = 'promo-plan';
    } else if (diag.stageA?.length) {
      diag.reason = 'low-confidence';
    } else if (diag.mappingInvalid) {
      diag.reason = `mapping-invalid:${diag.mappingInvalid}`;
    } else if ((rc['auto-renew-mismatch'] ?? 0) > 0 && (rc['cycle-mismatch'] ?? 0) === 0) {
      diag.reason = 'auto-renew-mismatch';
    } else if ((rc['duration-mismatch'] ?? 0) > 0) {
      diag.reason = 'duration-mismatch';
    } else if ((rc['cycle-mismatch'] ?? 0) > 0) {
      diag.reason = 'cycle-mismatch';
    } else {
      diag.reason = 'no-confident-match';
    }
    // 给人工复核提供候选：优先同名/相似名，其次同周期同续费类型
    if (!diag.stageA?.length) {
      const near = eligibleItems
        .map((it) => ({ it, score: scorePlanItem(pre, it) }))
        .filter((x) => x.score.total > 0)
        .sort((a, b) => b.score.total - a.score.total)
        .slice(0, 3)
        .map((x) => briefItem(x.it, x.score));
      diag.stageA = near.length
        ? near
        : eligibleItems
            .filter((it) => it.cycle === pre.cycle && (pre.autoRenew == null || it.autoRenew === pre.autoRenew))
            .slice(0, 3)
            .map((it) => briefItem(it));
    }
  }

  return { results, diagnostics, preByPlan };
}

// ---------------------------------------------------------------------------
// 应用刷新与结果合并
// ---------------------------------------------------------------------------

function makeUpdatedPlanRecord({ rec, item, match, baselinePlan, now, today }) {
  const plan = rec.plan;
  const oldPrice = Number(plan.price);
  const newPrice = roundMoney(item.price);
  const oldListPrice = plan.listPrice == null ? null : Number(plan.listPrice);
  let newListPrice = oldListPrice;
  if (newListPrice != null) {
    if (Math.abs(newListPrice - oldPrice) <= 0.005) newListPrice = newPrice;
    if (newPrice >= newListPrice - 0.005) newListPrice = null;
  }
  const priceChanged = Math.abs(newPrice - oldPrice) >= 0.005;
  const listChanged =
    (newListPrice == null) !== (oldListPrice == null) ||
    (newListPrice != null && oldListPrice != null && Math.abs(newListPrice - oldListPrice) >= 0.005);
  return {
    plan,
    oldPrice,
    newPrice,
    oldListPrice,
    newListPrice,
    priceChanged,
    listChanged,
    changed: priceChanged || listChanged,
    matchedBy: match.matchedBy,
    stage: match.stage,
    score: match.score,
    item,
    baselinePlan,
    now,
    today,
  };
}

function applyPlanMatch({ rec, item, match, baselinePlan, now, today, stateArrays }) {
  const plan = rec.plan;
  const rec2 = makeUpdatedPlanRecord({ rec, item, match, baselinePlan, now, today });
  const { oldPrice, newPrice, oldListPrice, newListPrice, priceChanged, listChanged, changed } = rec2;

  plan.price = newPrice;
  plan.listPrice = newListPrice;
  plan.lastChecked = today;
  plan.autoCheckedAt = now;
  // 当自动核验价与人工基线价不同，自动改写 note：明确“当前 App Store 渠道价”，并保留人工备注，避免旧 note 矛盾。
  // 价格回到基线价时恢复基线 note；同一结果重复运行保持幂等。
  if (baselinePlan) {
    const basePrice = Number(baselinePlan.price);
    if (Number.isFinite(basePrice) && Math.abs(basePrice - newPrice) >= 0.005) {
      const baseNote = String(baselinePlan.note ?? '').trim();
      const autoNote = `App Store 当前渠道价 ${money(newPrice)}（可能为活动价，以购买页为准；${today} 自动核验）。`;
      plan.note = baseNote ? `${autoNote} 人工核验备注：${baseNote}` : autoNote;
    } else {
      plan.note = baselinePlan.note ?? plan.note ?? null;
    }
  }
  if (priceChanged) {
    const history = Array.isArray(plan.history) ? plan.history : [];
    const last = history[history.length - 1];
    if (!(last && String(last.date ?? '').slice(0, 10) === today && Math.abs(Number(last.price) - newPrice) <= 0.005)) {
      history.push({
        date: today,
        price: newPrice,
        note: `App Store 渠道自动核验：${money(oldPrice)} → ${money(newPrice)}`,
        sourceUrl: item.url || rec.appStoreUrl,
      });
    }
    plan.history = mergeHistory(history, [], 80);
  }

  const entry = {
    planId: plan.id,
    planName: plan.name,
    serviceId: rec.serviceId,
    serviceName: rec.serviceName,
    appStoreId: rec.appStoreId,
    appName: stateArrays.appName,
    itemName: item.name,
    offerName: item.offerName,
    family: item.family || null,
    period: item.period,
    matchedBy: match.matchedBy,
    stage: match.stage,
    score: match.score ? Math.round(match.score.total) : null,
    oldPrice,
    newPrice,
    oldListPrice,
    newListPrice,
    priceChanged,
    listChanged,
    changed,
    checkedAt: now,
  };
  stateArrays.updatedPlans.push(entry);
  if (changed) {
    stateArrays.changedPlans.push(entry);
    stateArrays.historyEvents.push({
      at: now,
      date: today,
      serviceId: rec.serviceId,
      planId: plan.id,
      planName: plan.name,
      appStoreId: rec.appStoreId,
      offerName: item.offerName,
      itemName: item.name,
      oldPrice,
      newPrice,
      oldListPrice,
      newListPrice,
    });
  }
  return rec2;
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const idx = next;
      next += 1;
      results[idx] = await fn(items[idx], idx);
    }
  }
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, () => worker()));
  return results;
}

/**
 * 执行一次刷新（不写控制台帮助，供 CLI 与 live-server 调用）。
 * 返回 { code, state, catalog, written, ... }。
 */
export async function runRefresh(cfg, { log = () => {} } = {}) {
  const started = Date.now();
  const startedAt = nowIso();
  const now = startedAt;
  const today = todayLocal(new Date(started));

  const seed = await loadSeed(cfg);
  const working = seed.working;
  const baseline = seed.baseline;
  const baselinePlans = seed.baselinePlans;

  let appMetaFile = null;
  try {
    appMetaFile = await readJsonSafe(path.join(ROOT, 'src', 'data', 'app-meta.json'));
  } catch {
    appMetaFile = null;
  }

  const targets = collectTargets(working, appMetaFile, cfg);
  const prevState = seed.prevState;
  const prevMappingFile = await readJsonSafe(path.join(cfg.dataDir, 'mapping.json'));
  const prevMapping = prevMappingFile?.mappings && typeof prevMappingFile.mappings === 'object' ? prevMappingFile.mappings : {};
  let overrideFile = null;
  const overridePath = path.join(cfg.dataDir, 'mapping.overrides.json');
  overrideFile = await readJsonSafe(overridePath);
  const overrides = overrideFile?.overrides && typeof overrideFile.overrides === 'object' ? overrideFile.overrides : overrideFile && typeof overrideFile === 'object' ? overrideFile : {};
  // 支持 { "overrides": {...} } 与直接 { planId: ... } 两种写法，忽略注释键
  const cleanOverrides = {};
  for (const [key, value] of Object.entries(overrides)) {
    if (key === 'schemaVersion' || key === 'note' || key === 'updatedAt') continue;
    cleanOverrides[key] = value;
  }

  const stateArrays = {
    updatedPlans: [],
    changedPlans: [],
    unmatchedPlans: [],
    failedApps: [],
    skippedPlans: targets.skippedPlans.map((p) => ({ ...p })),
    historyEvents: [],
    apps: [],
    fetchWarnings: [],
    removedMappings: [],
  };

  const newMapping = { ...prevMapping };
  const nextAutoBaseline = {};
  const carriedPlanIds = new Set();
  // 被继承的自动核验方案：保留其 autoBaseline 快照，确保下一次仍能识别基线是否被人为改动
  for (const service of working.services) {
    for (const plan of service.plans ?? []) {
      const b = baselinePlans.get(plan.id);
      if (!b) continue;
      const prev = prevState?.autoBaseline?.[plan.id];
      if (prev && snapshotMatches(prev, b.plan) && plan.autoCheckedAt && plan.price === prev.price && plan.lastChecked === prev.lastChecked) {
        // 仅当工作副本中确实保留了自动价时才算 carried
        if (plan.autoCheckedAt && plan.price === (prev.price ?? plan.price)) {
          carriedPlanIds.add(plan.id);
          nextAutoBaseline[plan.id] = baselineSnapshot(b.plan);
        }
      }
    }
  }

  const totalTargets = targets.groups.length;
  log(`[refresh] 基线：${seed.seedInfo.baseline}（${working.services.length} 个应用 / ${targets.stats.plansTotal} 个方案）`);
  if (seed.seedInfo.overlay) {
    log(`[refresh] 继承已有自动核验：${seed.seedInfo.carriedPlans} 个方案${seed.seedInfo.baselineResetPlans.length ? `；因人工基线变更重置 ${seed.seedInfo.baselineResetPlans.length} 个` : ''}`);
  } else if (cfg.reset) {
    log('[refresh] --reset：忽略 live-data 中已有自动结果，以基线重建');
  }
  log(
    `[refresh] 目标：${targets.stats.targetedApps} 个 App（${targets.stats.eligiblePlans} 个 App Store 方案）；` +
      `官网/人工复核方案 ${targets.stats.manualPlans} 个不自动改写` +
      (targets.stats.skippedNonCnPlans ? `；非 CN 跳过 ${targets.stats.skippedNonCnPlans} 个` : ''),
  );

  const appResults = await mapLimit(targets.groups, 1, async (group, index) => {
    const appStart = Date.now();
    const label = `[${index + 1}/${totalTargets}] ${group.appName}（${group.appStoreId}）`;
    let fetched;
    try {
      fetched = await fetchAppStoreApp(group.appStoreId, cfg);
    } catch (err) {
      const error = summarizeError(err);
      log(`${label} 抓取失败：${error}（保留旧价格）`);
      return { group, ok: false, error };
    }
    const appName = fetched.app?.name || group.appName;
    const items = fetched.items.map(normalizeAppStoreItem).filter((it) => it.price != null);
    log(
      `${label} 抓取 ${items.length} 项内购（${fetched.pages} 页${fetched.fromCache ? '，离线缓存' : ''}${fetched.warning ? `；警告：${fetched.warning}` : ''}）`,
    );

    const appOverrides = {};
    for (const rec of group.plans) if (overrides[rec.plan.id] !== undefined) appOverrides[rec.plan.id] = overrides[rec.plan.id];

    const { results, diagnostics, preByPlan } = matchPlans({
      plans: group.plans,
      items,
      persistedMapping: prevMapping,
      overrides,
      appStoreId: group.appStoreId,
      appName,
      now,
    });

    const localArrays = {
      updatedPlans: [],
      changedPlans: [],
      unmatchedPlans: [],
      historyEvents: [],
      appName,
    };
    const appApplied = [];
    const appUnmatched = [];
    for (const rec of group.plans) {
      const planId = rec.plan.id;
      const match = results.get(planId);
      if (match) {
        const baselinePlan = baselinePlans.get(planId)?.plan ?? rec.plan;
        const applied = applyPlanMatch({ rec, item: match.item, match, baselinePlan, now, today, stateArrays: localArrays });
        appApplied.push(applied);
        newMapping[planId] = {
          appStoreId: group.appStoreId,
          appName,
          offerName: match.item.offerName,
          itemName: match.item.name,
          family: match.item.family || null,
          familyKey: match.item.familyKey || null,
          familyRank: match.item.familyRank ?? null,
          period: match.item.period,
          cycle: match.item.cycle,
          autoRenew: match.item.autoRenew,
          tierIdentity: preByPlan.get(planId)?.tierIdentity || null,
          matchedBy: match.matchedBy,
          firstMatchedBy: prevMapping[planId]?.firstMatchedBy ?? match.matchedBy,
          matchedAt: prevMapping[planId]?.matchedAt ?? now,
          verifiedAt: now,
          lastSeenPrice: match.item.price,
          appStoreUrl: rec.appStoreUrl,
        };
        nextAutoBaseline[planId] = baselineSnapshot(baselinePlan);
        carriedPlanIds.delete(planId);
      } else {
        const diag = diagnostics.get(planId);
        const baselinePlan = baselinePlans.get(planId)?.plan ?? rec.plan;
        appUnmatched.push({
          planId,
          planName: rec.plan.name,
          serviceId: rec.serviceId,
          serviceName: rec.serviceName,
          appStoreId: group.appStoreId,
          appName,
          tier: rec.plan.tier ?? null,
          cycle: rec.plan.cycle,
          autoRenew: rec.plan.autoRenew ?? null,
          price: rec.plan.price,
          listPrice: rec.plan.listPrice ?? null,
          kind: rec.plan.kind ?? null,
          matchedByPrevious: prevMapping[planId]?.matchedBy ?? null,
          reason: diag?.reason || 'unmatched',
          candidates: diag?.stageA ?? [],
          baselinePrice: baselinePlan?.price ?? null,
        });
        // 该 App 抓取成功但方案未匹配：删除旧映射，避免以后继续误用已消失的商品
        if (prevMapping[planId]) {
          delete newMapping[planId];
          stateArrays.removedMappings.push({ planId, offerName: prevMapping[planId].offerName, reason: diag?.reason || 'unmatched' });
        }
      }
    }

    // 汇总到全局
    stateArrays.updatedPlans.push(...localArrays.updatedPlans);
    stateArrays.changedPlans.push(...localArrays.changedPlans);
    stateArrays.historyEvents.push(...localArrays.historyEvents);
    stateArrays.unmatchedPlans.push(...localArrays.unmatchedPlans, ...appUnmatched);
    if (fetched.warning) stateArrays.fetchWarnings.push({ appStoreId: group.appStoreId, appName, warning: fetched.warning });

    const changedHere = localArrays.changedPlans.length;
    const matchedHere = appApplied.length;
    const unmatchedHere = appUnmatched.length;
    log(
      `${label} 匹配 ${matchedHere}/${group.plans.length}，变更 ${changedHere}，未匹配 ${unmatchedHere}，用时 ${((Date.now() - appStart) / 1000).toFixed(1)}s`,
    );
    if (cfg.verbose) {
      for (const applied of appApplied) {
        if (applied.changed) {
          log(`  [change] ${applied.plan.id} ${money(applied.oldPrice)} → ${money(applied.newPrice)}（${applied.matchedBy}，${applied.item.offerName}）`);
        }
      }
      for (const u of appUnmatched) {
        log(`  [unmatched] ${u.planId}（${u.planName}）原因=${u.reason}${u.candidates?.[0] ? `；候选=${u.candidates[0].name}/${u.candidates[0].price}` : ''}`);
      }
    }
    return {
      group,
      ok: true,
      appName,
      itemsCount: items.length,
      pages: fetched.pages,
      fromCache: fetched.fromCache,
      warning: fetched.warning ?? null,
      matched: matchedHere,
      changed: changedHere,
      unmatched: unmatchedHere,
      durationMs: Date.now() - appStart,
    };
  });

  // 汇总失败/成功
  const succeeded = appResults.filter((r) => r.ok);
  const failed = appResults.filter((r) => !r.ok);
  const failedById = new Map(failed.map((r) => [r.group.appStoreId, r]));
  for (const fail of failed) {
    const group = fail.group;
    stateArrays.failedApps.push({
      appStoreId: group.appStoreId,
      appName: group.appName,
      serviceIds: [...group.serviceIds],
      error: fail.error,
      planIds: group.plans.map((p) => p.plan.id),
    });
  }

  // 覆盖统计
  const targetedPlans = targets.stats.targetedPlans;
  const appStorePlans = targets.stats.appStoreChannelPlans;
  const eligiblePlans = targets.stats.appStoreEligiblePlans;
  const plansMatched = stateArrays.updatedPlans.length;
  const plansChanged = stateArrays.changedPlans.length;
  const plansFailed = failed.reduce((n, r) => n + r.group.plans.length, 0);
  const plansUnmatched = stateArrays.unmatchedPlans.length;
  const plansSkipped = stateArrays.skippedPlans.length;
  const servicesTouched = new Set(targets.groups.flatMap((g) => [...g.serviceIds]));
  const servicesMatched = new Set(stateArrays.updatedPlans.map((p) => p.serviceId));
  const servicesChanged = new Set(stateArrays.changedPlans.map((p) => p.serviceId));
  const servicesUnmatched = new Set(stateArrays.unmatchedPlans.map((p) => p.serviceId));
  const servicesFailed = new Set(stateArrays.failedApps.flatMap((a) => a.serviceIds));
  const matchedOfEligible = plansMatched + plansFailed + plansUnmatched > 0 ? plansMatched / (plansMatched + plansFailed + plansUnmatched) : 0;
  const coverage = {
    servicesTotal: targets.stats.servicesTotal,
    plansTotal: targets.stats.plansTotal,
    appStoreServices: targets.stats.appStoreServices,
    manualOnlyServices: targets.stats.manualOnlyServices,
    appStoreChannelPlans: appStorePlans,
    appStoreEligiblePlans: eligiblePlans,
    skippedNonCnPlans: plansSkipped,
    manualReviewPlans: targets.stats.manualPlans,
    targetedApps: targets.stats.targetedApps,
    targetedPlans,
    appsChecked: succeeded.length,
    appsSucceeded: succeeded.length,
    appsFailed: failed.length,
    servicesMatched: servicesMatched.size,
    servicesUpdated: servicesMatched.size,
    servicesChanged: servicesChanged.size,
    servicesUnmatched: servicesUnmatched.size,
    servicesFailed: servicesFailed.size,
    plansMatched,
    plansUpdated: plansMatched,
    plansChanged,
    plansUnchanged: plansMatched - plansChanged,
    plansFailed,
    plansUnmatched,
    plansSkipped,
    appStorePlanCoverage: plansMatched + plansFailed + plansUnmatched > 0 ? Number((plansMatched / (plansMatched + plansFailed + plansUnmatched)).toFixed(4)) : 0,
    overallPlanCoverage: targets.stats.plansTotal > 0 ? Number((plansMatched / targets.stats.plansTotal).toFixed(4)) : 0,
    manualPlanCoverageNote: '官网/媒体等非 App Store 渠道方案（含部分联合会员）保持人工复核，不计入自动核验覆盖率',
  };

  const stateApps = appResults.map((r) => ({
    appStoreId: r.group.appStoreId,
    appName: r.ok ? r.appName : r.group.appName,
    serviceIds: [...r.group.serviceIds],
    ok: r.ok,
    error: r.ok ? null : r.error,
    items: r.ok ? r.itemsCount : 0,
    pages: r.ok ? r.pages : 0,
    fromCache: r.ok ? r.fromCache : false,
    warning: r.ok ? r.warning : null,
    plans: r.group.plans.length,
    matched: r.ok ? r.matched : 0,
    changed: r.ok ? r.changed : 0,
    unmatched: r.ok ? r.unmatched : 0,
    durationMs: r.ok ? r.durationMs : null,
  }));

  const anySuccess = succeeded.length > 0;
  const finishedAt = nowIso();
  const durationMs = Date.now() - started;
  const baseState = prevState && typeof prevState === 'object' ? prevState : {};
  const lastRefreshAt = anySuccess ? finishedAt : baseState.lastRefreshAt ?? null;
  const nextRefreshAt = anySuccess
    ? new Date(Date.parse(finishedAt) + cfg.intervalMinutes * 60_000).toISOString()
    : baseState.nextRefreshAt ?? null;

  const state = {
    schemaVersion: 1,
    generator: 'scripts/refresh-prices.mjs',
    mode: cfg.offline ? 'offline-cache' : cfg.apiBase === DEFAULT_API_BASE ? 'live-appstore-cn' : 'custom-api',
    source: 'appstore-cn-web-api',
    apiBase: cfg.apiBase,
    startedAt,
    lastAttemptAt: finishedAt,
    lastRefreshAt,
    nextRefreshAt,
    durationMs,
    ok: failed.length === 0,
    partial: failed.length > 0 && anySuccess,
    dryRun: Boolean(cfg.dryRun),
    intervalMinutes: cfg.intervalMinutes,
    seed: seed.seedInfo,
    dataVersion: prevState?.dataVersion ?? null,
    filters: {
      apps: cfg.appFilters,
      limit: cfg.limit,
    },
    coverage,
    apps: stateApps,
    updatedPlans: stateArrays.updatedPlans,
    changedPlans: stateArrays.changedPlans,
    unmatchedPlans: stateArrays.unmatchedPlans,
    failedApps: stateArrays.failedApps,
    skippedPlans: stateArrays.skippedPlans,
    fetchWarnings: stateArrays.fetchWarnings,
    removedMappings: stateArrays.removedMappings,
    history: {
      eventsThisRun: stateArrays.historyEvents.length,
      lastChangeAt: stateArrays.historyEvents.length ? finishedAt : baseState?.history?.lastChangeAt ?? null,
    },
    autoBaseline: nextAutoBaseline,
    lastError: anySuccess ? null : (failed[0]?.error ?? null),
    note: '仅 App Store 渠道（CN）方案自动核验；官网活动价与未匹配方案需人工复核。',
  };

  // 写盘前的目录/文件
  const liveCatalogPath = path.join(cfg.dataDir, 'catalog.json');
  const liveStatePath = path.join(cfg.dataDir, 'live-state.json');
  const historyPath = path.join(cfg.dataDir, 'price-history.json');
  const mappingPath = path.join(cfg.dataDir, 'mapping.json');

  let catalogToWrite = null;
  let historyToWrite = null;

  if (!cfg.dryRun) {
    if (anySuccess) {
      // 更新 meta：updatedAt 表示最近一次成功核验；liveVersion 单调递增，便于客户端判断新鲜度
      const prevLiveVersionRaw = Math.max(
        Number(prevState?.dataVersion?.liveVersion ?? 0) || 0,
        Number(seed.prevLiveVersion ?? 0) || 0,
        Number(baseline?.meta?.liveVersion ?? 0) || 0,
      );
      const liveVersion = prevLiveVersionRaw + 1;
      const prevPriceChangedAt =
        prevState?.dataVersion?.priceChangedAt ?? prevState?.history?.lastChangeAt ?? baseline?.meta?.priceChangedAt ?? null;
      const priceChangedAt = plansChanged ? finishedAt : prevPriceChangedAt;
      const nextMeta = {
        ...working.meta,
        updatedAt: finishedAt,
        liveVersion,
        liveUpdatedAt: finishedAt,
        liveCoverage: {
          appStoreEligiblePlans: eligiblePlans,
          appStoreMatchedPlans: plansMatched,
          appStoreChangedPlans: plansChanged,
          appStoreUnmatchedPlans: plansUnmatched,
          appStoreFailedPlans: plansFailed,
          manuallyReviewedPlans: targets.stats.manualPlans,
          totalPlans: targets.stats.plansTotal,
          coverageRatio: coverage.appStorePlanCoverage,
        },
        ...(priceChangedAt ? { priceChangedAt } : {}),
      };
      working.meta = nextMeta;
      catalogToWrite = working;
      state.dataVersion = { updatedAt: finishedAt, liveVersion, liveUpdatedAt: finishedAt, priceChangedAt: priceChangedAt ?? null };
      state.history.lastChangeAt = stateArrays.historyEvents.length ? finishedAt : baseState?.history?.lastChangeAt ?? prevPriceChangedAt ?? null;

      const prevHistory = await readJsonSafe(historyPath);
      const prevEvents = Array.isArray(prevHistory?.events) ? prevHistory.events : [];
      const events = [...prevEvents, ...stateArrays.historyEvents].slice(-5000);
      historyToWrite = {
        schemaVersion: 1,
        updatedAt: finishedAt,
        note: '仅记录 App Store 渠道自动核验发现的价格变化事件；官网活动价以人工复核为准',
        events,
      };
    }

    if (anySuccess) {
      await writeJsonAtomic(liveCatalogPath, catalogToWrite);
      await writeJsonAtomic(historyPath, historyToWrite, { pretty: true });
      await writeJsonAtomic(mappingPath, { schemaVersion: 1, updatedAt: finishedAt, mappings: newMapping }, { pretty: true });
    }
    // 失败也会写 live-state，记录 lastError 与 failedApps；但不触碰 catalog/history/mapping
    await writeJsonAtomic(liveStatePath, state, { pretty: true });
  }

  // 打印汇总
  const d = stateArrays;
  log(
    `[refresh] 完成：${coverage.plansMatched}/${coverage.appStoreEligiblePlans} 个 App Store 方案通过高置信匹配` +
      `（覆盖可自动核验方案的 ${(coverage.appStorePlanCoverage * 100).toFixed(1)}%，全库方案的 ${(coverage.overallPlanCoverage * 100).toFixed(1)}%）；` +
      `价格变化 ${coverage.plansChanged}，未匹配 ${coverage.plansUnmatched}，失败方案 ${coverage.plansFailed}（失败 App ${coverage.appsFailed}），耗时 ${(durationMs / 1000).toFixed(1)}s`,
  );
  if (cfg.dryRun) {
    log('[refresh] --dry-run：未写入任何文件');
  } else if (anySuccess) {
    log(`[refresh] 已写入：${relPath(liveCatalogPath)}、${relPath(liveStatePath)}、${relPath(historyPath)}、${relPath(mappingPath)}`);
  } else {
    log(`[refresh] 全部目标 App 抓取失败：保留旧价格库，仅更新 ${relPath(liveStatePath)} 记录错误${cfg.offline ? '（离线模式）' : ''}`);
  }

  let code = 0;
  if (!totalTargets) code = 2;
  else if (!anySuccess) code = 1;
  else if (cfg.strict && failed.length) code = 3;

  return {
    code,
    state,
    catalog: catalogToWrite,
    history: historyToWrite,
    mapping: { schemaVersion: 1, mappings: newMapping },
    events: stateArrays.historyEvents,
    dryRun: Boolean(cfg.dryRun),
    written: !cfg.dryRun,
  };
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

async function main(argv = process.argv.slice(2)) {
  let cfg;
  try {
    cfg = resolveConfig(argv);
  } catch (err) {
    console.error(`[refresh] 参数错误：${err.message}`);
    return 1;
  }
  if (cfg.help) {
    console.log(usage());
    return 0;
  }
  try {
    const result = await runRefresh(cfg, { log: (line) => console.log(line) });
    const state = result.state;
    if (cfg.verbose && state.unmatchedPlans.length) {
      console.log('\n[refresh] 未匹配方案（人工复核清单）：');
      for (const u of state.unmatchedPlans) {
        const cand = u.candidates?.[0];
        console.log(
          `  - ${u.serviceId}/${u.planId}「${u.planName}」${money(u.price)} ${u.cycle}${u.autoRenew ? '/自动续费' : ''} → ${u.reason}` +
            (cand ? `（最接近：${cand.name} ${money(cand.price)} ${cand.period || ''} fam=${cand.family || '-'}）` : ''),
        );
      }
    }
    if (cfg.verbose && state.failedApps.length) {
      console.log('\n[refresh] 失败 App：');
      for (const f of state.failedApps) console.log(`  - ${f.appName}（${f.appStoreId}）：${f.error}`);
    }
    return result.code;
  } catch (err) {
    console.error(`[refresh] 刷新失败：${err?.stack || err}`);
    return 1;
  }
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  main().then((code) => {
    process.exitCode = code;
  });
}

export { buildFirstPageUrl, fetchJsonWithRetry, appStoreSourceOfPlan, baselineSnapshot, snapshotMatches };
