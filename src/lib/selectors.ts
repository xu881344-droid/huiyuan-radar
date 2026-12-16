import {
  COMPARE_FILTERS,
  KIND_META,
  KIND_ORDER,
  SEARCH_ALIASES,
  getCategoryMeta,
  getCompareFilter,
  type CategoryMeta,
  type CompareFilter,
} from '../data/editorial';
import { cycleMonths, money, planMonthly, todayISO } from './format';
import type {
  Catalog,
  CategoryId,
  CompareRow,
  DealItem,
  HistoryPoint,
  Plan,
  PlanKind,
  PriceLog,
  SearchMatch,
  Service,
  WatchEntry,
  WatchItem,
} from './types';

const RESTRICTED_KINDS: PlanKind[] = ['student', 'family', 'bundle', 'promo', 'other'];
const STANDARD_KINDS: PlanKind[] = ['personal', 'tv'];

export function normalizeKind(kind?: string | null): PlanKind {
  return kind && kind in KIND_META ? (kind as PlanKind) : 'personal';
}

export function planKind(plan: Plan): PlanKind {
  return normalizeKind(plan.kind);
}

export function isDiscountedPlan(plan: Plan): boolean {
  return typeof plan.listPrice === 'number' && Number.isFinite(plan.listPrice) && plan.listPrice > plan.price + 0.001;
}

export function discountPercent(plan: Plan): number {
  if (!isDiscountedPlan(plan) || !plan.listPrice) return 0;
  return Math.round(((plan.listPrice - plan.price) / plan.listPrice) * 100);
}

export function hasPromoBadge(plan: Plan): boolean {
  if (!plan.badge) return false;
  return /(限时|优惠|特惠|活动|首月|新人|折扣|立省|直降|补贴)/.test(plan.badge);
}

export function plansOf(service: Service | null | undefined): Plan[] {
  return Array.isArray(service?.plans) ? service!.plans.filter((p) => p && Number.isFinite(p.price)) : [];
}

export function getPlan(service: Service | null | undefined, planId?: string | null): Plan | null {
  if (!service || !planId) return null;
  return plansOf(service).find((p) => p.id === planId) ?? null;
}

export function pickCheapest(plans: Plan[]): Plan | null {
  let best: Plan | null = null;
  let bestMonthly = Infinity;
  for (const p of plans) {
    const m = planMonthly(p);
    if (m < bestMonthly - 0.0001) {
      best = p;
      bestMonthly = m;
    }
  }
  return best;
}

export function getRecommendedPlan(service: Service | null | undefined): Plan | null {
  const plans = plansOf(service);
  if (!plans.length) return null;
  const recommended = plans.filter((p) => p.recommended);
  if (recommended.length) return pickCheapest(recommended);
  const personal = plans.filter((p) => planKind(p) === 'personal');
  return pickCheapest(personal) ?? pickCheapest(plans.filter((p) => !RESTRICTED_KINDS.includes(planKind(p)))) ?? pickCheapest(plans);
}

export interface StartingInfo {
  plan: Plan;
  monthly: number;
}

/** 卡片上的“低至 ¥x/月”：默认只看个人/TV 标准方案，避免学生价误导 */
export function getStartingInfo(service: Service | null | undefined): StartingInfo | null {
  const plans = plansOf(service);
  if (!plans.length) return null;
  const standard = plans.filter((p) => !RESTRICTED_KINDS.includes(planKind(p)));
  const plan = pickCheapest(standard.length ? standard : plans);
  if (!plan) return null;
  return { plan, monthly: planMonthly(plan) };
}

