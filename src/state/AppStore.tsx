import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { fetchCatalog, readCatalogCache, writeCatalogCache } from '../lib/catalog';
import { nowISO } from '../lib/format';
import {
  catalogRevision,
  connectLiveEvents,
  fetchLiveCatalog,
  getLivePollIntervalMs,
  probeLiveServer,
  type LiveMode,
  type LiveServerInfo,
} from '../lib/live';
import { getLocalDateForLog, getPlan, getServiceById } from '../lib/selectors';
import type { Catalog, Plan, PriceLog, WatchEntry } from '../lib/types';

const WATCH_KEY = 'huiyuan.watchlist.v1';
const LOG_KEY = 'huiyuan.pricelog.v1';

export type ToastTone = 'default' | 'success' | 'error';

export interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

export interface RefreshResult {
  ok: boolean;
  priceChanged: number;
  newlyTriggered: number;
  triggeredTotal: number;
}

export interface AlertTarget {
  serviceId: string;
  planId: string;
}

interface AppStoreValue {
  catalog: Catalog | null;
  error: string | null;
  refreshing: boolean;
  isOffline: boolean;
  lastFetchedAt: string | null;
  /** 最近一次实时同步（轮询 / SSE / 手动刷新）成功的时间（ISO） */
  lastLiveSyncAt: string | null;
  /** 'sse'：已接入 live-server 的 /api/events；'poll'：仅轮询 ./data/catalog.json（静态托管或 SSE 失败回退） */
  liveMode: LiveMode;
  /** 探测到的 live-server 信息；静态托管时为 null */
  liveServer: LiveServerInfo | null;
  liveSyncError: string | null;
  refreshCatalog: (opts?: { silent?: boolean }) => Promise<RefreshResult>;
  watchlist: WatchEntry[];
  isWatched: (serviceId: string) => boolean;
  getWatchEntry: (serviceId: string) => WatchEntry | undefined;
  followPlan: (serviceId: string, planId: string) => boolean;
  unfollow: (serviceId: string) => void;
  setTargetPrice: (serviceId: string, planId: string, targetPrice: number | null) => boolean;
  priceLog: PriceLog;
  alertTarget: AlertTarget | null;
  openTargetSheet: (serviceId: string, planId: string) => void;
  closeTargetSheet: () => void;
  toast: ToastState | null;
  showToast: (message: string, tone?: ToastTone, duration?: number) => void;
  installEvent: BeforeInstallPromptEvent | null;
  promptInstall: () => Promise<'accepted' | 'dismissed' | 'unavailable'>;
}

const AppStoreContext = createContext<AppStoreValue | null>(null);

