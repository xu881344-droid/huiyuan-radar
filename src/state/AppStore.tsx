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

  const refreshCatalog = useCallback(
    async (opts: { silent?: boolean } = {}): Promise<RefreshResult> => {
      const silent = Boolean(opts.silent);
      setRefreshing(true);
      setError(null);
      try {
        const next = await fetchCatalog();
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
        setIsOffline(false);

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
    [showToast],
  );

  useEffect(() => {
    void refreshCatalog({ silent: true });
  }, [refreshCatalog]);

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      const last = lastFetchRef.current;
      if (!last || Date.now() - new Date(last).getTime() > 15 * 60 * 1000) {
        void refreshCatalog({ silent: true });
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [refreshCatalog]);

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