export function getAnnualSaving(service: Service | null | undefined): {
  annualPlan: Plan;
  monthlyPlan: Plan;
  annualCost: number;
  monthlyAnnualCost: number;
  saving: number;
  percent: number;
} | null {
  const plans = plansOf(service).filter((p) => STANDARD_KINDS.includes(planKind(p)));
  const years = plans
    .filter((p) => p.cycle === 'year')
    .sort((a, b) => planMonthly(a) - planMonthly(b));
  if (!years.length) return null;
  for (const annualPlan of years) {
    const months = plans.filter((p) => p.cycle === 'month');
    const sameTier = months.filter((p) => (p.tier || '') === (annualPlan.tier || ''));
    const sameKind = months.filter((p) => planKind(p) === planKind(annualPlan));
    const monthlyPlan = pickCheapest(sameTier.length ? sameTier : sameKind.length ? sameKind : months);
    if (!monthlyPlan) continue;
    const monthlyAnnualCost = monthlyPlan.price * 12;
    if (annualPlan.price < monthlyAnnualCost - 0.01) {
      const saving = monthlyAnnualCost - annualPlan.price;
      return {
        annualPlan,
        monthlyPlan,
        annualCost: annualPlan.price,
        monthlyAnnualCost,
        saving,
        percent: (saving / monthlyAnnualCost) * 100,
      };
    }
  }
  return null;
}

/**
 * 今日优惠：只采用有明确划线价/原价（listPrice > price）的方案，避免把“首月优惠”的续费价误当折扣价。
 * 每个应用优先选标准订阅的优惠，其次才选学生/家庭/联合等；排序先看应用热度，再保证通用优惠排前。
 */
export function getDeals(services: Service[]): DealItem[] {
  const items: Array<DealItem & { restricted: boolean }> = [];
  for (const service of services) {
    const plans = plansOf(service);
    if (!plans.length) continue;
    const discounted = plans.filter(isDiscountedPlan);
    if (!discounted.length) continue;
    const general = discounted.filter((p) => STANDARD_KINDS.includes(planKind(p)));
    const pool = general.length ? general : discounted;
    const plan = [...pool].sort(
      (a, b) => discountPercent(b) - discountPercent(a) || (b.listPrice! - b.price) - (a.listPrice! - a.price),
    )[0];
    if (!plan || !plan.listPrice) continue;
    items.push({
      service,
      plan,
      source: 'discount',
      originalPrice: plan.listPrice,
      saving: plan.listPrice - plan.price,
      percent: discountPercent(plan),
      label: plan.badge || '官方优惠',
      restricted: !STANDARD_KINDS.includes(planKind(plan)),
    });
  }
  return items
    .sort((a, b) => {
      if (a.restricted !== b.restricted) return a.restricted ? 1 : -1;
      return (a.service.rank ?? 999) - (b.service.rank ?? 999) || (b.percent ?? 0) - (a.percent ?? 0);
    })
    .map(({ restricted: _restricted, ...item }) => item);
}

export function getKindPlanCounts(plans: Plan[]): Record<PlanKind, number> {
  const counts = Object.fromEntries(KIND_ORDER.map((k) => [k, 0])) as Record<PlanKind, number>;
  for (const p of plans) counts[planKind(p)] += 1;
  return counts;
}

export function getServiceKinds(plans: Plan[]): PlanKind[] {
  const set = new Set(plans.map(planKind));
  return KIND_ORDER.filter((k) => set.has(k));
}

export function getCompareFilterOptions(services: Service[], category: CategoryId | 'all'): Array<CompareFilter & { count: number }> {
  const scoped = services.filter((s) => category === 'all' || s.category === category);
  return COMPARE_FILTERS.map((filter) => ({
    ...filter,
    count: scoped.filter((s) => plansOf(s).some((p) => filter.kinds.includes(planKind(p)))).length,
  })).filter((f) => f.id === 'standard' || f.count > 0);
}

export function getCompareRows(
  services: Service[],
  category: CategoryId | 'all',
  filterId: string,
): { rows: CompareRow[]; filter: CompareFilter; matchedPlanCount: number } {
  const filter = getCompareFilter(filterId);
  const rows: CompareRow[] = [];
  let matchedPlanCount = 0;
  for (const service of services) {
    if (category !== 'all' && service.category !== category) continue;
    const matching = plansOf(service).filter((p) => filter.kinds.includes(planKind(p)));
    if (!matching.length) continue;
    matchedPlanCount += matching.length;
    const plan = pickCheapest(matching);
    if (!plan) continue;
    rows.push({
      service,
      plan,
      kind: planKind(plan),
      monthly: planMonthly(plan),
      annualized: planMonthly(plan) * 12,
      discount: isDiscountedPlan(plan),
    });
  }
  rows.sort((a, b) => a.monthly - b.monthly || (a.service.rank ?? 999) - (b.service.rank ?? 999));
  return { rows, filter, matchedPlanCount };
}

