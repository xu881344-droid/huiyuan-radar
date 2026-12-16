import { NavLink } from 'react-router-dom';
import { ArrowLeftRight, Heart, Radar, UserRound } from 'lucide-react';
import { useMemo } from 'react';
import { useAppStore } from '../state/AppStore';
import { buildWatchItems } from '../lib/selectors';

const TABS = [
  { to: '/', label: '今日', icon: Radar, end: true },
  { to: '/watchlist', label: '关注', icon: Heart, end: false },
  { to: '/compare', label: '比价', icon: ArrowLeftRight, end: false },
  { to: '/me', label: '我的', icon: UserRound, end: false },
];

export function TabBar() {
  const { catalog, watchlist } = useAppStore();
  const items = useMemo(() => buildWatchItems(catalog, watchlist), [catalog, watchlist]);
  const triggered = items.filter((item) => item.targetReached).length;

  return (
    <nav className="tabbar" aria-label="主导航">
      {TABS.map((tab) => {
        const Icon = tab.icon;
        const isWatch = tab.to === '/watchlist';
        return (
          <NavLink
            key={tab.to}
            to={tab.to}
            end={tab.end}
            className={({ isActive }) => `tabbar__item ${isActive ? 'is-active' : ''}`}
            aria-label={isWatch ? `关注清单${items.length ? `，${items.length} 个关注` : ''}` : tab.label}
          >
            <span className="tabbar__icon">
              <Icon size={20} strokeWidth={2.1} aria-hidden="true" />
              {isWatch && triggered > 0 && <span className="tabbar__dot" aria-hidden="true" />}
              {isWatch && triggered === 0 && items.length > 0 && (
                <span className="tabbar__count" aria-hidden="true">
                  {items.length > 9 ? '9+' : items.length}
                </span>
              )}
            </span>
            <span className="tabbar__label">{tab.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
