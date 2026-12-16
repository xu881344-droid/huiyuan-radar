import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, Plus } from 'lucide-react';
import { getCategoryMeta, getKindMeta } from '../data/editorial';
import { money } from '../lib/format';
import {
  getRecommendedPlan,
  getServiceKinds,
  getStartingInfo,
  hasPromoBadge,
  isDiscountedPlan,
  planKind,
  plansOf,
} from '../lib/selectors';
import type { Service } from '../lib/types';
import { useAppStore } from '../state/AppStore';
import { AppIcon } from './AppIcon';

export function ServiceRow({
  service,
  hint,
  onOpen,
}: {
  service: Service;
  hint?: ReactNode;
  onOpen?: () => void;
}) {
  const { isWatched, getWatchEntry, followPlan, unfollow, showToast } = useAppStore();
  const plans = plansOf(service);
  const starting = getStartingInfo(service);
  const recommended = getRecommendedPlan(service);
  const watched = isWatched(service.id);
  const entry = getWatchEntry(service.id);
  const category = getCategoryMeta(service.category);
  const kinds = getServiceKinds(plans).map((k) => getKindMeta(k).label);
  const hasDeal = plans.some((p) => isDiscountedPlan(p) || hasPromoBadge(p));

  const handleFollow = () => {
    if (!recommended) return;
    if (watched) {
      unfollow(service.id);
      showToast(`已取消关注 ${service.name}`);
      return;
    }
    followPlan(service.id, recommended.id);
    showToast(`已关注 ${service.name} · 可在关注清单设置到价提醒`, 'success');
  };

  return (
    <article className="app-row">
      <Link to={`/app/${service.id}`} className="app-row__main" aria-label={`查看 ${service.name} 的会员方案`} onClick={onOpen}>
        <AppIcon service={service} size={56} />
        <div className="app-row__info">
          <div className="app-row__title-row">
            <h3 className="app-row__name">{service.name}</h3>
            {hasDeal && <span className="mini-tag mini-tag--deal">优惠</span>}
          </div>
          <p className="app-row__sub">{service.tagline || `${service.developer} · ${category.fullLabel}`}</p>
          {hint && <div className="app-row__hint">{hint}</div>}
          <div className="app-row__meta">
            {plans.length > 0 ? (
              <>
                <span>{plans.length} 种方案</span>
                <span className="app-row__dot">·</span>
                <span className="app-row__kinds">{kinds.join(' / ')}</span>
              </>
            ) : (
              <span>{service.isFree ? '基础功能免费' : '暂未收录付费方案'}</span>
            )}
          </div>
        </div>
      </Link>
      <div className="app-row__side">
        {starting && recommended ? (
          <>
            <div className="app-row__price">
              <span className="app-row__price-label">低至</span>
              <span className="app-row__price-main">
                {money(starting.monthly)}
                <small>/月</small>
              </span>
              <span className="app-row__price-note">{starting.plan.cycle === 'year' ? '年付折算' : '当前最省'}</span>
            </div>
            <button
              type="button"
              className={`follow-pill ${watched ? 'is-followed' : ''}`}
              onClick={handleFollow}
              aria-pressed={watched}
              aria-label={watched ? `取消关注 ${service.name}` : `关注 ${service.name}`}
              title={watched && entry ? `正在关注：${entry.planId}` : `关注 ${service.name}`}
            >
              {watched ? <Check size={13} strokeWidth={2.8} aria-hidden="true" /> : <Plus size={13} strokeWidth={2.8} aria-hidden="true" />}
              {watched ? '已关注' : '关注'}
            </button>
          </>
        ) : (
          <div className="app-row__free">
            <span className="app-row__free-label">免费</span>
            <span className="app-row__free-note">暂无付费方案</span>
          </div>
        )}
      </div>
    </article>
  );
}