export function getCategoryCounts(services: Service[]): Record<string, number> {
  const counts: Record<string, number> = { all: services.length };
  for (const s of services) counts[s.category] = (counts[s.category] ?? 0) + 1;
  return counts;
}

export interface CatalogStats {
  apps: number;
  plans: number;
  freeApps: number;
  paidApps: number;
  deals: number;
  kinds: Record<PlanKind, { plans: number; apps: number }>;
  categories: Record<CategoryId, { apps: number; plans: number }>;
}

export function getCatalogStats(catalog: Catalog | null): CatalogStats {
  const services = catalog?.services ?? [];
  const kinds = Object.fromEntries(KIND_ORDER.map((k) => [k, { plans: 0, apps: 0 }])) as Record<
    PlanKind,
    { plans: number; apps: number }
  >;
  const categories = Object.fromEntries(
    ['ai', 'video', 'music', 'reading', 'tools', 'growth', 'life'].map((c) => [c, { apps: 0, plans: 0 }]),
  ) as Record<CategoryId, { apps: number; plans: number }>;
  let plans = 0;
  let freeApps = 0;
  let deals = 0;
  for (const s of services) {
    const ps = plansOf(s);
    plans += ps.length;
    if (!ps.length) freeApps += 1;
    if (s.category in categories) {
      categories[s.category].apps += 1;
      categories[s.category].plans += ps.length;
    }
    const kindSeen = new Set<PlanKind>();
    for (const p of ps) {
      const k = planKind(p);
      kinds[k].plans += 1;
      kindSeen.add(k);
      if (isDiscountedPlan(p) || hasPromoBadge(p)) deals += 1;
    }
    for (const k of kindSeen) kinds[k].apps += 1;
  }
  return {
    apps: services.length,
    plans,
    freeApps,
    paidApps: services.length - freeApps,
    deals,
    kinds,
    categories,
  };
}

export function buildWatchItems(catalog: Catalog | null, watchlist: WatchEntry[]): WatchItem[] {
  if (!catalog) return [];
  const serviceMap = new Map(catalog.services.map((s) => [s.id, s]));
  const items: WatchItem[] = [];
  for (const entry of watchlist) {
    const service = serviceMap.get(entry.serviceId);
    if (!service) continue;
    const plan = getPlan(service, entry.planId);
    if (!plan) continue;
    const monthly = planMonthly(plan);
    items.push({
      entry,
      service,
      plan,
      monthly,
      annualized: monthly * 12,
      delta: plan.price - entry.priceAtFollow,
      targetReached: entry.targetPrice != null && plan.price <= entry.targetPrice + 0.001,
      kind: planKind(plan),
    });
  }
  return items.sort((a, b) => {
    if (a.targetReached !== b.targetReached) return a.targetReached ? -1 : 1;
    return new Date(b.entry.followedAt).getTime() - new Date(a.entry.followedAt).getTime();
  });
}

export function getHistoryPoints(plan: Plan | null | undefined, priceLog?: PriceLog): HistoryPoint[] {
  if (!plan) return [];
  const points = new Map<string, HistoryPoint>();
  for (const p of plan.history ?? []) {
    if (!p || !Number.isFinite(p.price) || !p.date) continue;
    const date = String(p.date).slice(0, 10);
    points.set(`${date}|${p.price}`, { date, price: p.price, note: p.note ?? null, source: 'official' });
  }
  for (const p of priceLog?.[plan.id] ?? []) {
    if (!p || !Number.isFinite(p.price) || !p.date) continue;
    const date = String(p.date).slice(0, 10);
    const key = `${date}|${p.price}`;
    if (!points.has(key)) points.set(key, { date, price: p.price, note: '关注后记录', source: 'local' });
  }
  return Array.from(points.values()).sort((a, b) => a.date.localeCompare(b.date) || a.price - b.price);
}

