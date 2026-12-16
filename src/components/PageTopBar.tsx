import { RefreshCw, WifiOff } from 'lucide-react';
import { formatMonthDay } from '../lib/format';
import { useAppStore } from '../state/AppStore';
import { BrandMark } from './Brand';

export function PageTopBar({ showBrand = true }: { showBrand?: boolean }) {
  const { catalog, refreshing, isOffline, refreshCatalog } = useAppStore();
  const updatedAt = catalog?.meta.updatedAt;
  return (
    <header className="topbar">
      {showBrand ? (
        <BrandMark />
      ) : (
        <span className="topbar__spacer" aria-hidden="true" />
      )}
      <div className="topbar__right">
        {isOffline && (
          <span className="offline-pill">
            <WifiOff size={12} aria-hidden="true" />
            离线数据
          </span>
        )}
        <button
          type="button"
          className="update-pill"
          onClick={() => void refreshCatalog({ silent: false })}
          disabled={refreshing}
          aria-label="刷新价格库"
          title="刷新价格库"
        >
          <RefreshCw size={13} className={refreshing ? 'spin' : undefined} aria-hidden="true" />
          <span>{refreshing ? '更新中' : `${formatMonthDay(updatedAt)} 更新`}</span>
        </button>
      </div>
    </header>
  );
}
