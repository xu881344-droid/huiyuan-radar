export type CategoryId =
  | 'ai'
  | 'video'
  | 'sports'
  | 'music'
  | 'reading'
  | 'tools'
  | 'design'
  | 'growth'
  | 'health'
  | 'life'
  | 'shopping'
  | 'travel'
  | 'social'
  | 'gaming'
  | 'parenting'
  | 'finance';

export type PlanKind = 'personal' | 'student' | 'family' | 'tv' | 'bundle' | 'promo' | 'other';

export type Cycle = 'month' | 'quarter' | 'year';

export type Confidence = 'high' | 'medium' | 'low' | string;

export interface PlanHistoryPoint {
  date: string;
  price: number;
  note?: string | null;
  sourceUrl?: string | null;
}

export interface Plan {
  id: string;
  name: string;
  tier?: string | null;
  cycle: Cycle;
  price: number;
  listPrice?: number | null;
  autoRenew?: boolean;
  devices?: string | null;
  kind?: PlanKind;
  audience?: string | null;
  requires?: string | null;
  familyMembers?: number | null;
  note?: string | null;
  badge?: string | null;
  recommended?: boolean;
  sourceUrl?: string | null;
  lastChecked?: string | null;
  /** 最近一次 App Store 渠道自动核验时间（ISO）；仅 App Store 渠道方案会写入 */
  autoCheckedAt?: string | null;
  confidence?: Confidence | null;
  history?: PlanHistoryPoint[] | null;
}

export interface ServiceChange {
  date: string;
  type?: 'promo' | 'drop' | 'rise' | 'other' | string;
  summary: string;
  fromPrice?: number | null;
  toPrice?: number | null;
  planName?: string | null;
  sourceUrl?: string | null;
  confidence?: Confidence | null;
}

export interface ServiceSource {
  url: string;
  title?: string | null;
  type?: 'official' | 'appstore' | 'news' | 'other' | string;
  accessedAt?: string | null;
}

export interface Service {
  id: string;
  name: string;
  englishName?: string | null;
  developer: string;
  category: CategoryId;
  subcategory?: string | null;
  tagline?: string | null;
  description?: string | null;
  officialUrl?: string | null;
  officialPriceUrl?: string | null;
  appStoreUrl?: string | null;
  tags?: string[];
  highlights?: string[];
  isFree?: boolean;
  freeNote?: string | null;
  priceNote?: string | null;
  plans: Plan[];
  sources?: ServiceSource[];
  changes?: ServiceChange[];
  lastChecked?: string | null;
  confidence?: Confidence | null;
  // 由构建脚本补全
  icon?: string | null;
  iconSource?: string | null;
  appStoreName?: string | null;
  appStoreArtist?: string | null;
  rank?: number;
}

export interface CatalogMeta {
  updatedAt: string;
  version?: string;
  /** 实时更新链路写入：每次成功刷新递增，客户端据此判断价格库版本 */
  liveVersion?: number;
  /** 最近一次 live 刷新成功核验时间（ISO） */
  liveUpdatedAt?: string;
  /** 最近一次发现价格变化的时间（ISO） */
  priceChangedAt?: string;
  /** 自动核验覆盖摘要（仅 App Store 渠道方案；官网活动价仍为人工复核） */
  liveCoverage?: {
    appStoreEligiblePlans?: number;
    appStoreMatchedPlans?: number;
    appStoreChangedPlans?: number;
    appStoreUnmatchedPlans?: number;
    appStoreFailedPlans?: number;
    manuallyReviewedPlans?: number;
    totalPlans?: number;
    coverageRatio?: number;
  };
  researchedAt?: string;
  notes?: string;
  sources?: string[];
  totalServices?: number;
  totalPlans?: number;
}

export interface Catalog {
  meta: CatalogMeta;
  services: Service[];
}

export interface WatchEntry {
  serviceId: string;
  planId: string;
  followedAt: string;
  priceAtFollow: number;
  targetPrice: number | null;
}

export interface AppMetaItem {
  id: string;
  appName?: string;
  artistName?: string;
  appStoreId?: number;
  appStoreUrl?: string;
  icon?: string | null;
  iconSource?: string | null;
}

export interface AppMetaFile {
  fetchedAt?: string;
  apps: AppMetaItem[];
}

export interface PriceLogPoint {
  date: string;
  price: number;
}

export type PriceLog = Record<string, PriceLogPoint[]>;

export interface DealItem {
  service: Service;
  plan: Plan;
  source: 'discount' | 'badge';
  originalPrice: number | null;
  saving: number | null;
  percent: number | null;
  label: string;
}

export interface CompareRow {
  service: Service;
  plan: Plan;
  kind: PlanKind;
  monthly: number;
  annualized: number;
  discount: boolean;
}

export interface WatchItem {
  entry: WatchEntry;
  service: Service;
  plan: Plan;
  monthly: number;
  annualized: number;
  delta: number;
  targetReached: boolean;
  kind: PlanKind;
}

export interface HistoryPoint {
  date: string;
  price: number;
  note?: string | null;
  source?: 'official' | 'local';
}

export interface SearchMatch {
  service: Service;
  matchedPlans: Plan[];
  score: number;
}
