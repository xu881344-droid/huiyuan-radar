import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BellRing,
  ChartLine,
  ChevronRight,
  Heart,
  TrendingDown,
  TrendingUp,
  WalletCards,
} from 'lucide-react';
import { AppIcon } from '../components/AppIcon';
import { RadarOrnament } from '../components/Brand';
import { FilterChips } from '../components/Chips';
import { PageTopBar } from '../components/PageTopBar';
import { ServiceRow } from '../components/ServiceRow';
import { EMPTY_WATCH_SUGGESTIONS, getKindMeta } from '../data/editorial';
import { cycleUnit, formatFollowedDate, money, moneyPerMonth, moneyWhole } from '../lib/format';
import { buildWatchItems, planKind, plansOf } from '../lib/selectors';
import { useAppStore } from '../state/AppStore';

export function WatchlistPage() {
  const {
    catalog,
    watchlist,
    openTargetSheet,
    unfollow,
    showToast,
  } = useAppStore();
  const [filter, setFilter] = useState<'all' | 'hit' | 'alert' | 'changed'>('all');

  const items = useMemo(() => buildWatchItems(catalog, watchlist), [catalog, watchlist]);
  const hitCount = items.filter((item) => item.targetReached).length;
  const alertCount = items.filter((item) => item.entry.targetPrice != null).length;
  const changedCount = items.filter((item) => Math.abs(item.delta) > 0.001).length;
  const annualTotal = items.reduce((sum, item) => sum + item.annualized, 0);

  const filterOptions = useMemo(() => {
    const options = [{ id: 'all', label: '全部关注', count: items.length }];
    if (hitCount > 0) options.push({ id: 'hit', label: '已达目标价', count: hitCount });
    if (alertCount > 0) options.push({ id: 'alert', label: '已设提醒', count: alertCount });
    if (changedCount > 0) options.push({ id: 'changed', label: '有价格变动', count: changedCount });
    return options;
  }, [items.length, hitCount, alertCount, changedCount]);

  const activeFilter = filterOptions.some((option) => option.id === filter) ? filter : 'all';
  const filteredItems = useMemo(() => {
    if (activeFilter === 'hit') return items.filter((item) => item.targetReached);
    if (activeFilter === 'alert') return items.filter((item) => item.entry.targetPrice != null);
    if (activeFilter === 'changed') return items.filter((item) => Math.abs(item.delta) > 0.001);
    return items;
  }, [items, activeFilter]);

  const suggestions = useMemo(() => {
    const services = catalog?.services ?? [];
    return EMPTY_WATCH_SUGGESTIONS.map((id) => services.find((service) => service.id === id))
      .filter((service): service is NonNullable<typeof service> => Boolean(service && plansOf(service).length > 0))
      .slice(0, 4);
  }, [catalog]);

  const handleRemove = (serviceId: string, serviceName: string) => {
    unfollow(serviceId);
    showToast(`已取消关注 ${serviceName}`);
  };

  return (
    <div className="page tab-page watchlist-page">
      <PageTopBar />

      <div className="page-heading">
        <div>
          <div className="page-eyebrow">WATCHLIST</div>
          <h1 className="page-title">关注清单</h1>
          <p className="page-subtitle">
            {items.length > 0
              ? '价格变动与到价提醒会优先显示在这里'
              : '关注的会员，价格变化都会被记下来'}
          </p>
        </div>
        {items.length > 0 && (
          <div className="heading-count">
            <strong>{items.length}</strong>
            <span>个关注</span>
          </div>
        )}
      </div>

      {items.length === 0 ? (
        <>
          <section className="watch-empty">
            <RadarOrnament className="watch-empty__radar" />
            <div className="watch-empty__icon">
              <Heart size={24} aria-hidden="true" />
            </div>
            <h2>还没有关注任何会员</h2>
            <p>
              看到想买的会员，点一下「关注」。之后它的价格变化、到价提醒和年花费，都会集中出现在这里。
            </p>
            <div className="watch-empty__features">
              <div>
                <span className="watch-empty__feature-icon">
                  <BellRing size={17} aria-hidden="true" />
                </span>
                <strong>到价提醒</strong>
                <span>设定心理价位，达到就提示</span>
              </div>
              <div>
                <span className="watch-empty__feature-icon">
                  <ChartLine size={17} aria-hidden="true" />
                </span>
                <strong>价格记录</strong>
                <span>关注后自动留下价格快照</span>
              </div>
              <div>
                <span className="watch-empty__feature-icon">
                  <WalletCards size={17} aria-hidden="true" />
                </span>
                <strong>年花费合计</strong>
                <span>算清一整年要花多少钱</span>
              </div>
            </div>
          </section>

          {suggestions.length > 0 && (
            <section className="section" aria-labelledby="suggest-title">
              <div className="section-head">
                <div>
                  <h2 className="section-title" id="suggest-title">
                    从这些热门会员开始
                  </h2>
                  <p className="section-sub">先关注几个常用的，清单会立刻有内容</p>
                </div>
                <Link to="/" className="section-link">
                  全部会员 <ArrowRight size={14} aria-hidden="true" />
                </Link>
              </div>
              <div className="app-list">
                {suggestions.map((service) => (
                  <ServiceRow key={service.id} service={service} />
                ))}
              </div>
            </section>
          )}
        </>
      ) : (
        <>
          <section className="watch-summary" aria-label="关注清单概览">
            <RadarOrnament className="watch-summary__radar" />
            <div className="watch-summary__eyebrow">
              <span className="hero__live-dot" aria-hidden="true" />
              WATCHLIST SUMMARY
            </div>
            <div className="watch-summary__main">
              <div>
                <span className="watch-summary__label">按当前关注方案折算，每年约</span>
                <div className="watch-summary__amount">
                  {moneyWhole(annualTotal)}
                  <small>/年</small>
                </div>
              </div>
              <div className="watch-summary__avg">
                <span>月均</span>
                <strong>{money(annualTotal / 12)}</strong>
              </div>
            </div>
            <div className="watch-summary__chips">
              <span className="summary-chip">
                <Heart size={13} aria-hidden="true" /> {items.length} 个关注
              </span>
              {alertCount > 0 && (
                <span className="summary-chip">
                  <Bell size={13} aria-hidden="true" /> {alertCount} 个到价提醒
                </span>
              )}
              {hitCount > 0 && (
                <span className="summary-chip summary-chip--hit">
                  <BellRing size={13} aria-hidden="true" /> {hitCount} 个已达目标价
                </span>
              )}
              {changedCount > 0 && (
                <span className="summary-chip summary-chip--hit">
                  <TrendingDown size={13} aria-hidden="true" /> {changedCount} 个价格有变动
                </span>
              )}
            </div>
          </section>

          {filterOptions.length > 2 && (
            <FilterChips
              options={filterOptions}
              value={activeFilter}
              onChange={(id) => setFilter(id as typeof filter)}
              ariaLabel="筛选关注"
              className="watch-filters"
            />
          )}

          <div className="watch-list">
            {filteredItems.map((item) => {
              const { service, plan, entry, targetReached, delta } = item;
              const kindMeta = getKindMeta(planKind(plan));
              const to = `/app/${service.id}?plan=${encodeURIComponent(plan.id)}`;
              const deltaLabel =
                delta < -0.001 ? `较关注时省 ${money(-delta)}` : delta > 0.001 ? `较关注时涨 ${money(delta)}` : null;
              return (
                <article key={service.id} className={`watch-card ${targetReached ? 'is-hit' : ''}`}>
                  <div className="watch-card__top">
                    <Link to={to} className="watch-card__main" aria-label={`查看 ${service.name} 的关注方案`}>
                      <AppIcon service={service} size={52} />
                      <div className="watch-card__info">
                        <div className="watch-card__title-row">
                          <h3>{service.name}</h3>
                          {deltaLabel && (
                            <span className={`tag ${delta < 0 ? 'tag--green' : 'tag--orange'}`}>
                              {delta < 0 ? <TrendingDown size={12} aria-hidden="true" /> : <TrendingUp size={12} aria-hidden="true" />}
                              {deltaLabel}
                            </span>
                          )}
                        </div>
                        <div className="watch-card__plan">{plan.name}</div>
                        <div className="watch-card__meta">
                          <span className="tag tag--ghost">{kindMeta.label}</span>
                          <span className="tag tag--ghost">{plan.autoRenew ? '自动续费' : '单次购买'}</span>
                          {plan.cycle !== 'month' && <span>折合 {moneyPerMonth(plan)}/月</span>}
                          <span className="watch-card__since">{formatFollowedDate(entry.followedAt)} 关注</span>
                        </div>
                      </div>
                    </Link>
                    <div className="watch-card__side">
                      <div className="watch-card__price">
                        {money(plan.price)}
                        <small>/{cycleUnit(plan.cycle)}</small>
                      </div>
                      {plan.listPrice != null && plan.listPrice > plan.price && (
                        <span className="watch-card__original">{money(plan.listPrice)}</span>
                      )}
                      <button
                        type="button"
                        className="icon-btn icon-btn--heart watch-card__remove"
                        onClick={() => handleRemove(service.id, service.name)}
                        aria-label={`取消关注 ${service.name}`}
                        title="取消关注"
                      >
                        <Heart size={16} fill="currentColor" aria-hidden="true" />
                      </button>
                    </div>
                  </div>

                  <div className={`watch-card__alert ${targetReached ? 'is-hit' : ''}`}>
                    <button
                      type="button"
                      className="watch-card__alert-btn"
                      onClick={() => openTargetSheet(service.id, plan.id)}
                    >
                      {targetReached ? <BellRing size={15} aria-hidden="true" /> : <Bell size={15} aria-hidden="true" />}
                      {entry.targetPrice != null ? (
                        <span>
                          {targetReached
                            ? `目标价 ${money(entry.targetPrice)} · 已达目标价`
                            : `目标价 ${money(entry.targetPrice)} · 还差 ${money(plan.price - entry.targetPrice)}`}
                        </span>
                      ) : (
                        <span>设置到价提醒</span>
                      )}
                      <ChevronRight size={14} aria-hidden="true" />
                    </button>
                    <Link to={to} className="watch-card__detail-link">
                      查看全部方案 <ArrowRight size={13} aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              );
            })}
            {filteredItems.length === 0 && (
              <div className="empty-block">
                <p>当前筛选下还没有关注方案。</p>
                <button type="button" className="inline-link" onClick={() => setFilter('all')}>
                  查看全部关注
                </button>
              </div>
            )}
          </div>

          <p className="footnote">
            关注、目标价与价格记录仅保存在本机浏览器；刷新价格库时会自动比对价格变化。
            <Link to="/" className="footnote__link">
              继续逛逛
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