function readWatchlist(): WatchEntry[] {
  try {
    const raw = localStorage.getItem(WATCH_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const result: WatchEntry[] = [];
    for (const item of parsed as Array<Partial<WatchEntry>>) {
      if (!item || typeof item.serviceId !== 'string' || typeof item.planId !== 'string') continue;
      if (seen.has(item.serviceId)) continue;
      seen.add(item.serviceId);
      result.push({
        serviceId: item.serviceId,
        planId: item.planId,
        followedAt: typeof item.followedAt === 'string' ? item.followedAt : nowISO(),
        priceAtFollow: typeof item.priceAtFollow === 'number' && Number.isFinite(item.priceAtFollow) ? item.priceAtFollow : 0,
        targetPrice:
          typeof item.targetPrice === 'number' && Number.isFinite(item.targetPrice) && item.targetPrice > 0
            ? item.targetPrice
            : null,
      });
    }
    return result;
  } catch {
    return [];
  }
}

function readPriceLog(): PriceLog {
  try {
    const raw = localStorage.getItem(LOG_KEY);
    if (!raw) return {};
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const result: PriceLog = {};
    for (const [key, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (!Array.isArray(value)) continue;
      const points = value
        .filter(
          (p): p is { date: string; price: number } =>
            Boolean(p && typeof (p as { date?: unknown }).date === 'string' && Number.isFinite((p as { price?: unknown }).price)),
        )
        .slice(-24);
      if (points.length) result[key] = points;
    }
    return result;
  } catch {
    return {};
  }
}

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const initialCache = useRef(readCatalogCache()).current;
  const [catalog, setCatalog] = useState<Catalog | null>(initialCache?.catalog ?? null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [online, setOnline] = useState<boolean>(() => (typeof navigator === 'undefined' ? true : navigator.onLine));
  const [lastFetchedAt, setLastFetchedAt] = useState<string | null>(initialCache?.cachedAt ?? null);
  const [lastLiveSyncAt, setLastLiveSyncAt] = useState<string | null>(initialCache?.cachedAt ?? null);
  const [liveMode, setLiveMode] = useState<LiveMode>('poll');
  const [liveServer, setLiveServer] = useState<LiveServerInfo | null>(null);
  const [liveSyncError, setLiveSyncError] = useState<string | null>(null);
  const [watchlist, setWatchlist] = useState<WatchEntry[]>(readWatchlist);
  const [priceLog, setPriceLog] = useState<PriceLog>(readPriceLog);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [alertTarget, setAlertTarget] = useState<AlertTarget | null>(null);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);

  const watchlistRef = useRef(watchlist);
  watchlistRef.current = watchlist;
  const catalogRef = useRef(catalog);
  catalogRef.current = catalog;
  const priceLogRef = useRef(priceLog);
  priceLogRef.current = priceLog;
  const lastFetchRef = useRef(lastFetchedAt);
  lastFetchRef.current = lastFetchedAt;
  /** 当前价格库响应的 ETag（用于轮询时 If-None-Match） */
  const catalogEtagRef = useRef<string | null>(null);
  /** 最近一次实时同步尝试时间（用于前台恢复时节流） */
  const lastLiveAttemptRef = useRef(0);
  /** 自动同步进行中标记（防止轮询 / SSE / 前台恢复并发触发） */
  const liveSyncInFlightRef = useRef(false);
  const toastTimer = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(WATCH_KEY, JSON.stringify(watchlist));
    } catch {
      // ignore quota errors
    }
  }, [watchlist]);

  useEffect(() => {
    try {
      localStorage.setItem(LOG_KEY, JSON.stringify(priceLog));
    } catch {
      // ignore quota errors
    }
  }, [priceLog]);

  const showToast = useCallback((message: string, tone: ToastTone = 'default', duration = 2800) => {
    if (toastTimer.current != null) window.clearTimeout(toastTimer.current);
    setToast({ id: Date.now(), message, tone });
    toastTimer.current = window.setTimeout(() => {
      setToast(null);
      toastTimer.current = null;
    }, duration);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current != null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  /**
   * 应用新的价格库快照：只替换 catalog / 本机价格记录，关注清单、目标价、弹层等状态完全保留；
   * 全部在内存中完成，不会覆盖 localStorage 里的关注与目标价。
   */
  const applyCatalogSnapshot = useCallback(
    (next: Catalog, opts: { silent?: boolean } = {}): RefreshResult => {
      const silent = Boolean(opts.silent);
      const prev = catalogRef.current;
      const entries = watchlistRef.current;
      const nextLog: PriceLog = { ...priceLogRef.current };
      let priceChanged = 0;
      let newlyTriggered = 0;
      let triggeredTotal = 0;

      const prevServices = new Map((prev?.services ?? []).map((s) => [s.id, s]));
      const nextServices = new Map(next.services.map((s) => [s.id, s]));

      for (const entry of entries) {
        const nextPlan = getPlan(nextServices.get(entry.serviceId), entry.planId);
        if (!nextPlan) continue;
        const prevPlan = getPlan(prevServices.get(entry.serviceId), entry.planId);
        if (entry.targetPrice != null && nextPlan.price <= entry.targetPrice + 0.001) triggeredTotal += 1;
        if (prevPlan && Math.abs(prevPlan.price - nextPlan.price) > 0.001) {
          priceChanged += 1;
          if (
            entry.targetPrice != null &&
            nextPlan.price <= entry.targetPrice + 0.001 &&
            prevPlan.price > entry.targetPrice + 0.001
          ) {
            newlyTriggered += 1;
          }
        }
        const existingLog = nextLog[entry.planId] ?? [];
        const last = existingLog[existingLog.length - 1];
        if (!last) {
          nextLog[entry.planId] = [{ date: getLocalDateForLog(), price: nextPlan.price }];
        } else if (Math.abs(last.price - nextPlan.price) > 0.001) {
          nextLog[entry.planId] = [...existingLog, { date: getLocalDateForLog(), price: nextPlan.price }].slice(-24);
        }
      }

      setCatalog(next);
      setPriceLog(nextLog);
      writeCatalogCache(next);
      const fetchedAt = nowISO();
      setLastFetchedAt(fetchedAt);
      setLastLiveSyncAt(fetchedAt);
      setIsOffline(false);
      setLiveSyncError(null);

      if (!silent) {
        if (newlyTriggered > 0) {
          showToast(`价格已更新 · ${newlyTriggered} 个关注新达到目标价`, 'success');
        } else if (priceChanged > 0) {
          showToast(`价格已更新 · ${priceChanged} 个关注方案价格有变化`);
        } else {
          showToast('已是最新价格');
        }
      }
      return { ok: true, priceChanged, newlyTriggered, triggeredTotal };
    },
    [showToast],
  );

  const refreshCatalog = useCallback(
    async (opts: { silent?: boolean } = {}): Promise<RefreshResult> => {
      const silent = Boolean(opts.silent);
      setRefreshing(true);
      setError(null);
      try {
        const next = await fetchCatalog();
        return applyCatalogSnapshot(next, { silent });
      } catch (err) {
        const message = err instanceof Error ? err.message : '价格库加载失败';
        if (catalogRef.current) {
          setIsOffline(true);
          if (!silent) showToast('刷新失败，正在显示上次缓存的价格', 'error');
        } else {
          setError(message);
          if (!silent) showToast('价格库加载失败，请稍后重试', 'error');
        }
        return { ok: false, priceChanged: 0, newlyTriggered: 0, triggeredTotal: 0 };
      } finally {
        setRefreshing(false);
      }
    },
    [applyCatalogSnapshot, showToast],
  );

  /**
   * 实时同步：轮询 / SSE / 前台恢复 / 联网恢复时的静默增量拉取。
   * - 带 ETag 条件请求：304 时只刷新 lastLiveSyncAt，不重新解析/渲染；
   * - 200 时对比 updatedAt + liveVersion（以及 ETag），只有版本变化才应用、写缓存并合并关注记录；
   * - 失败时保留现有价格库，仅标记离线/错误，不打断用户操作。
   */
  const syncLiveCatalog = useCallback(
    async (source: 'poll' | 'sse' | 'visible' | 'online' | 'probe'): Promise<{ ok: boolean; updated: boolean }> => {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return { ok: false, updated: false };
      }
      if (liveSyncInFlightRef.current) return { ok: true, updated: false };
      liveSyncInFlightRef.current = true;
      lastLiveAttemptRef.current = Date.now();
      try {
        const previousEtag = catalogEtagRef.current;
        let res;
        try {
          res = await fetchLiveCatalog({ etag: previousEtag });
        } catch (err) {
          // 某些浏览器/代理会把 304 当作网络错误：退化为不带 If-None-Match 的 no-store 请求
          if (previousEtag) res = await fetchLiveCatalog({ etag: null });
          else throw err;
        }
        if (res.etag) catalogEtagRef.current = res.etag;
        if (res.notModified) {
          setLastLiveSyncAt(nowISO());
          setIsOffline(false);
          setLiveSyncError(null);
          return { ok: true, updated: false };
        }
        const next = res.catalog;
        if (!next) return { ok: true, updated: false };
        const previousRevision = catalogRevision(catalogRef.current);
        const nextRevision = catalogRevision(next);
        const etagChanged = Boolean(previousEtag && res.etag && previousEtag !== res.etag);
        const changed = !catalogRef.current || previousRevision !== nextRevision || etagChanged;
        if (!changed) {
          setLastLiveSyncAt(nowISO());
          setIsOffline(false);
          setLiveSyncError(null);
          return { ok: true, updated: false };
        }
        applyCatalogSnapshot(next, { silent: true });
        return { ok: true, updated: true };
      } catch (err) {
        if (catalogRef.current) setIsOffline(true);
        setLiveSyncError(err instanceof Error ? err.message : '实时同步失败');
        return { ok: false, updated: false };
      } finally {
        liveSyncInFlightRef.current = false;
      }
    },
    [applyCatalogSnapshot],
  );

  useEffect(() => {
    void refreshCatalog({ silent: true });
  }, [refreshCatalog]);

  // 实时链路：探测 live-server → 接入 /api/events（SSE）；静态托管或 SSE 断开时保持轮询
  useEffect(() => {
    if (!online) {
      setLiveMode('poll');
      setLiveServer(null);
      return;
    }
    let cancelled = false;
    let closeEvents: (() => void) | null = null;
    const start = async () => {
      const info = await probeLiveServer();
      if (cancelled) return;
      if (!info) {
        setLiveMode('poll');
        setLiveServer(null);
        return;
      }
      setLiveServer(info);
      setLiveMode('sse');
      if (info.catalog?.etag) catalogEtagRef.current = info.catalog.etag;
      const current = catalogRef.current;
      const remoteUpdatedAt = info.catalog?.updatedAt ?? null;
      const remoteVersion = info.catalog?.liveVersion ?? null;
      const localUpdatedAt = current?.meta.updatedAt ?? null;
      const localVersion = current?.meta.liveVersion ?? null;
      if (
        remoteUpdatedAt &&
        (remoteUpdatedAt !== localUpdatedAt || (remoteVersion != null && remoteVersion !== localVersion))
      ) {
        void syncLiveCatalog('probe');
      }
      closeEvents = connectLiveEvents({
        onOpen: () => {
          if (cancelled) return;
          setLiveMode('sse');
          setLiveSyncError(null);
        },
        onHello: (payload) => {
          if (cancelled) return;
          const refresh = payload.refresh;
          setLiveServer((prev) =>
            prev
              ? {
                  ...prev,
                  autoRefresh: refresh?.autoRefresh ?? prev.autoRefresh,
                  intervalMinutes: refresh?.intervalMinutes ?? prev.intervalMinutes,
                  lastRefreshAt: refresh?.lastRefreshAt ?? prev.lastRefreshAt,
                }
              : prev,
          );
          setLiveMode('sse');
        },
        onCatalogUpdated: (payload) => {
          if (cancelled) return;
          const current = catalogRef.current;
          const eventEtag = payload.catalog?.etag ?? null;
          const currentEtag = catalogEtagRef.current;
          const sameEtag = Boolean(eventEtag && currentEtag && eventEtag === currentEtag);
          const eventUpdatedAt = payload.catalog?.updatedAt ?? null;
          const eventVersion = payload.catalog?.liveVersion ?? null;
          const sameRevision =
            eventUpdatedAt != null &&
            eventUpdatedAt === (current?.meta.updatedAt ?? null) &&
            (eventVersion == null || eventVersion === (current?.meta.liveVersion ?? null));
          if (sameEtag || sameRevision) {
            setLastLiveSyncAt(nowISO());
            setLiveMode('sse');
            setLiveSyncError(null);
            return;
          }
          void syncLiveCatalog('sse');
        },
        onRefreshFailed: () => {
          if (!cancelled) setLiveMode('sse');
        },
        onShutdown: () => {
          if (!cancelled) setLiveMode('poll');
        },
        onError: () => {
          // EventSource 会自行重连；期间退回轮询，恢复后 onOpen 再切回 sse
          if (!cancelled) setLiveMode('poll');
        },
      });
    };
    void start();
    return () => {
      cancelled = true;
      if (closeEvents) closeEvents();
    };
  }, [syncLiveCatalog, online]);

  // 轮询 ./data/catalog.json：默认 90 秒（60–120 秒区间）；页面不可见时跳过
  useEffect(() => {
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      void syncLiveCatalog('poll');
    }, getLivePollIntervalMs());
    return () => window.clearInterval(timer);
  }, [syncLiveCatalog]);

  // 验收/调试用：把实时模式写到 <html data-live-*>（不改页面组件与样式）
  useEffect(() => {
    try {
      document.documentElement.dataset.liveMode = liveMode;
      if (lastLiveSyncAt) document.documentElement.dataset.liveSyncAt = lastLiveSyncAt;
      if (liveServer?.intervalMinutes != null) {
        document.documentElement.dataset.liveInterval = String(liveServer.intervalMinutes);
      }
    } catch {
      // ignore
    }
  }, [liveMode, lastLiveSyncAt, liveServer]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
      // 回到前台：优先走实时同步（节流 10 秒）；长期未同步时仍走完整刷新兜底
      if (Date.now() - lastLiveAttemptRef.current > 10_000) {
        void syncLiveCatalog('visible');
        return;
      }
      const last = lastFetchRef.current;
      if (!last || Date.now() - new Date(last).getTime() > 15 * 60 * 1000) {
        void refreshCatalog({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [refreshCatalog, syncLiveCatalog]);

  useEffect(() => {
    const onOnline = () => {
      setOnline(true);
      void refreshCatalog({ silent: true });
    };
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [refreshCatalog]);

  useEffect(() => {
    const onPrompt = (event: BeforeInstallPromptEvent) => {
      event.preventDefault();
      setInstallEvent(event);
    };
    const onInstalled = () => setInstallEvent(null);
    window.addEventListener('beforeinstallprompt', onPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  }, []);

  const ensureLog = useCallback((plan: Plan) => {
    setPriceLog((prev) => {
      if (prev[plan.id]?.length) return prev;
      return { ...prev, [plan.id]: [{ date: getLocalDateForLog(), price: plan.price }] };
    });
  }, []);

  const followPlan = useCallback(
    (serviceId: string, planId: string): boolean => {
      const service = getServiceById(catalogRef.current, serviceId);
      const plan = getPlan(service, planId);
      if (!service || !plan) return false;
      setWatchlist((prev) => {
        const existing = prev.find((entry) => entry.serviceId === serviceId);
        if (!existing) {
          return [
            {
              serviceId,
              planId,
              followedAt: nowISO(),
              priceAtFollow: plan.price,
              targetPrice: null,
            },
            ...prev,
          ];
        }
        if (existing.planId === planId) return prev;
        return prev.map((entry) =>
          entry.serviceId === serviceId
            ? {
                serviceId,
                planId,
                followedAt: nowISO(),
                priceAtFollow: plan.price,
                targetPrice: null,
              }
            : entry,
        );
      });
      ensureLog(plan);
      return true;
    },
    [ensureLog],
  );

  const unfollow = useCallback((serviceId: string) => {
    setWatchlist((prev) => prev.filter((entry) => entry.serviceId !== serviceId));
  }, []);

  const setTargetPrice = useCallback(
    (serviceId: string, planId: string, targetPrice: number | null): boolean => {
      const service = getServiceById(catalogRef.current, serviceId);
      const plan = getPlan(service, planId);
      if (!service || !plan) return false;
      const normalized = targetPrice != null && Number.isFinite(targetPrice) && targetPrice > 0 ? targetPrice : null;
      setWatchlist((prev) => {
        const existing = prev.find((entry) => entry.serviceId === serviceId);
        if (!existing) {
          return [
            {
              serviceId,
              planId,
              followedAt: nowISO(),
              priceAtFollow: plan.price,
              targetPrice: normalized,
            },
            ...prev,
          ];
        }
        if (existing.planId !== planId) {
          return prev.map((entry) =>
            entry.serviceId === serviceId
              ? {
                  serviceId,
                  planId,
                  followedAt: nowISO(),
                  priceAtFollow: plan.price,
                  targetPrice: normalized,
                }
              : entry,
          );
        }
        return prev.map((entry) =>
          entry.serviceId === serviceId ? { ...entry, targetPrice: normalized } : entry,
        );
      });
      ensureLog(plan);
      return true;
    },
    [ensureLog],
  );

  const openTargetSheet = useCallback((serviceId: string, planId: string) => {
    setAlertTarget({ serviceId, planId });
  }, []);

  const closeTargetSheet = useCallback(() => setAlertTarget(null), []);

  const promptInstall = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    const event = installEvent;
    if (!event) return 'unavailable';
    try {
      await event.prompt();
      const choice = await event.userChoice;
      setInstallEvent(null);
      return choice.outcome;
    } catch {
      return 'unavailable';
    }
  }, [installEvent]);

  const value = useMemo<AppStoreValue>(
    () => ({
      catalog,
      error,
      refreshing,
      isOffline: isOffline || !online,
      lastFetchedAt,
      lastLiveSyncAt,
      liveMode,
      liveServer,
      liveSyncError,
      refreshCatalog,
      watchlist,
      isWatched: (serviceId: string) => watchlist.some((entry) => entry.serviceId === serviceId),
      getWatchEntry: (serviceId: string) => watchlist.find((entry) => entry.serviceId === serviceId),
      followPlan,
      unfollow,
      setTargetPrice,
      priceLog,
      alertTarget,
      openTargetSheet,
      closeTargetSheet,
      toast,
      showToast,
      installEvent,
      promptInstall,
    }),
    [
      catalog,
      error,
      refreshing,
      isOffline,
      online,
      lastFetchedAt,
      lastLiveSyncAt,
      liveMode,
      liveServer,
      liveSyncError,
      refreshCatalog,
      watchlist,
      followPlan,
      unfollow,
      setTargetPrice,
      priceLog,
      alertTarget,
      openTargetSheet,
      closeTargetSheet,
      toast,
      showToast,
      installEvent,
      promptInstall,
    ],
  );

  return <AppStoreContext.Provider value={value}>{children}</AppStoreContext.Provider>;
}

export function useAppStore(): AppStoreValue {
  const value = useContext(AppStoreContext);
  if (!value) throw new Error('useAppStore 必须在 AppStoreProvider 内使用');
  return value;
}
