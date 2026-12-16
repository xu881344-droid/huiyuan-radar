import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bell,
  BellRing,
  Check,
  ChevronRight,
  Download,
  Heart,
  Info,
  Plus,
  RefreshCw,
  Share2,
  ShieldCheck,
  Smartphone,
  WifiOff,
} from 'lucide-react';
import { AppIcon } from '../components/AppIcon';
import { BrandMark, RadarOrnament } from '../components/Brand';
import { PageTopBar } from '../components/PageTopBar';
import { Sheet } from '../components/Sheet';
import {
  CATEGORIES,
  DATA_DISCLAIMER,
  KIND_META,
  KIND_ORDER,
  getCategoryMeta,
} from '../data/editorial';
import { formatMonthDayTime, money, moneyWhole, planPriceText } from '../lib/format';
import {
  buildWatchItems,
  getCatalogStats,
} from '../lib/selectors';
import { useAppStore } from '../state/AppStore';

function isStandalone(): boolean {
  try {
    return (
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true
    );
  } catch {
    return false;
  }
}

export function MePage() {
  const {
    catalog,
    watchlist,
    refreshing,
    isOffline,
    liveMode,
    liveServer,
    lastLiveSyncAt,
    refreshCatalog,
    openTargetSheet,
    installEvent,
    promptInstall,
    showToast,
  } = useAppStore();
  const [notesOpen, setNotesOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const icpNumber = (import.meta.env.VITE_ICP_NUMBER as string | undefined)?.trim();
  const privacyUrl = (import.meta.env.VITE_PRIVACY_URL as string | undefined)?.trim();
  const supportUrl = (import.meta.env.VITE_SUPPORT_URL as string | undefined)?.trim();

  const items = useMemo(() => buildWatchItems(catalog, watchlist), [catalog, watchlist]);
  const stats = useMemo(() => getCatalogStats(catalog), [catalog]);
  const alerts = items.filter((item) => item.entry.targetPrice != null);
  const hitCount = items.filter((item) => item.targetReached).length;
  const annualTotal = items.reduce((sum, item) => sum + item.annualized, 0);
  const maxCategory = Math.max(1, ...Object.values(stats.categories).map((entry) => entry.apps));
  const activeKinds = KIND_ORDER.filter((kind) => stats.kinds[kind].plans > 0);
  const liveCoverage = catalog?.meta.liveCoverage;

  const handleRefresh = () => {
    void refreshCatalog({ silent: false });
  };

  const handleInstall = async () => {
    if (isStandalone()) {
      showToast('你已经在桌面模式运行会员雷达了', 'success');
      return;
    }
    const result = await promptInstall();
    if (result === 'accepted') {
      showToast('已添加到桌面', 'success');
      setInstallOpen(false);
    } else if (result === 'dismissed') {
      showToast('已取消安装');
    } else {
      setInstallOpen(true);
    }
  };

  return (
    <div className="page tab-page me-page">
      <PageTopBar />

      <div className="page-heading">
        <div>
          <div className="page-eyebrow">MY RADAR</div>
          <h1 className="page-title">我的</h1>
          <p className="page-subtitle">价格观察台、提醒与数据说明</p>
        </div>
        <span className="version-chip">V0.3</span>
      </div>

      <section className="profile-card" aria-label="我的价格观察">
        <RadarOrnament className="profile-card__radar" />
        <div className="profile-card__head">
          <span className="profile-card__avatar">
            <img src="./icons/icon-192.png" width={40} height={40} alt="" aria-hidden="true" />
          </span>
          <div>
            <div className="profile-card__name">价格观察员</div>
            <div className="profile-card__meta">
              {items.length > 0 ? `已关注 ${items.length} 个会员 · 年化约 ${moneyWhole(annualTotal)}` : '还没有关注任何会员'}
            </div>
          </div>
        </div>
        <div className="profile-card__stats">
          <div>
            <strong>{items.length}</strong>
            <span>关注会员</span>
          </div>
          <div>
            <strong>{alerts.length}</strong>
            <span>到价提醒</span>
          </div>
          <div>
            <strong className={hitCount > 0 ? 'is-hit' : ''}>{hitCount}</strong>
            <span>已达目标价</span>
          </div>
        </div>
        {items.length === 0 ? (
          <Link to="/" className="btn btn--lime profile-card__cta">
            去发现第一个会员 <ArrowRight size={15} aria-hidden="true" />
          </Link>
        ) : (
          <Link to="/watchlist" className="btn btn--lime profile-card__cta">
            管理关注清单 <ArrowRight size={15} aria-hidden="true" />
          </Link>
        )}
      </section>

      <section className="section" aria-labelledby="alerts-title">
        <div className="section-head">
          <div>
            <h2 className="section-title" id="alerts-title">
              到价提醒
              {alerts.length > 0 && <span className="section-count">{alerts.length}</span>}
            </h2>
            <p className="section-sub">达到目标价时，会在应用内优先提示</p>
          </div>
          {items.length > 0 && (
            <Link to="/watchlist" className="section-link">
              关注清单 <ArrowRight size={14} aria-hidden="true" />
            </Link>
          )}
        </div>

        {alerts.length === 0 ? (
          <div className="reminder-empty">
            <span className="reminder-empty__icon">
              <Bell size={20} aria-hidden="true" />
            </span>
            <div>
              <strong>还没有设置到价提醒</strong>
              <p>在关注清单里点「设置到价提醒」，填一个心理价位，达到时这里会亮起来。</p>
            </div>
            <Link to="/watchlist" className="btn btn--soft btn--sm">
              去关注清单
            </Link>
          </div>
        ) : (
          <div className="reminder-list">
            {alerts.map(({ service, plan, entry, targetReached }) => (
              <button
                key={service.id}
                type="button"
                className={`reminder-row ${targetReached ? 'is-hit' : ''}`}
                onClick={() => openTargetSheet(service.id, plan.id)}
              >
                <AppIcon service={service} size={44} />
                <span className="reminder-row__info">
                  <span className="reminder-row__name">
                    {service.name}
                    <span className="reminder-row__plan">{plan.name}</span>
                  </span>
                  <span className="reminder-row__prices">
                    目标价 {money(entry.targetPrice ?? 0)} · 当前 {planPriceText(plan)}
                  </span>
                </span>
                <span className={`reminder-row__status ${targetReached ? 'is-hit' : ''}`}>
                  {targetReached ? (
                    <>
                      <BellRing size={13} aria-hidden="true" /> 已达目标价
                    </>
                  ) : (
                    <>还差 {money(plan.price - (entry.targetPrice ?? 0))}</>
                  )}
                </span>
                <ChevronRight size={15} className="reminder-row__chevron" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="section" aria-labelledby="coverage-title">
        <div className="section-head">
          <div>
            <h2 className="section-title" id="coverage-title">
              价格库覆盖
            </h2>
            <p className="section-sub">
              最近更新 {formatMonthDayTime(catalog?.meta.updatedAt)}
              {catalog?.meta.liveUpdatedAt ? ' · 自动核验' : ''}
              {liveServer ? ` · 每 ${liveServer.intervalMinutes ?? 30} 分钟自动检查` : ''}
              {isOffline ? ' · 离线缓存' : ''}
            </p>
          </div>
          <button
            type="button"
            className="btn btn--soft btn--sm refresh-btn"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? 'spin' : undefined} aria-hidden="true" />
            {refreshing ? '更新中' : '刷新价格库'}
          </button>
        </div>

        <div className="coverage-card">
          <div className="coverage-stats">
            <div>
              <strong>{stats.apps}</strong>
              <span>国产应用</span>
            </div>
            <div>
              <strong>{stats.plans}</strong>
              <span>订阅方案</span>
            </div>
            <div>
              <strong>{stats.categories ? Object.values(stats.categories).filter((c) => c.apps > 0).length : 0}</strong>
              <span>应用分类</span>
            </div>
            <div>
              <strong>{activeKinds.length}</strong>
              <span>订阅类型</span>
            </div>
          </div>

          {liveCoverage ? (
            <div className="coverage-live">
              <p>
                <strong>App Store 渠道自动核验：</strong>
                {liveCoverage.appStoreMatchedPlans ?? 0}/{liveCoverage.appStoreEligiblePlans ?? 0} 个方案
                {liveCoverage.appStoreChangedPlans ? `（最近变更 ${liveCoverage.appStoreChangedPlans} 个）` : ''}；
                {liveCoverage.manuallyReviewedPlans ?? 0} 个官网/活动价方案由人工复核。
              </p>
              <p>
                {liveServer
                  ? `实时服务已连接（${liveMode === 'sse' ? 'SSE 即时同步' : '轮询同步'}）${
                      liveServer.nextRefreshAt ? `，下次自动检查 ${formatMonthDayTime(liveServer.nextRefreshAt)}` : ''
                    }。`
                  : '当前为静态数据源；连接实时服务或部署 live-server 后可自动核验。'}
                {lastLiveSyncAt ? ` 客户端最近同步 ${formatMonthDayTime(lastLiveSyncAt)}。` : ''}
              </p>
            </div>
          ) : (
            <p className="coverage-hint">
              当前为人工核验基线；连接实时服务后会自动核验 App Store 渠道价格。
              {liveServer ? ' 实时服务已连接，等待首次自动核验。' : ''}
            </p>
          )}

          <div className="coverage-block">
            <div className="coverage-block__title">分类覆盖</div>
            <div className="coverage-bars">
              {CATEGORIES.filter((item) => item.id !== 'all').map((meta) => {
                const count = stats.categories[meta.id as keyof typeof stats.categories]?.apps ?? 0;
                return (
                  <div key={meta.id} className="coverage-bar-row">
                    <span className="coverage-bar-row__label">
                      <meta.icon size={14} style={{ color: meta.color }} aria-hidden="true" />
                      {meta.label}
                    </span>
                    <span className="coverage-bar-row__track">
                      <span
                        style={{
                          width: `${Math.max(4, (count / maxCategory) * 100)}%`,
                          background: meta.color,
                        }}
                      />
                    </span>
                    <span className="coverage-bar-row__count">{count}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="coverage-block">
            <div className="coverage-block__title">订阅类型覆盖</div>
            <div className="coverage-kinds">
              {activeKinds.map((kind) => {
                const meta = KIND_META[kind];
                return (
                  <span key={kind} className="coverage-kind">
                    <span className="coverage-kind__icon" style={{ color: meta.color, background: meta.soft }}>
                      <meta.icon size={14} aria-hidden="true" />
                    </span>
                    {meta.fullLabel}
                    <strong>{stats.kinds[kind].plans}</strong>
                  </span>
                );
              })}
            </div>
            <p className="coverage-hint">
              已覆盖个人连续订阅、单次卡、学生优惠、家庭共享、TV 大屏、联合会员与新人专享等形态；详情页可逐项查看。
            </p>
          </div>

          {isOffline && (
            <div className="offline-note">
              <WifiOff size={15} aria-hidden="true" />
              当前网络不可用，显示的是上次缓存的价格；恢复网络后点「刷新价格库」即可更新。
            </div>
          )}
        </div>
      </section>

      <section className="section" aria-labelledby="settings-title">
        <div className="section-head">
          <div>
            <h2 className="section-title" id="settings-title">
              数据与设置
            </h2>
          </div>
        </div>
        <div className="settings-card">
          <button type="button" className="settings-row" onClick={() => setNotesOpen(true)}>
            <span className="settings-row__icon">
              <Info size={17} aria-hidden="true" />
            </span>
            <span className="settings-row__text">
              <strong>数据说明与价格口径</strong>
              <small>来源、更新方式、提醒能力与免责声明</small>
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          <button type="button" className="settings-row" onClick={() => void handleInstall()}>
            <span className="settings-row__icon">
              <Download size={17} aria-hidden="true" />
            </span>
            <span className="settings-row__text">
              <strong>安装到手机桌面</strong>
              <small>{isStandalone() ? '已在桌面模式运行' : '像 App 一样全屏打开，支持离线浏览'}</small>
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </button>
          <Link to="/watchlist" className="settings-row">
            <span className="settings-row__icon">
              <Heart size={17} aria-hidden="true" />
            </span>
            <span className="settings-row__text">
              <strong>我的关注与目标价</strong>
              <small>关注数据只保存在本机浏览器</small>
            </span>
            <ChevronRight size={16} aria-hidden="true" />
          </Link>
        </div>
      </section>

      <footer className="me-footer">
        <BrandMark link={false} size={26} />
        <p className="me-footer__tag">国产应用会员价格与关注清单</p>
        <p className="me-footer__meta">V0.3 · 价格库 {stats.apps} 个应用 / {stats.plans} 个方案</p>
        <p className="me-footer__legal">
          应用名称与图标来自各官方渠道及公开 App Store 信息，版权归各自开发者所有。本应用仅用于价格信息展示，不构成购买建议。
        </p>
        <p className="me-footer__legal">{DATA_DISCLAIMER}</p>
        {(icpNumber || privacyUrl || supportUrl) && (
          <p className="me-footer__legal me-footer__legal--links">
            {icpNumber && (
              <span>
                APP备案号：
                <a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer">
                  {icpNumber}
                </a>
              </span>
            )}
            {icpNumber && (privacyUrl || supportUrl) && <span> · </span>}
            {privacyUrl && (
              <a href={privacyUrl} target="_blank" rel="noreferrer">
                隐私政策
              </a>
            )}
            {privacyUrl && supportUrl && <span> · </span>}
            {supportUrl && (
              <a href={supportUrl} target="_blank" rel="noreferrer">
                帮助与支持
              </a>
            )}
          </p>
        )}
      </footer>

      <Sheet
        open={notesOpen}
        onClose={() => setNotesOpen(false)}
        eyebrow="DATA NOTES"
        title="数据说明与价格口径"
        footer={
          <div className="sheet-actions">
            <button type="button" className="btn btn--primary btn--grow" onClick={() => setNotesOpen(false)}>
              知道了
            </button>
          </div>
        }
      >
        <div className="notes">
          <div className="notes__block">
            <h3>价格从哪里来</h3>
            <p>
              价格来自各应用官方会员/价格页面、中国区 App Store 官方内购项目及公开活动页面。每个应用详情页都列出参考来源与最后核验日期。
            </p>
          </div>
          <div className="notes__block">
            <h3>我们怎么标注不同订阅</h3>
            <ul>
              <li>
                <strong>个人订阅</strong>：连续包月、连续包季、连续包年，以及单次购买的月卡/季卡/年卡。
              </li>
              <li>
                <strong>学生优惠、家庭共享、TV 大屏、联合会员、新人专享</strong>：在方案中用独立标签标注，可在详情页和比价页按类型筛选。
              </li>
              <li>
                <strong>价格口径</strong>：当前公开售价为 <code>price</code>，官方划线价/原价为 <code>listPrice</code>；首月优惠通常写在方案说明里，不当作常规价。
              </li>
              <li>
                <strong>自动续费</strong>：连续包月/包季/包年默认自动续费；月卡/季卡/年卡为单次购买。请留意续费提醒。
              </li>
            </ul>
          </div>
          <div className="notes__block">
            <h3>更新方式与实时性</h3>
            <p>
              当前版本采用<strong>「自动核验 + 人工复核」</strong>：App Store 渠道方案由本地实时服务定时向中国区 App Store 官方内购接口核验（默认每 30 分钟），客户端通过 SSE 或轮询自动同步；打开应用、回到前台或手动点击「刷新价格库」也会立即拉取。
              {liveServer
                ? ` 当前实时服务已连接（${liveMode === 'sse' ? 'SSE 即时同步' : '轮询同步'}），每 ${liveServer.intervalMinutes ?? 30} 分钟自动检查。`
                : ' 当前为静态数据源；连接实时服务或部署 live-server 后可自动核验。'}
              {liveCoverage
                ? ` 最近自动核验覆盖：App Store 渠道 ${liveCoverage.appStoreMatchedPlans ?? 0}/${liveCoverage.appStoreEligiblePlans ?? 0} 个方案。`
                : ''}
            </p>
            <p>
              官网活动价、学生/联合/首月优惠等需要登录或人工确认的价格仍由人工复核，可能略有滞后；每个应用的详情页都标注来源与最后核验日期。系统级推送尚未接入：当前到价提醒仅在应用内生效，应用关闭时不会弹出系统通知。关注后本地会自动记录价格快照，并在清单里显示「较关注时」的涨跌与到价状态。
            </p>
          </div>
          <div className="notes__block">
            <h3>到价提醒怎么算</h3>
            <p>
              目标价针对所选方案的<strong>实际支付价</strong>（例如年卡 ¥148），不是折算月均。当前价 ≤ 目标价时即标记为「已达目标价」，并出现在关注清单与「我的」提醒列表中。目标价保存在本机浏览器，不上传服务器。
            </p>
          </div>
          <div className="notes__block">
            <h3>图标与免责声明</h3>
            <p>
              应用名称、图标与商标来自公开 App Store 信息，版权归各自开发者所有；仅用于识别与信息展示。会员价格、权益、设备限制与活动规则可能随时调整，最终以官方结算页为准。
            </p>
          </div>
          <div className="notes__meta">
            <ShieldCheck size={15} aria-hidden="true" />
            本机数据：关注、目标价、价格记录、组合与搜索结果均仅保存在当前浏览器。
          </div>
        </div>
      </Sheet>

      <Sheet
        open={installOpen}
        onClose={() => setInstallOpen(false)}
        eyebrow="ADD TO HOME SCREEN"
        title="把会员雷达放到桌面"
        footer={
          <div className="sheet-actions">
            <button type="button" className="btn btn--primary btn--grow" onClick={() => setInstallOpen(false)}>
              完成
            </button>
          </div>
        }
      >
        <div className="install-guide">
          <div className="install-guide__hero">
            <img src="./icons/icon-192.png" width={64} height={64} alt="" aria-hidden="true" />
            <div>
              <strong>像 App 一样使用</strong>
              <p>安装后会以全屏独立窗口打开，并可离线查看上次加载的价格库。</p>
            </div>
          </div>
          <div className="install-guide__step">
            <span className="install-guide__platform">
              <Smartphone size={17} aria-hidden="true" /> iPhone / iPad（Safari）
            </span>
            <ol>
              <li>
                点击浏览器底部 <Share2 size={14} aria-hidden="true" /> <strong>分享</strong> 按钮
              </li>
              <li>在菜单中选择「添加到主屏幕」</li>
              <li>确认名称后点击「添加」</li>
            </ol>
          </div>
          <div className="install-guide__step">
            <span className="install-guide__platform">
              <Smartphone size={17} aria-hidden="true" /> Android（Chrome / Edge）
            </span>
            <ol>
              <li>点击浏览器右上角「⋮」菜单</li>
              <li>选择「安装应用」或「添加到主屏幕」</li>
              <li>确认安装即可</li>
            </ol>
          </div>
          <div className="install-guide__tip">
            <Check size={14} aria-hidden="true" />
            若浏览器没有出现安装入口，可先刷新页面，或确认当前是通过 HTTPS / 本地地址访问。
          </div>
          <p className="install-guide__note">
            提示：当前预览地址如果是电脑本地地址，手机需要访问同一局域网地址才能安装；部署到 HTTPS 域名后即可直接添加到桌面。
          </p>
        </div>
      </Sheet>
    </div>
  );
}
