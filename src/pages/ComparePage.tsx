import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Calculator,
  Check,
  ChevronDown,
  Plus,
  Scale,
  Search,
  Sparkles,
  WalletCards,
  X,
} from 'lucide-react';
import { AppIcon } from '../components/AppIcon';
import { FilterChips } from '../components/Chips';
import { PageTopBar } from '../components/PageTopBar';
import { Sheet } from '../components/Sheet';
import {
  CATEGORIES,
  COMBO_PRESETS,
  getCategoryMeta,
  getKindMeta,
} from '../data/editorial';
import {
  cycleUnit,
  money,
  moneyPerMonth,
  moneyWhole,
  planPriceText,
} from '../lib/format';
import {
  getCategoryCounts,
  getCompareFilterOptions,
  getCompareRows,
  getRecommendedPlan,
  getStartingInfo,
  planKind,
  plansOf,
  searchServices,
} from '../lib/selectors';
import type { CategoryId, CompareRow, Plan, Service } from '../lib/types';
import { useAppStore } from '../state/AppStore';

const COMBO_KEY = 'huiyuan.combo.v1';
const MODE_KEY = 'huiyuan.compare.mode';

interface ComboEntry {
  serviceId: string;
  planId: string;
}

function readCombo(): ComboEntry[] {
  try {
    const raw = localStorage.getItem(COMBO_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as Array<Partial<ComboEntry>>)
      .filter((x) => x && typeof x.serviceId === 'string' && typeof x.planId === 'string')
      .slice(0, 10)
      .map((x) => ({ serviceId: x.serviceId as string, planId: x.planId as string }));
  } catch {
    return [];
  }
}

function readMode(): 'compare' | 'combo' {
  try {
    return sessionStorage.getItem(MODE_KEY) === 'combo' ? 'combo' : 'compare';
  } catch {
    return 'compare';
  }
}

