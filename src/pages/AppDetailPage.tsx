import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpRight,
  Bell,
  BellRing,
  Check,
  ChevronLeft,
  ExternalLink,
  Heart,
  History,
  LayoutGrid,
  MonitorSmartphone,
  PiggyBank,
  ShieldCheck,
  UsersRound,
} from 'lucide-react';
import { AppIcon } from '../components/AppIcon';
import { FilterChips } from '../components/Chips';
import { PriceChart } from '../components/PriceChart';
import { DATA_DISCLAIMER, getCategoryMeta, getKindMeta, KIND_META, KIND_ORDER } from '../data/editorial';
import {
  cycleUnit,
  formatDateCN,
  formatMonthDay,
  formatMonthDayTime,
  money,
  planMonthly,
} from '../lib/format';
import {
  getAnnualSaving,
  getHistoryPoints,
  getHistorySummary,
  getKindPlanCounts,
  getPlan,
  getPlanSavingsLabel,
  getRecommendedPlan,
  getServiceById,
  getStartingInfo,
  isDiscountedPlan,
  pickCheapest,
  planKind,
  plansOf,
} from '../lib/selectors';
import type { Plan, PlanKind } from '../lib/types';
import { useAppStore } from '../state/AppStore';

function hostOf(url?: string | null): string {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

function sourceTypeLabel(type?: string | null): string {
  if (type === 'official') return '官方';
  if (type === 'appstore') return 'App Store';
  if (type === 'news') return '公开报道';
  return '来源';
}

export function AppDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const queryPlanId = searchParams.get('plan');
  const navigate = useNavigate();
  const location = useLocation();
  const {
    catalog,
    watchlist,
    priceLog,
    isWatched,
    getWatchEntry,
    followPlan,
    unfollow,
    openTargetSheet,
    showToast,
  } = useAppStore();

  const service = getServiceById(catalog, id);
  const plans = useMemo(() => plansOf(service), [service]);
  const entry = service ? getWatchEntry(service.id) : undefined;
  const watchedService = service ? isWatched(service.id) : false;

  const [kindFilter, setKindFilter] = useState<'all' | PlanKind>('all');
  const [selectedPlanId, setSelectedPlanId] = useState<string>(() => {
    if (!service) return '';
    const queryPlan = queryPlanId && plans.some((p) => p.id === queryPlanId) ? queryPlanId : null;
    const entryPlan = entry && plans.some((p) => p.id === entry.planId) ? entry.planId : null;
    return queryPlan ?? entryPlan ?? getRecommendedPlan(service)?.id ?? plans[0]?.id ?? '';
  });

  useEffect(() => {
    if (!service) return;
    const queryPlan = queryPlanId && plans.some((p) => p.id === queryPlanId) ? queryPlanId : null;
    const entryPlan = entry && plans.some((p) => p.id === entry.planId) ? entry.planId : null;
    setSelectedPlanId(queryPlan ?? entryPlan ?? getRecommendedPlan(service)?.id ?? plans[0]?.id ?? '');
    setKindFilter('all');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service?.id, queryPlanId]);

  const category = getCategoryMeta(service?.category);
  const kindCounts = useMemo(() => getKindPlanCounts(plans), [plans]);

  const kindOptions = useMemo(() => {
    const present = KIND_ORDER.filter((kind) => kindCounts[kind] > 0);
    return [
      { id: 'all', label: '全部方案', count: plans.length, icon: LayoutGrid },
      ...present.map((kind) => ({
        id: kind,
        label: getKindMeta(kind).label,
        count: kindCounts[kind],
        icon: getKindMeta(kind).icon,
      })),
    ];
  }, [kindCounts, plans.length]);

  const visiblePlans = useMemo(
    () => (kindFilter === 'all' ? plans : plans.filter((p) => planKind(p) === kindFilter)),
    [plans, kindFilter],
  );
  const selectedPlan =
    getPlan(service, selectedPlanId) ?? visiblePlans[0] ?? getRecommendedPlan(service) ?? plans[0] ?? null;

  const annualSaving = useMemo(() => getAnnualSaving(service), [service]);
  const startingInfo = useMemo(() => getStartingInfo(service), [service]);
  const historyPoints = useMemo(
    () => getHistoryPoints(selectedPlan, priceLog),
    [selectedPlan, priceLog],
  );
  const historySummary = getHistorySummary(historyPoints);
  const isSamePlan = Boolean(entry && selectedPlan && entry.planId === selectedPlan.id);
  const isOtherPlan = watchedService && !isSamePlan;
  const targetReached = Boolean(
    isSamePlan && entry?.targetPrice != null && selectedPlan && selectedPlan.price <= entry.targetPrice + 0.001,
  );
  const watchPlan = entry ? getPlan(service, entry.planId) : null;

  const sources = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{ url: string; title: string; type?: string | null }> = [];
    for (const source of service?.sources ?? []) {
      if (!source?.url || seen.has(source.url)) continue;
      seen.add(source.url);
      list.push({ url: source.url, title: source.title || hostOf(source.url), type: source.type });
    }
    return list;
  }, [service]);

  const goBack = () => {
    if (location.key && location.key !== 'default') navigate(-1);
    else navigate('/');
  };

  if (!service) {
    return (
      <div className="page detail-page">
        <header className="detail-nav">
          <button type="button" className="nav-circle" onClick={() => navigate('/')} aria-label="返回首页">
            <ChevronLeft size={22} />
          </button>
        </header>
        <div className="empty-block">
          <h1 className="empty-block__title">没有找到这个应用</h1>
          <p>它可能已从价格库移除，或链接有误。</p>
          <Link to="/" className="btn btn--primary">
            回今日页看看
          </Link>
        </div>
      </div>
    );
  }

  const handleKindChange = (next: string) => {
    const nextKind = next as 'all' | PlanKind;
    setKindFilter(nextKind);
    const pool = nextKind === 'all' ? plans : plans.filter((p) => planKind(p) === nextKind);
    if (pool.length && !pool.some((p) => p.id === selectedPlanId)) {
      setSelectedPlanId(pickCheapest(pool)?.id ?? pool[0].id);
    }
  };

  const handleHeart = () => {
    if (!selectedPlan) return;
    if (watchedService) {
      unfollow(service.id);
      showToast(`已取消关注 ${service.name}`);
      return;
    }
    followPlan(service.id, selectedPlan.id);
    showToast(`已关注 ${service.name} · 可设置到价提醒`, 'success');
  };

  const handleCta = () => {
    if (!selectedPlan) return;
    if (!watchedService) {
      followPlan(service.id, selectedPlan.id);
      showToast(`已关注「${selectedPlan.name}」`, 'success');
      return;
    }
    if (isSamePlan) {
      openTargetSheet(service.id, selectedPlan.id);
      return;
    }
    followPlan(service.id, selectedPlan.id);
    showToast(`已改追「${selectedPlan.name}」`, 'success');
  };

  const handleSelectPlan = (plan: Plan) => {
    setSelectedPlanId(plan.id);
  };

  const safeStore = import.meta.env.VITE_SAFE_STORE === 'true';
  const primaryUrl = service.officialPriceUrl || service.officialUrl || null;
  const appStoreUrl = service.appStoreUrl || null;
  const highlights = (service.highlights ?? []).filter(Boolean);
  const tags = (service.tags ?? []).filter(Boolean);
  const recordedAt = historyPoints.length ? historyPoints[0].date : null;

  return (
    <div className={`detail-page page ${selectedPlan ? 'has-sticky' : ''}`}>
      <header className="detail-nav">
        <button type="button" className="nav-circle" onClick={goBack} aria-label="返回">
          <ChevronLeft size={22} />
        </button>
        <div className="detail-nav__right">
          {plans.length > 0 && isSamePlan && selectedPlan && (
            <button
              type="button"
              className="nav-circle"
              onClick={() => openTargetSheet(service.id, selectedPlan.id)}
              aria-label="设置到价提醒"
            >
              <Bell size={19} />
            </button>
          )}
          {plans.length > 0 && (
            <button
              type="button"
              className={`nav-circle heart-nav ${watchedService ? 'is-active' : ''}`}
              onClick={handleHeart}
              aria-pressed={watchedService}
              aria-label={watchedService ? `取消关注 ${service.name}` : `关注 ${service.name}`}
            >
              <Heart size={19} fill={watchedService ? 'currentColor' : 'none'} strokeWidth={2.1} />
            </button>
          )}
        </div>
      </header>

      <div className="detail-hero">
        <div
          className="detail-glow"
          style={
            service.icon && !safeStore
              ? { backgroundImage: `url("${service.icon.replace(/^\//, '')}")` }
              : undefined
          }
          aria-hidden="true"
        />
        <div className="detail-hero__identity">
          <AppIcon service={service} size={84} eager />
          <div className="detail-hero__badges">
            <span className="category-badge" style={{ color: category.color, background: category.soft }}>
              <category.icon size={14} aria-hidden="true" />
              {category.fullLabel}
            </span>
            {plans.length > 0 ? (
              <span className="category-badge category-badge--plain">
                <ShieldCheck size={14} aria-hidden="true" />
                {formatMonthDay(service.lastChecked)} 核验
              </span>
            ) : (
              <span className="category-badge category-badge--plain">{service.isFree ? '免费应用' : '暂无公开方案'}</span>
            )}
          </div>
        </div>
        <h1 className="detail-title">{service.name}</h1>
        <p className="detail-developer">
          {service.developer}
          {service.subcategory ? ` · ${service.subcategory}` : ''}
        </p>
        {(service.tagline || service.description) && (
          <p className="detail-tagline">{service.tagline || service.description}</p>
        )}

        <div className="detail-hero__meta">
          {plans.length > 0 ? (
            <>
              <div className="detail-hero__price">
                <span>低至</span>
                <strong>{money(startingInfo?.monthly ?? Math.min(...plans.map((p) => planMonthly(p))))}</strong>
                <small>/月</small>
              </div>
              <span className="detail-hero__meta-sep" aria-hidden="true" />
              <span>{plans.length} 种订阅方案</span>
              {tags.length > 0 && (
                <>
                  <span className="detail-hero__meta-sep" aria-hidden="true" />
                  <span>{tags.slice(0, 2).join(' · ')}</span>
                </>
              )}
            </>
          ) : (
            <div className="detail-hero__price">
              <strong>{service.isFree ? '免费' : '暂无方案'}</strong>
              <small>{service.isFree ? '暂无公开会员订阅' : '暂未收录公开订阅价格'}</small>
            </div>
          )}
        </div>

        {watchedService && (
          <div className={`detail-follow-state ${targetReached ? 'is-hit' : ''}`}>
            {targetReached ? <BellRing size={15} aria-hidden="true" /> : <Bell size={15} aria-hidden="true" />}
            <span>
              {isSamePlan
                ? entry?.targetPrice != null
                  ? targetReached
                    ? `已达目标价 ${money(entry.targetPrice)}`
                    : `已关注 · 目标价 ${money(entry.targetPrice)}`
                  : '已关注 · 可设置到价提醒'
                : `已关注其他方案${watchPlan ? `：${watchPlan.name}` : ''}`}
            </span>
            {isSamePlan && selectedPlan ? (
              <button type="button" className="inline-link" onClick={() => openTargetSheet(service.id, selectedPlan.id)}>
                {entry?.targetPrice != null ? '调整提醒' : '设提醒'}
              </button>
            ) : null}
          </div>
        )}
      </div>

      <section className="detail-section" aria-labelledby="plans-title">
        <div className="section-head">
          <div>
            <h2 className="section-title" id="plans-title">
              会员方案
              {plans.length > 0 && <span className="section-count">{plans.length}</span>}
            </h2>
            <p className="section-sub">
              {plans.length > 0
                ? '点选方案查看折算月均；关注后可追踪这一方案的价格'
                : '基础功能免费，暂无公开的周期订阅方案'}
            </p>
          </div>
        </div>

        {plans.length === 0 ? (
          <div className="free-card">
            <div className="free-card__icon">
              <PiggyBank size={24} aria-hidden="true" />
            </div>
            <div>
              <h3 className="free-card__title">免费使用为主</h3>
              <p className="free-card__copy">{service.freeNote || '该应用目前没有公开的会员订阅方案，具体以 App 内为准。'}</p>
              {primaryUrl && !safeStore && (
                <a href={primaryUrl} target="_blank" rel="noreferrer" className="btn btn--soft btn--sm">
                  去官网确认 <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              )}
            </div>
          </div>
        ) : (
          <>
            {kindOptions.length > 2 && (
              <FilterChips
                options={kindOptions}
                value={kindFilter}
                onChange={handleKindChange}
                ariaLabel="按订阅类型筛选"
                className="plan-kind-chips"
              />
            )}
            {annualSaving && (kindFilter === 'all' || kindFilter === 'personal' || kindFilter === 'tv') && (
              <div className="saving-banner">
                <span className="saving-banner__icon">
                  <PiggyBank size={17} aria-hidden="true" />
                </span>
                <div className="saving-banner__text">
                  选「{annualSaving.annualPlan.name}」比月付每年少花{' '}
                  <strong>{money(annualSaving.saving)}</strong>（约 {Math.round(annualSaving.percent)}%）
                </div>
                <button
                  type="button"
                  className="inline-link"
                  onClick={() => {
                    setKindFilter('all');
                    setSelectedPlanId(annualSaving.annualPlan.id);
                  }}
                >
                  选年付
                </button>
              </div>
            )}
            <div className="plan-list" role="radiogroup" aria-label="会员方案">
              {visiblePlans.map((plan) => {
                const selected = selectedPlan?.id === plan.id;
                const pKind = planKind(plan);
                const pKindMeta = getKindMeta(pKind);
                const savingsLabel = getPlanSavingsLabel(plan);
                return (
                  <button
                    key={plan.id}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`plan-card ${selected ? 'is-selected' : ''}`}
                    onClick={() => handleSelectPlan(plan)}
                  >
                    <div className="plan-card__top">
                      <span className={`plan-card__radio ${selected ? 'is-on' : ''}`} aria-hidden="true">
                        {selected && <Check size={13} strokeWidth={3} />}
                      </span>
                      <div className="plan-card__main">
                        <div className="plan-card__name-row">
                          <span className="plan-card__name">{plan.name}</span>
                          {plan.recommended && <span className="tag tag--lime">推荐</span>}
                          {savingsLabel && <span className="tag tag--green">{savingsLabel}</span>}
                          {plan.badge && <span className="tag tag--orange-soft">{plan.badge}</span>}
                        </div>
                        <div className="plan-card__tags">
                          {pKind !== 'personal' && (
                            <span className="tag" style={{ color: pKindMeta.color, background: pKindMeta.soft }}>
                              {pKindMeta.fullLabel}
                            </span>
                          )}
                          <span className="tag tag--ghost">{plan.autoRenew ? '自动续费' : '单次购买'}</span>
                          {plan.cycle !== 'month' && (
                            <span className="tag tag--ghost">折合 {money(planMonthly(plan))}/月</span>
                          )}
                        </div>
                      </div>
                      <div className="plan-card__price">
                        <div className="plan-card__price-main">
                          <strong>{money(plan.price)}</strong>
                          <span>/{cycleUnit(plan.cycle)}</span>
                        </div>
                        {plan.listPrice != null && plan.listPrice > plan.price && (
                          <span className="plan-card__list-price">{money(plan.listPrice)}</span>
                        )}
                      </div>
                    </div>

                    <div className="plan-card__meta">
                      {plan.devices && (
                        <span className="plan-card__meta-item">
                          <MonitorSmartphone size={13} aria-hidden="true" />
                          {plan.devices}
                        </span>
                      )}
                      {plan.familyMembers != null && plan.familyMembers > 0 && (
                        <span className="plan-card__meta-item">
                          <UsersRound size={13} aria-hidden="true" />
                          最多 {plan.familyMembers} 人共享
                        </span>
                      )}
                      {plan.requires && (
                        <span className="plan-card__meta-item plan-card__meta-item--warn">{plan.requires}</span>
                      )}
                    </div>
                    {plan.note && <p className="plan-card__note">{plan.note}</p>}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {highlights.length > 0 && (
        <section className="detail-section" aria-labelledby="benefits-title">
          <div className="section-head">
            <div>
              <h2 className="section-title" id="benefits-title">
                会员权益
              </h2>
            </div>
          </div>
          <div className="benefit-card">
            <ul className="benefit-list">
              {highlights.slice(0, 5).map((item) => (
                <li key={item}>
                  <Check size={15} aria-hidden="true" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
            {tags.length > 0 && (
              <div className="benefit-tags">
                {tags.map((tag) => (
                  <span key={tag} className="tag tag--ghost">
                    {tag}
                  </span>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {selectedPlan && (
        <section className="detail-section" aria-labelledby="history-title">
          <div className="section-head">
            <div>
              <h2 className="section-title" id="history-title">
                价格记录
              </h2>
              <p className="section-sub">
                {isSamePlan ? '关注后每次价格变动都会记录在这里' : '核验到的历史记录 + 关注后自动记录'}
              </p>
            </div>
          </div>
          <div className="history-card">
            {historyPoints.length >= 2 ? (
              <>
                <PriceChart points={historyPoints} />
                <div className="history-stats">
                  <div>
                    <span>当前</span>
                    <strong>{money(selectedPlan.price)}</strong>
                  </div>
                  <div>
                    <span>记录最低</span>
                    <strong>{money(historySummary?.min ?? selectedPlan.price)}</strong>
                  </div>
                  <div>
                    <span>记录最高</span>
                    <strong>{money(historySummary?.max ?? selectedPlan.price)}</strong>
                  </div>
                  <div>
                    <span>记录点</span>
                    <strong>{historyPoints.length}</strong>
                  </div>
                </div>
              </>
            ) : (
              <div className="history-first">
                <span className="history-first__icon">
                  <History size={18} aria-hidden="true" />
                </span>
                <div>
                  <strong>首次记录于 {recordedAt ? formatDateCN(recordedAt) : formatDateCN(service.lastChecked)}</strong>
                  <p>
                    当前记录价 {money(selectedPlan.price)}/{cycleUnit(selectedPlan.cycle)}
                    {isSamePlan ? '。之后价格变化会自动记录。' : '。关注此方案后，后续调价会自动记录。'}
                  </p>
                </div>
              </div>
            )}

            {(service.changes ?? []).length > 0 && (
              <div className="change-list">
                <div className="change-list__title">优惠与调价记录</div>
                {(service.changes ?? []).slice(0, 4).map((change, index) => (
                  <div className="change-row" key={`${change.date}-${index}`}>
                    <span className="change-row__date">{formatMonthDay(change.date)}</span>
                    <span className="change-row__summary">{change.summary}</span>
                    {change.sourceUrl && !safeStore && (
                      <a
                        href={change.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="change-row__link"
                        aria-label="查看来源"
                      >
                        <ExternalLink size={13} />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            )}
            <p className="history-note">
              价格为人工核验的公开信息，历史记录来自官方调价/活动页面；关注后本地也会自动记录价格快照。
            </p>
          </div>
        </section>
      )}

      <section className="detail-section" aria-labelledby="about-title">
        <div className="section-head">
          <div>
            <h2 className="section-title" id="about-title">
              价格与来源
            </h2>
            <p className="section-sub">每一项价格都尽可能标明官方出处与核验时间</p>
          </div>
        </div>

        {service.description && <p className="detail-desc">{service.description}</p>}

        <div className="source-card">
          {service.priceNote && (
            <div className="source-note">
              <ShieldCheck size={15} aria-hidden="true" />
              <span>{service.priceNote}</span>
            </div>
          )}

          {(primaryUrl || appStoreUrl) && !safeStore && (
            <div className="source-actions">
              {primaryUrl && (
                <a href={primaryUrl} target="_blank" rel="noreferrer" className="btn btn--soft btn--sm">
                  官方价格页 <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              )}
              {appStoreUrl && (
                <a href={appStoreUrl} target="_blank" rel="noreferrer" className="btn btn--ghost btn--sm">
                  App Store <ArrowUpRight size={14} aria-hidden="true" />
                </a>
              )}
            </div>
          )}

          {sources.length > 0 && (
            <div className="source-list">
              <div className="source-list__title">参考来源</div>
              {sources.map((source) => {
                const content = (
                  <>
                    <span className="source-item__type">{sourceTypeLabel(source.type)}</span>
                    <span className="source-item__main">
                      <span className="source-item__title">{source.title}</span>
                      <span className="source-item__host">{hostOf(source.url)}</span>
                    </span>
                    {!safeStore && <ArrowUpRight size={14} aria-hidden="true" />}
                  </>
                );
                return safeStore ? (
                  <div key={source.url} className="source-item">
                    {content}
                  </div>
                ) : (
                  <a key={source.url} href={source.url} target="_blank" rel="noreferrer" className="source-item">
                    {content}
                  </a>
                );
              })}
            </div>
          )}

          <dl className="info-grid">
            <div>
              <dt>开发者</dt>
              <dd>{service.developer}</dd>
            </div>
            <div>
              <dt>分类</dt>
              <dd>{category.fullLabel}</dd>
            </div>
            <div>
              <dt>订阅方案</dt>
              <dd>{plans.length > 0 ? `${plans.length} 种` : '暂无公开方案'}</dd>
            </div>
            <div>
              <dt>最后核验</dt>
              <dd>{formatDateCN(service.lastChecked)}</dd>
            </div>
          </dl>
          <p className="source-disclaimer">{DATA_DISCLAIMER}</p>
        </div>
      </section>

      <p className="detail-footer-note">
        {service.lastChecked ? `本页价格核验于 ${formatDateCN(service.lastChecked)}` : '价格以官方结算页为准'}
        {catalog?.meta.updatedAt ? ` · 价格库更新于 ${formatMonthDayTime(catalog.meta.updatedAt)}` : ''}
      </p>

      {plans.length > 0 && selectedPlan && (
        <div className="detail-sticky">
          <div className="detail-sticky__inner">
            <div className="detail-sticky__price">
              <span className="detail-sticky__eyebrow">
                {isSamePlan ? (
                  <>
                    <Check size={12} aria-hidden="true" /> 已关注方案
                  </>
                ) : isOtherPlan ? (
                  '已关注其他方案'
                ) : (
                  '当前选择'
                )}
              </span>
              <div className="detail-sticky__row">
                <strong>{money(selectedPlan.price)}</strong>
                <span>/{cycleUnit(selectedPlan.cycle)}</span>
                {selectedPlan.cycle !== 'month' && (
                  <em>折合 {money(planMonthly(selectedPlan))}/月</em>
                )}
              </div>
            </div>
            <button
              type="button"
              className={`btn btn--grow ${isSamePlan ? 'btn--dark' : 'btn--primary'}`}
              onClick={handleCta}
            >
              {!watchedService ? (
                <>
                  <Heart size={17} aria-hidden="true" />
                  关注此方案
                </>
              ) : isSamePlan ? (
                <>
                  <Bell size={17} aria-hidden="true" />
                  设置到价提醒
                </>
              ) : (
                <>
                  <ArrowLeft size={17} aria-hidden="true" />
                  改追此方案
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
