import { useEffect } from 'react';
import { HashRouter, Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom';
import {
  ArrowLeftRight,
  BellRing,
  Calculator,
  ChartLine,
  Heart,
  Smartphone,
  WalletCards,
} from 'lucide-react';
import { TabBar } from './components/TabBar';
import { TargetPriceSheet } from './components/TargetPriceSheet';
import { ToastViewport } from './components/ToastViewport';
import { ErrorScreen, LoadingScreen } from './components/PageStates';
import { AppDetailPage } from './pages/AppDetailPage';
import { ComparePage } from './pages/ComparePage';
import { HomePage } from './pages/HomePage';
import { MePage } from './pages/MePage';
import { SearchPage } from './pages/SearchPage';
import { WatchlistPage } from './pages/WatchlistPage';
import { AppStoreProvider, useAppStore } from './state/AppStore';

function TabLayout() {
  return (
    <div className="tab-layout">
      <Outlet />
      <TabBar />
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

function DesktopAside() {
  const { catalog } = useAppStore();
  const apps = catalog?.services.length ?? 0;
  const plans = catalog?.services.reduce((sum, service) => sum + service.plans.length, 0) ?? 0;
  return (
    <aside className="desktop-aside" aria-label="关于会员雷达">
      <div className="desktop-aside__brand">
        <img src="./icons/icon-512.png" width={44} height={44} alt="" aria-hidden="true" />
        <span>会员雷达</span>
      </div>
      <div className="desktop-aside__eyebrow">
        <span className="desktop-aside__pulse" aria-hidden="true" />
        国产应用会员价格与关注清单
      </div>
      <h1 className="desktop-aside__title">
        国产会员的价格，
        <br />
        一页看清。
      </h1>
      <p className="desktop-aside__copy">
        从 AI 到视频、音乐、网盘与生活会员，把连续包月、年卡、学生价、家庭卡、TV 端和联合会员都摊开来看。
        关注你在意的方案，价格变化和到价提醒会集中出现。
      </p>
      <ul className="desktop-aside__features">
        <li>
          <Heart size={17} aria-hidden="true" />
          <span>
            <strong>关注清单</strong>
            记录方案价格与「较关注时」涨跌
          </span>
        </li>
        <li>
          <BellRing size={17} aria-hidden="true" />
          <span>
            <strong>到价提醒</strong>
            设定心理价位，达到时应用内提示
          </span>
        </li>
        <li>
          <ArrowLeftRight size={17} aria-hidden="true" />
          <span>
            <strong>同类比价</strong>
            按月均价格排出各赛道榜单
          </span>
        </li>
        <li>
          <Calculator size={17} aria-hidden="true" />
          <span>
            <strong>组合算账</strong>
            把想用的会员加在一起算年花费
          </span>
        </li>
      </ul>
      <div className="desktop-aside__stats">
        <div>
          <strong>{apps || '—'}</strong>
          <span>国产应用</span>
        </div>
        <div>
          <strong>{plans || '—'}</strong>
          <span>订阅方案</span>
        </div>
        <div>
          <strong>7</strong>
          <span>订阅类型</span>
        </div>
      </div>
      <div className="desktop-aside__note">
        <Smartphone size={15} aria-hidden="true" />
        <span>移动端 PWA · 可安装到手机桌面</span>
      </div>
      <div className="desktop-aside__hint">
        <ChartLine size={14} aria-hidden="true" />
        在右侧手机画布中体验；当前为 V0.1 预览版
      </div>
    </aside>
  );
}

function AppShell() {
  const { catalog, error, refreshCatalog, refreshing } = useAppStore();

  return (
    <div className="site">
      <DesktopAside />
      <div className="app-shell">
        {error && !catalog ? (
          <ErrorScreen message={error} onRetry={() => void refreshCatalog({ silent: false })} retrying={refreshing} />
        ) : !catalog ? (
          <LoadingScreen />
        ) : (
          <>
            <ScrollToTop />
            <Routes>
              <Route element={<TabLayout />}>
                <Route path="/" element={<HomePage />} />
                <Route path="/watchlist" element={<WatchlistPage />} />
                <Route path="/compare" element={<ComparePage />} />
                <Route path="/me" element={<MePage />} />
              </Route>
              <Route path="/app/:id" element={<AppDetailPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </>
        )}
        <TargetPriceSheet />
        <ToastViewport />
      </div>
    </div>
  );
}

export default function App() {
  return (
    <AppStoreProvider>
      <HashRouter>
        <AppShell />
      </HashRouter>
    </AppStoreProvider>
  );
}