export function ComparePage() {
  const { catalog, followPlan, showToast } = useAppStore();
  const services = useMemo(
    () => [...(catalog?.services ?? [])].sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999)),
    [catalog],
  );
  const [mode, setModeState] = useState<'compare' | 'combo'>(readMode);
  const [category, setCategory] = useState<CategoryId>('ai');
  const [kindFilter, setKindFilter] = useState('standard');
  const [comboRaw, setComboRaw] = useState<ComboEntry[]>(readCombo);
  const [addOpen, setAddOpen] = useState(false);
  const [addQuery, setAddQuery] = useState('');

  useEffect(() => {
    try {
      sessionStorage.setItem(MODE_KEY, mode);
    } catch {
      // ignore
    }
  }, [mode]);

  const setMode = (next: 'compare' | 'combo') => setModeState(next);

  const counts = useMemo(() => getCategoryCounts(services), [services]);
  const categoryOptions = useMemo(
    () =>
      CATEGORIES.filter((item) => item.id !== 'all').map((item) => ({
        id: item.id,
        label: item.label,
        count: counts[item.id] ?? 0,
        icon: item.icon,
      })),
    [counts],
  );
  const categoryMeta = getCategoryMeta(category);

  const filterOptions = useMemo(() => getCompareFilterOptions(services, category), [services, category]);
  const activeFilter = filterOptions.some((option) => option.id === kindFilter) ? kindFilter : 'standard';
  const { rows: compareRows, filter, matchedPlanCount } = useMemo(
    () => getCompareRows(services, category, activeFilter),
    [services, category, activeFilter],
  );
  const lowest = compareRows[0];
  const highest = compareRows[compareRows.length - 1];
  const average = compareRows.length
    ? compareRows.reduce((sum, row) => sum + row.monthly, 0) / compareRows.length
    : 0;
  const maxMonthly = compareRows.reduce((max, row) => Math.max(max, row.monthly), 0);

  const combo = useMemo(() => {
    const map = new Map(services.map((service) => [service.id, service]));
    return comboRaw
      .map((entry) => {
        const service = map.get(entry.serviceId);
        const plan = getRecommendedPlan(service) && plansOf(service).find((p) => p.id === entry.planId);
        if (!service || !plan) return null;
        return { service, plan };
      })
      .filter((item): item is { service: Service; plan: Plan } => Boolean(item));
  }, [comboRaw, services]);

  useEffect(() => {
    try {
      localStorage.setItem(COMBO_KEY, JSON.stringify(combo.map((item) => ({ serviceId: item.service.id, planId: item.plan.id }))));
    } catch {
      // ignore
    }
  }, [combo]);

  const comboTotalAnnual = combo.reduce((sum, item) => sum + (item.plan.price / (item.plan.cycle === 'year' ? 12 : item.plan.cycle === 'quarter' ? 3 : 1)) * 12, 0);
  const comboMonthly = comboTotalAnnual / 12;
  const comboBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const item of combo) {
      const months = item.plan.cycle === 'year' ? 12 : item.plan.cycle === 'quarter' ? 3 : 1;
      const annual = (item.plan.price / months) * 12;
      map.set(item.service.category, (map.get(item.service.category) ?? 0) + annual);
    }
    return Array.from(map.entries())
      .map(([id, annual]) => ({ id, annual, meta: getCategoryMeta(id) }))
      .sort((a, b) => b.annual - a.annual);
  }, [combo]);

  const availableForAdd = useMemo(() => {
    const existing = new Set(combo.map((item) => item.service.id));
    let pool: Service[];
    if (addQuery.trim()) {
      pool = searchServices(services, addQuery).map((m) => m.service);
    } else {
      pool = services;
    }
    return pool.filter((service) => !existing.has(service.id) && plansOf(service).length > 0);
  }, [services, combo, addQuery]);

  const openAddSheet = () => {
    if (combo.length >= 10) {
      showToast('组合最多放 10 个会员，先移除一个再加吧');
      return;
    }
    setAddQuery('');
    setAddOpen(true);
  };

  const addService = (service: Service) => {
    const plan = getRecommendedPlan(service);
    if (!plan) return;
    setComboRaw((prev) => {
      const exists = prev.some((entry) => entry.serviceId === service.id);
      if (exists) {
        return prev.map((entry) => (entry.serviceId === service.id ? { ...entry, planId: plan.id } : entry));
      }
      return [...prev, { serviceId: service.id, planId: plan.id }].slice(0, 10);
    });
    setAddOpen(false);
    showToast(`已添加 ${service.name} · ${plan.name}`, 'success');
  };

  const removeService = (serviceId: string, serviceName: string) => {
    setComboRaw((prev) => prev.filter((entry) => entry.serviceId !== serviceId));
    showToast(`已从组合移除 ${serviceName}`);
  };

  const changePlan = (serviceId: string, planId: string) => {
    setComboRaw((prev) => prev.map((entry) => (entry.serviceId === serviceId ? { ...entry, planId } : entry)));
  };

  const applyPreset = (presetId: string) => {
    const preset = COMBO_PRESETS.find((item) => item.id === presetId);
    if (!preset) return;
    const next: ComboEntry[] = [];
    for (const serviceId of preset.services) {
      const service = services.find((item) => item.id === serviceId);
      const plan = getRecommendedPlan(service);
      if (service && plan) next.push({ serviceId: service.id, planId: plan.id });
    }
    if (!next.length) {
      showToast('这个组合暂时没有可用的价格方案', 'error');
      return;
    }
    setComboRaw(next);
    showToast(`已套用「${preset.name}」组合`, 'success');
  };

  const clearCombo = () => {
    if (!combo.length) return;
    setComboRaw([]);
    showToast('已清空组合');
  };

  const followCombo = () => {
    if (!combo.length) return;
    for (const item of combo) followPlan(item.service.id, item.plan.id);
    showToast(`已把 ${combo.length} 个方案加入关注清单`, 'success');
  };

  const followSelectedFilter = () => {
    if (!rowsForFollow.length) return;
    showToast(`已关注 ${rowsForFollow.length} 个方案`, 'success');
    for (const row of rowsForFollow) followPlan(row.service.id, row.plan.id);
  };

  // 用于“把当前榜单加入关注”的轻量入口（仅取前 6 个，避免误操作）
  const rowsForFollow: CompareRow[] = compareRows.slice(0, 6);

  return (
    <div className="page tab-page compare-page">
      <PageTopBar />

      <div className="page-heading">
        <div>
          <div className="page-eyebrow">COMPARE</div>
          <h1 className="page-title">比价</h1>
          <p className="page-subtitle">同类比价格，或把想用的会员组合起来算总账</p>
        </div>
      </div>

      <div className="segmented" role="tablist" aria-label="比价方式">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'compare'}
          className={`segmented__item ${mode === 'compare' ? 'is-active' : ''}`}
          onClick={() => setMode('compare')}
        >
          <Scale size={16} aria-hidden="true" />
          同类比价
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'combo'}
          className={`segmented__item ${mode === 'combo' ? 'is-active' : ''}`}
          onClick={() => setMode('combo')}
        >
          <Calculator size={16} aria-hidden="true" />
          组合算账
        </button>
      </div>

      {mode === 'compare' ? (
        <>
          <div className="compare-category-wrap">
            <FilterChips
              options={categoryOptions}
              value={category}
              onChange={(id) => setCategory(id as CategoryId)}
              ariaLabel="选择比价分类"
              className="compare-categories"
            />
          </div>

          <div className="compare-kind-row">
            <div className="compare-kind-label">比价口径</div>
            <FilterChips
              options={filterOptions.map((option) => ({
                id: option.id,
                label: option.label,
                count: option.count,
                icon: option.icon,
              }))}
              value={activeFilter}
              onChange={setKindFilter}
              ariaLabel="选择订阅类型"
              className="compare-kinds"
            />
          </div>

          {compareRows.length === 0 ? (
            <div className="empty-block compare-empty">
              <h2 className="empty-block__title">这个分类暂时没有匹配「{filter.label}」的付费会员</h2>
              <p>换一个比价口径，或看看其他分类。基础免费的应用不参与付费榜。</p>
              <button type="button" className="btn btn--soft" onClick={() => setKindFilter('standard')}>
                回到标准方案
              </button>
            </div>
          ) : (
            <>
              <section className="compare-insight" aria-label="比价概览">
                <div className="compare-insight__top">
                  <div className="compare-insight__eyebrow">
                    <span className="hero__live-dot" aria-hidden="true" />
                    {categoryMeta.fullLabel} · {filter.label}
                  </div>
                  <span className="compare-insight__hint">{filter.hint}</span>
                </div>
                <div className="compare-insight__stats">
                  <div className="compare-insight__stat compare-insight__stat--best">
                    <span>最低月均</span>
                    <strong>{money(lowest.monthly)}</strong>
                    <small>{lowest.service.name}</small>
                  </div>
                  <div className="compare-insight__stat">
                    <span>平均月均</span>
                    <strong>{money(average)}</strong>
                    <small>{compareRows.length} 个应用</small>
                  </div>
                  <div className="compare-insight__stat">
                    <span>最高月均</span>
                    <strong>{money(highest.monthly)}</strong>
                    <small>{highest.service.name}</small>
                  </div>
                </div>
                <div className="compare-insight__foot">
                  <span>
                    {compareRows.length} 个应用 · {matchedPlanCount} 个匹配方案
                  </span>
                  <button type="button" className="inline-link inline-link--light" onClick={followSelectedFilter}>
                    <Plus size={13} aria-hidden="true" />
                    关注前 {rowsForFollow.length} 个
                  </button>
                </div>
              </section>

              <div className="compare-list-head">
                <h2 className="section-title">
                  月均价格榜
                  <span className="section-count">{compareRows.length}</span>
                </h2>
                <span className="compare-list-note">由低到高 · 按当前最省方案折算</span>
              </div>

              <div className="compare-list">
                {compareRows.map((row, index) => {
                  const rowKind = getKindMeta(row.kind);
                  const to = `/app/${row.service.id}?plan=${encodeURIComponent(row.plan.id)}`;
                  const barWidth = maxMonthly > 0 ? Math.max(10, Math.round((row.monthly / maxMonthly) * 100)) : 10;
                  const deviceText = row.plan.devices || '';
                  return (
                    <article key={`${row.service.id}-${row.plan.id}`} className="compare-row">
                      <Link to={to} className="compare-row__link" aria-label={`查看 ${row.service.name} 的 ${row.plan.name}`}>
                        <div className={`compare-row__rank ${index === 0 ? 'is-first' : ''}`}>
                          {String(index + 1).padStart(2, '0')}
                        </div>
                        <AppIcon service={row.service} size={46} />
                        <div className="compare-row__info">
                          <div className="compare-row__name-row">
                            <h3>{row.service.name}</h3>
                            {index === 0 && <span className="tag tag--lime">最低月均</span>}
                            {row.discount && <span className="tag tag--orange">优惠中</span>}
                          </div>
                          <div className="compare-row__plan">{row.plan.name}</div>
                          <div className="compare-row__meta">
                            <span className="tag" style={{ color: rowKind.color, background: rowKind.soft }}>
                              {rowKind.label}
                            </span>
                            <span>{row.plan.autoRenew ? '自动续费' : '单次购买'}</span>
                            {deviceText && <span className="compare-row__device">{deviceText}</span>}
                          </div>
                          <div className="compare-row__bar" aria-hidden="true">
                            <span style={{ width: `${barWidth}%`, background: categoryMeta.color }} />
                          </div>
                        </div>
                        <div className="compare-row__price">
                          <div>
                            <strong>{money(row.monthly)}</strong>
                            <span>/月</span>
                          </div>
                          <small>年化 {moneyWhole(row.annualized)}</small>
                        </div>
                      </Link>
                    </article>
                  );
                })}
              </div>

              <div className="combo-prompt">
                <div className="combo-prompt__icon">
                  <WalletCards size={20} aria-hidden="true" />
                </div>
                <div>
                  <strong>想算一算整套会员一年花多少？</strong>
                  <p>把想用的方案放进组合，年花费、月均和分类占比一目了然。</p>
                </div>
                <button type="button" className="btn btn--soft btn--sm" onClick={() => setMode('combo')}>
                  去算组合 <ArrowRight size={14} aria-hidden="true" />
                </button>
              </div>

              <p className="footnote">
                月均 = 方案价 ÷ 周期月数；年化 = 月均 × 12。榜单仅统计有公开付费方案的应用，按当前售价计算；
                学生、家庭、TV、联合等请切换「比价口径」查看。体育赛事会员在「体育」分类单独统计，权益与影视会员不同。
              </p>
            </>
          )}
        </>
      ) : (
        <>
          <div className="combo-intro">
            <div className="combo-intro__copy">
              <h2>把在用的、想买的会员放进来</h2>
              <p>按当前选中的方案折算，算出每月和每年到底要花多少钱。</p>
            </div>
            <Sparkles size={20} className="combo-intro__deco" aria-hidden="true" />
          </div>

          <div className="preset-row" role="group" aria-label="快捷组合">
            {COMBO_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                className="preset-card"
                onClick={() => applyPreset(preset.id)}
              >
                <span className="preset-card__name">{preset.name}</span>
                <span className="preset-card__tag">{preset.tagline}</span>
                <span className="preset-card__arrow">
                  <ArrowRight size={13} aria-hidden="true" />
                </span>
              </button>
            ))}
          </div>

          {combo.length > 0 ? (
            <>
              <section className="combo-summary" aria-label="组合花费概览">
                <div className="combo-summary__head">
                  <div>
                    <span className="combo-summary__label">组合年花费</span>
                    <div className="combo-summary__amount">
                      {moneyWhole(comboTotalAnnual)}
                      <small>/年</small>
                    </div>
                    <div className="combo-summary__sub">
                      月均 {money(comboMonthly)} · 共 {combo.length} 个会员
                    </div>
                  </div>
                  <div className="combo-summary__badge">
                    <WalletCards size={17} aria-hidden="true" />
                    <span>{combo.length} 项</span>
                  </div>
                </div>

                {comboBreakdown.length > 0 && (
                  <>
                    <div className="combo-bar" aria-hidden="true">
                      {comboBreakdown.map((item) => (
                        <span
                          key={item.id}
                          style={{
                            width: `${Math.max(4, (item.annual / comboTotalAnnual) * 100)}%`,
                            background: item.meta.color,
                          }}
                        />
                      ))}
                    </div>
                    <div className="combo-legend">
                      {comboBreakdown.map((item) => (
                        <span key={item.id} className="combo-legend__item">
                          <i style={{ background: item.meta.color }} aria-hidden="true" />
                          {item.meta.label}
                          <strong>{moneyWhole(item.annual)}</strong>
                        </span>
                      ))}
                    </div>
                  </>
                )}

                <button type="button" className="btn btn--lime combo-summary__cta" onClick={followCombo}>
                  <Plus size={16} aria-hidden="true" />
                  把组合加入关注清单
                </button>
                <p className="combo-summary__hint">加入后，每个方案的价格变化与到价提醒都会出现在关注清单。</p>
              </section>

              <div className="combo-list-head">
                <h2 className="section-title">
                  已选会员
                  <span className="section-count">{combo.length}</span>
                </h2>
                <button type="button" className="inline-link inline-link--muted" onClick={clearCombo}>
                  清空
                </button>
              </div>

              <div className="combo-list">
                {combo.map(({ service, plan }) => {
                  const pKind = getKindMeta(planKind(plan));
                  return (
                    <article key={service.id} className="combo-item">
                      <div className="combo-item__top">
                        <AppIcon service={service} size={44} />
                        <div className="combo-item__name">
                          <h3>{service.name}</h3>
                          <span>{getCategoryMeta(service.category).fullLabel}</span>
                        </div>
                        <div className="combo-item__price">
                          <strong>{money(plan.price)}</strong>
                          <span>/{cycleUnit(plan.cycle)}</span>
                        </div>
                        <button
                          type="button"
                          className="icon-btn combo-item__remove"
                          onClick={() => removeService(service.id, service.name)}
                          aria-label={`移除 ${service.name}`}
                        >
                          <X size={16} aria-hidden="true" />
                        </button>
                      </div>
                      <div className="combo-item__bottom">
                        <div className="select-wrap">
                          <select
                            className="plan-select"
                            value={plan.id}
                            onChange={(event) => changePlan(service.id, event.target.value)}
                            aria-label={`${service.name} 的方案`}
                          >
                            {plansOf(service).map((option) => (
                              <option key={option.id} value={option.id}>
                                {option.name} · {planPriceText(option)}
                              </option>
                            ))}
                          </select>
                          <ChevronDown size={15} aria-hidden="true" />
                        </div>
                        <div className="combo-item__meta">
                          <span className="tag" style={{ color: pKind.color, background: pKind.soft }}>
                            {pKind.label}
                          </span>
                          <span>{plan.autoRenew ? '自动续费' : '单次购买'}</span>
                          {plan.cycle !== 'month' && <span>折合 {moneyPerMonth(plan)}/月</span>}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              <button type="button" className="combo-add-btn" onClick={openAddSheet}>
                <Plus size={17} aria-hidden="true" />
                添加会员到组合
              </button>
            </>
          ) : (
            <div className="combo-empty">
              <div className="combo-empty__icon">
                <WalletCards size={26} aria-hidden="true" />
              </div>
              <h2>组合还是空的</h2>
              <p>上方选一个快捷组合，或手动添加会员方案。最多可以同时算 10 个会员。</p>
              <button type="button" className="btn btn--primary" onClick={openAddSheet}>
                <Plus size={16} aria-hidden="true" />
                添加会员方案
              </button>
            </div>
          )}

          <p className="footnote">
            组合年花费按当前方案周期年化折算；若方案为连续包月/连续包年，续费价可能随活动变化，请以结算页为准。
          </p>
        </>
      )}

      <Sheet
        open={addOpen}
        onClose={() => setAddOpen(false)}
        eyebrow="ADD TO COMBO"
        title="添加会员到组合"
      >
        <div className="search-field add-search">
          <Search size={17} aria-hidden="true" />
          <input
            type="search"
            value={addQuery}
            onChange={(event) => setAddQuery(event.target.value)}
            placeholder="搜索应用名称，如 爱奇艺、WPS"
            aria-label="搜索要添加的会员"
          />
          {addQuery && (
            <button type="button" className="search-field__clear" onClick={() => setAddQuery('')} aria-label="清空搜索">
              <X size={15} aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="add-list">
          {availableForAdd.length === 0 ? (
            <div className="sheet-empty">
              <p>{addQuery ? '没有找到可添加的会员，换个关键词试试。' : '价格库里的会员都已经在组合里了。'}</p>
            </div>
          ) : (
            availableForAdd.map((service) => {
              const starting = getStartingInfo(service);
              return (
                <button
                  key={service.id}
                  type="button"
                  className="add-row"
                  onClick={() => addService(service)}
                >
                  <AppIcon service={service} size={44} />
                  <div className="add-row__info">
                    <strong>{service.name}</strong>
                    <span>
                      {getCategoryMeta(service.category).fullLabel}
                      {starting ? ` · 低至 ${money(starting.monthly)}/月` : ''}
                    </span>
                  </div>
                  <span className="add-row__plus">
                    <Plus size={16} aria-hidden="true" />
                  </span>
                </button>
              );
            })
          )}
        </div>
        <p className="sheet-tip">
          <Check size={13} aria-hidden="true" />
          默认放入该会员的推荐方案，添加后可在组合里随时更换。
        </p>
      </Sheet>
    </div>
  );
}
