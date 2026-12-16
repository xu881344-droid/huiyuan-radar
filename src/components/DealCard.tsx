import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { getCategoryMeta, getKindMeta } from '../data/editorial';
import { money, planMonthly, cycleUnit } from '../lib/format';
import { planKind } from '../lib/selectors';
import type { DealItem } from '../lib/types';
import { useAppStore } from '../state/AppStore';
import { AppIcon } from './AppIcon';

export function DealCard({ deal }: { deal: DealItem }) {
  const { service, plan } = deal;
  const { isWatched, followPlan, unfollow, showToast } = useAppStore();
  const watched = isWatched(service.id);
  const category = getCategoryMeta(service.category);
  const kindMeta = getKindMeta(planKind(plan));
  const monthly = planMonthly(plan);
  const to = `/app/${service.id}?plan=${encodeURIComponent(plan.id)}`;

  const handleHeart = () => {
    if (watched) {
      unfollow(service.id);
      showToast(`已取消关注 ${service.name}`);
      return;
    }
    followPlan(service.id, plan.id);
    showToast(`已关注 ${service.name} · 可在关注清单设置到价提醒`, 'success');
  };

  return (
    <article className={`deal-card ${watched ? 'is-watched' : ''}`}>
      <Link to={to} className="deal-card__link" aria-label={`查看 ${service.name} ${plan.name}`}>
        <div className="deal-card__head">
          <AppIcon service={service} size={42} />
          <div className="deal-card__app">
            <span className="deal-card__name">{service.name}</span>
            <span className="deal-card__cat">{category.fullLabel}</span>
          </div>
        </div>
        <div className="deal-card__plan">{plan.name}</div>
        <div className="deal-card__price-row">
          <span className="deal-card__price">
            {money(plan.price)}
            <small>/{cycleUnit(plan.cycle)}</small>
          </span>
          {deal.originalPrice != null && <span className="deal-card__original">{money(deal.originalPrice)}</span>}
          {deal.saving != null && deal.saving > 0 && <span className="deal-card__save">省 {money(deal.saving)}</span>}
        </div>
        <div className="deal-card__meta">
          {deal.source === 'discount' && deal.percent != null ? (
            <span className="tag tag--orange">-{deal.percent}%</span>
          ) : (
            <span className="tag tag--orange">{deal.label}</span>
          )}
          {planKind(plan) !== 'personal' && (
            <span className="tag" style={{ color: kindMeta.color, background: kindMeta.soft }}>
              {kindMeta.label}
            </span>
          )}
          <span className="tag tag--ghost">{plan.autoRenew ? '自动续费' : '单次购买'}</span>
          {plan.cycle !== 'month' && <span className="deal-card__monthly">折合 {money(monthly)}/月</span>}
        </div>
      </Link>
      <button
        type="button"
        className={`heart-btn deal-card__heart ${watched ? 'is-active' : ''}`}
        onClick={handleHeart}
        aria-pressed={watched}
        aria-label={watched ? `取消关注 ${service.name}` : `关注 ${service.name}`}
      >
        <Heart size={17} fill={watched ? 'currentColor' : 'none'} strokeWidth={2.1} aria-hidden="true" />
      </button>
    </article>
  );
}
