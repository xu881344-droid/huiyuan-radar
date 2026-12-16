import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowDown, ArrowRight, BellRing, Search, Sparkles } from 'lucide-react';
import { AppIcon } from '../components/AppIcon';
import { RadarOrnament } from '../components/Brand';
import { FilterChips } from '../components/Chips';
import { DealCard } from '../components/DealCard';
import { PageTopBar } from '../components/PageTopBar';
import { ServiceRow } from '../components/ServiceRow';
import { CATEGORIES, getCategoryMeta } from '../data/editorial';
import { formatMonthDayTime } from '../lib/format';
import {
  buildWatchItems,
  getAnnualSaving,
  getCatalogStats,
  getCategoryCounts,
  getDeals,
} from '../lib/selectors';
import type { CategoryId, DealItem } from '../lib/types';
import { useAppStore } from '../state/AppStore';

export function HomePage() {
  const { catalog, watchlist, refreshing, liveMode, liveServer } = useAppStore();
  const [category, setCategory] = useState<CategoryId | 'all'>('all');

  const services = useMemo(
    () => [...(catalog?.services ?? [])].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)),
    [catalog],
  );
  const stats = useMemo(() => getCatalogStats(catalog), [catalog]);
  const counts = useMemo(() => getCategoryCounts(services), [services]);
  const allDeals = useMemo(() => getDeals(services), [services]);
  const watchItems = useMemo(() => buildWatchItems(catalog, watchlist), [catalog, watchlist]);
  const triggered = watchItems.filter((item) => item.targetReached).length;

  const scopedDeals = useMemo(
    () => (category === 'all' ? allDeals : allDeals.filter((deal) => deal.service.category === category)),
    [allDeals, category],
  );

  const valueDeals = useMemo<DealItem[]>(() => {
    const rows: DealItem[] = [];
    for (const service of services) {
      const saving = getAnnualSaving(service);
      if (!saving) continue;
      rows.push({
        service,
        plan: saving.annualPlan,
        source: 'badge',
        originalPrice: saving.monthlyAnnualCost,
        saving: saving.saving,
        percent: Math.round(saving.percent),
        label: '年付更省',
      });
    }
    return category === 'all' ? rows : rows.filter((item) => item.service.category === category);
  }, [services, category]);

  const dealMode: 'promo' | 'value' = scopedDeals.length > 0 ? 'promo' : 'value';
  const deals = dealMode === 'promo' ? scopedDeals : valueDeals;

  const visibleServices = useMemo(
    () => (category === 'all' ? services : services.filter((service) => service.category === category)),
    [services, category],
  );

  const heroIcons = useMemo(() => {
    // 首页主视觉优先用最有辨识度的国产会员，保证 AI / 视频 / 音乐的组合观感
    const curated = ['bilibili', 'iqiyi', 'doubao'];
    const picked: typeof services = [];
    for (const id of curated) {
      const service = services.find((item) => item.id === id);
      if (service) picked.push(service);
    }
    if (picked.length >= 3) return picked.slice(0, 3);
    for (const service of services) {
      if (picked.length >= 3) break;
      if (!picked.some((item) => item.id === service.id)) picked.push(service);
    }
    return picked;
  }, [services]);

  const categoryOptions = useMemo(
    () =>
      CATEGORIES.map((item) => ({
        id: item.id,
        label: item.label,
        count: counts[item.id] ?? 0,
        icon: item.icon,
      })),
    [counts],
  );

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activeCategory = getCategoryMeta(category);

  return (
    <div className="page tab-page home-page">
      <PageTopBar />

      <section className="hero" aria-label="价格雷达概览">
        <RadarOrnament className="hero__radar" />
        <div className="hero__icons" aria-hidden="true">
          {heroIcons.map((service, index) => (
            <span key={service.id} className={`hero__floating-icon hero__floating-icon--${index + 1}`}>
              <AppIcon service={service} size={index === 0 ? 54 : index === 1 ? 44 : 36} eager />
            </span>
          ))}
        </div>
        <div className="hero__content">
          <div className="hero__eyebrow">
            <span className="hero__live-dot" aria-hidden="true" />
            TODAY · 今日价格雷达
          </div>
          <h1 className="hero__title">
            <span className="hero__num">{stats.apps}</span> 个国产会员，
            <br />
            <span className="hero__num">{stats.plans}</span> 种订阅方案
          </h1>
          <p className="hero__sub">AI、视频、体育、音乐、阅读、办公、设计、学习、健康、生活、电商、出行、社交、游戏、母婴、金融——16 大品类，标出官方优惠与年付折算。</p>
          <div className="hero__actions">
            <button
              type="button"
              className="hero__cta"
              onClick={() => scrollTo(dealMode === 'promo' ? 'deals' : 'apps')}
            >
              {dealMode === 'promo' ? `看看今日 ${deals.length} 个优惠` : '浏览全部会员'}
              <ArrowDown size={15} aria-hidden="true" />
            </button>
            <span className="hero__updated">
              {refreshing ? (
                '正在同步价格库…'
              ) : (
                <>
                  价格库更新于 {formatMonthDayTime(catalog?.meta.updatedAt)}
                  {liveServer
                    ? ` · 自动更新中（${liveMode === 'sse' ? 'SSE' : '轮询'}）`
                    : catalog?.meta.liveUpdatedAt
                      ? ' · 已自动核验'
                      : ''}
                </>
              )}
            </span>
          </div>
        </div>
      </section>

      {triggered > 0 && (
        <Link to="/watchlist" className="alert-banner">
          <span className="alert-banner__icon">
            <BellRing size={16} aria-hidden="true" />
          </span>
          <span className="alert-banner__text">
            你关注的会员中，<strong>{triggered} 个</strong>已达目标价
          </span>
          <span className="alert-banner__link">
            查看清单 <ArrowRight size={14} aria-hidden="true" />
          </span>
        </Link>
      )}

      <Link to="/search" className="search-entry" aria-label="搜索应用、会员方案或订阅类型">
        <Search size={18} aria-hidden="true" />
        <span>搜索应用、会员方案或订阅类型</span>
        <span className="search-entry__hint">搜索</span>
      </Link>

      <FilterChips
        options={categoryOptions}
        value={category}
        onChange={(id) => setCategory(id as CategoryId | 'all')}
        ariaLabel="按分类筛选"
        className="home-categories"
      />

      {deals.length > 0 && (
        <section className="section" id="deals" aria-labelledby="deals-title">
          <div className="section-head">
            <div>
              <h2 className="section-title" id="deals-title">
                {dealMode === 'promo' ? '今日优惠' : '年付更省'}
                <span className="section-count">{deals.length}</span>
              </h2>
              <p className="section-sub">
                {dealMode === 'promo' ? '官方活动价与划线价，点击查看全部订阅类型' : '按年付折算月均，适合长期使用的会员'}
              </p>
            </div>
            <Sparkles size={19} className="section-deco" aria-hidden="true" />
          </div>
          <div className="deal-scroller" role="list" aria-label={dealMode === 'promo' ? '今日优惠' : '年付更省'}>
            {deals.map((deal) => (
              <div role="listitem" key={`${deal.service.id}-${deal.plan.id}`}>
                <DealCard deal={deal} />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="section" id="apps" aria-labelledby="apps-title">
        <div className="section-head">
          <div>
            <h2 className="section-title" id="apps-title">
              {category === 'all' ? '国产会员' : activeCategory.fullLabel}
              <span className="section-count">{visibleServices.length}</span>
            </h2>
            <p className="section-sub">点开应用，查看个人、学生、家庭、TV 与联合订阅的全部价格</p>
          </div>
        </div>
        <div className="app-list">
          {visibleServices.map((service) => (
            <ServiceRow key={service.id} service={service} />
          ))}
        </div>
        {visibleServices.length === 0 && (
          <div className="empty-block">
            <p>这个分类暂时还没有收录应用。</p>
          </div>
        )}
      </section>

      <p className="footnote">
        价格来自官方公开渠道，最后核验时间以应用详情为准；以官方结算页为最终依据。
        <Link to="/me" className="footnote__link">
          数据说明
        </Link>
      </p>
    </div>
  );
}