export function getHistorySummary(points: HistoryPoint[]): { min: number; max: number; latest: number | null } | null {
  if (!points.length) return null;
  let min = Infinity;
  let max = -Infinity;
  for (const p of points) {
    min = Math.min(min, p.price);
    max = Math.max(max, p.price);
  }
  return { min, max, latest: points[points.length - 1]?.price ?? null };
}

function buildSearchHaystack(service: Service, category: CategoryMeta): string {
  const aliases = SEARCH_ALIASES[service.id] ?? [];
  const parts: string[] = [
    service.name,
    service.englishName ?? '',
    service.developer,
    service.tagline ?? '',
    service.description ?? '',
    service.subcategory ?? '',
    category.label,
    category.fullLabel,
    ...category.searchTerms,
    ...(service.tags ?? []),
    ...(service.highlights ?? []),
    ...aliases,
  ];
  for (const p of plansOf(service)) {
    const kind = KIND_META[planKind(p)];
    parts.push(p.name, p.tier ?? '', p.devices ?? '', p.note ?? '', p.badge ?? '', p.audience ?? '', p.requires ?? '');
    parts.push(kind.label, kind.fullLabel, ...kind.searchTerms);
  }
  return parts.join(' ').toLowerCase();
}

export function searchServices(services: Service[], rawQuery: string): SearchMatch[] {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return [];
  const tokens = query.split(/\s+/).filter(Boolean);
  const results: SearchMatch[] = [];
  for (const service of services) {
    if (!service) continue;
    const category = getCategoryMeta(service.category);
    const haystack = buildSearchHaystack(service, category);
    if (!tokens.every((t) => haystack.includes(t))) continue;
    const aliases = (SEARCH_ALIASES[service.id] ?? []).map((a) => a.toLowerCase());
    const name = service.name.toLowerCase();
    const english = (service.englishName ?? '').toLowerCase();
    let score = 0;
    if (name === query || english === query) score += 120;
    else if (name.startsWith(query) || english.startsWith(query)) score += 80;
    else if (name.includes(query) || english.includes(query)) score += 55;
    if (aliases.some((a) => a === query)) score += 70;
    else if (aliases.some((a) => a.includes(query))) score += 40;
    if ((service.tagline ?? '').toLowerCase().includes(query)) score += 15;
    if ((service.tags ?? []).some((t) => t.toLowerCase().includes(query))) score += 20;
    const matchedPlans = plansOf(service).filter((p) => {
      const kind = KIND_META[planKind(p)];
      const planHay = [
        p.name,
        p.tier ?? '',
        p.devices ?? '',
        p.note ?? '',
        p.badge ?? '',
        p.audience ?? '',
        p.requires ?? '',
        kind.label,
        kind.fullLabel,
        ...kind.searchTerms,
      ]
        .join(' ')
        .toLowerCase();
      return tokens.every((t) => planHay.includes(t) || name.includes(t) || aliases.some((a) => a.includes(t)));
    });
    if (matchedPlans.length) score += 10;
    results.push({ service, matchedPlans, score });
  }
  results.sort((a, b) => b.score - a.score || (a.service.rank ?? 999) - (b.service.rank ?? 999));
  return results;
}

export function getLocalDateForLog(iso?: string): string {
  if (!iso) return todayISO();
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return todayISO();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function getPlanSavingsLabel(plan: Plan): string | null {
  if (!isDiscountedPlan(plan) || !plan.listPrice) return null;
  const saving = plan.listPrice - plan.price;
  return `省 ${money(saving)}`;
}

export function getServiceById(catalog: Catalog | null, id?: string | null): Service | null {
  if (!catalog || !id) return null;
  return catalog.services.find((s) => s.id === id) ?? null;
}

export function getRelatedServices(catalog: Catalog | null, service: Service, limit = 4): Service[] {
  if (!catalog) return [];
  return catalog.services
    .filter((s) => s.id !== service.id && s.category === service.category && plansOf(s).length > 0)
    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999))
    .slice(0, limit);
}
