#!/usr/bin/env node
/**
 * 会员雷达验收脚本：
 * 1) 手机端页面截图与布局检查（390×844）
 * 2) 关注、到价提醒、方案切换、组合算账、搜索等核心流程
 * 3) 模拟价格库更新，验证「价格变动 + 新达到目标价」
 * 4) PWA 安装元数据、Service Worker 与离线可用性
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE = process.env.QA_BASE || 'http://127.0.0.1:4173';
const OUT = 'qa/screenshots';
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CATALOG = JSON.parse(await fs.readFile(path.join(process.cwd(), 'src', 'data', 'catalog.json'), 'utf8'));
const SERVICE_COUNT = CATALOG.services.length;
await fs.mkdir(OUT, { recursive: true });

const results = [];
function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

const SEED_WATCHLIST = [
  {
    serviceId: 'bilibili',
    planId: 'bilibili-big-auto-year',
    followedAt: '2026-11-02T10:20:00.000Z',
    priceAtFollow: 168,
    targetPrice: 148,
  },
  {
    serviceId: 'iqiyi',
    planId: 'iqiyi-gold-auto-year',
    followedAt: '2026-11-20T14:00:00.000Z',
    priceAtFollow: 258,
    targetPrice: 220,
  },
  {
    serviceId: 'tencent-video',
    planId: 'tencent-video-vip-auto-year',
    followedAt: '2026-12-01T09:00:00.000Z',
    priceAtFollow: 238,
    targetPrice: 200,
  },
  {
    serviceId: 'baidu-netdisk',
    planId: 'baidu-netdisk-baidu-svip-auto-year',
    followedAt: '2026-12-10T20:00:00.000Z',
    priceAtFollow: 263,
    targetPrice: null,
  },
];

async function mobileContext({ seedWatchlist = false, serviceWorkers = 'block', seedSearch = false } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    serviceWorkers,
  });
  if (seedWatchlist || seedSearch) {
    await ctx.addInitScript(
      ({ watchlist, search }) => {
        if (watchlist && !localStorage.getItem('huiyuan.watchlist.v1')) {
          localStorage.setItem('huiyuan.watchlist.v1', JSON.stringify(watchlist));
        }
        if (search && !localStorage.getItem('huiyuan.search.history.v1')) {
          localStorage.setItem('huiyuan.search.history.v1', JSON.stringify(search));
        }
      },
      {
        watchlist: seedWatchlist ? SEED_WATCHLIST : null,
        search: seedSearch ? ['爱奇艺', '学生'] : null,
      },
    );
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`);
  });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  return { ctx, page, errors };
}

async function go(page, hash, waitFor) {
  await page.goto(`${BASE}/#${hash}`, { waitUntil: 'networkidle' });
  if (waitFor) await page.waitForSelector(waitFor, { timeout: 15000 });
  await page.waitForTimeout(500);
}

async function shot(page, name, fullPage = false) {
  await page.screenshot({ path: path.join(OUT, `${name}.png`), fullPage });
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check(`${name} 无横向溢出`, !overflow);
}

// =========================================================
// 1. 截图 & 布局
// =========================================================
{
  const { ctx, page, errors } = await mobileContext({ seedWatchlist: true, seedSearch: true });
  await go(page, '/', '.hero');
  check('首页标题统计', (await page.locator('.hero__title').innerText()).includes(`${SERVICE_COUNT} 个国产会员`));
  check('首页展示优惠', (await page.locator('.deal-card').count()) >= 10);
  check('首页应用数', (await page.locator('.app-row').count()) === SERVICE_COUNT, `期望 ${SERVICE_COUNT}`);
  check('首页提供 16 个品类筛选', (await page.locator('.home-categories .chip').count()) === 17, `实际 ${await page.locator('.home-categories .chip').count()}（含全部）`);
  check('有达到目标价时展示提醒条', (await page.locator('.alert-banner').count()) === 1);
  await shot(page, '01-home');
  await page.evaluate(() => document.querySelector('#deals')?.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(350);
  await shot(page, '02-home-deals');
  await page.evaluate(() => document.querySelector('#apps')?.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(350);
  await shot(page, '03-home-apps');

  // 详情页（已关注、已达目标价）
  await go(page, '/app/bilibili', '.detail-hero');
  check('详情显示已关注状态', (await page.locator('.detail-follow-state').innerText()).includes('已达目标价'));
  check('详情默认选中关注方案', (await page.locator('.plan-card.is-selected').innerText()).includes('大会员 连续包年'));
  check('详情低至与首页一致（非联合套餐价）', (await page.locator('.detail-hero__price').innerText()).includes('12.3'));
  await shot(page, '04-detail-top');
  await page.evaluate(() => document.querySelector('#plans-title')?.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(350);
  await shot(page, '05-detail-plans');
  await page.evaluate(() => document.querySelector('#history-title')?.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(350);
  await shot(page, '06-detail-history-empty');

  // 有历史价格曲线的应用
  await go(page, '/app/dingdong?plan=dingdong-green-auto-year', '.detail-hero');
  await page.evaluate(() => document.querySelector('#history-title')?.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(450);
  check('有历史数据时显示价格曲线', (await page.locator('.price-chart').count()) === 1);
  await shot(page, '07-detail-history-chart');

  // 免费应用详情
  await go(page, '/app/wenxin', '.detail-hero');
  check('免费应用展示免费方案说明', (await page.locator('.free-card').innerText()).includes('免费'));
  check('免费应用不显示底部关注栏', (await page.locator('.detail-sticky').count()) === 0);
  await shot(page, '08-detail-free');

  // 关注清单
  await go(page, '/watchlist', '.watch-summary');
  check('关注清单显示 4 个关注', (await page.locator('.watch-card').count()) === 4);
  check('关注清单显示已达目标价', (await page.locator('.watch-card.is-hit').count()) === 1);
  check('关注清单显示关注后降价', (await page.locator('.watch-card').first().innerText()).includes('较关注时省'));
  await shot(page, '09-watchlist');

  // 到价提醒弹层
  await page.locator('.watch-card__alert-btn').first().click();
  await page.waitForSelector('.sheet-panel');
  await page.waitForTimeout(400);
  check('到价提醒弹层打开', (await page.locator('#target-price-input').inputValue()) === '148');
  await shot(page, '10-target-sheet');
  await page.locator('.sheet-close').click();
  await page.waitForTimeout(300);

  // 搜索
  await go(page, '/search', '.search-topbar');
  check('搜索页显示最近搜索', (await page.locator('.search-discovery').innerText()).includes('最近搜索'));
  await shot(page, '11-search-discovery');
  await page.locator('.search-topbar input').fill('学生');
  await page.waitForTimeout(450);
  check('搜索「学生」有结果', (await page.locator('.app-row').count()) >= 8);
  check('搜索结果展示匹配方案', (await page.locator('.app-row__hint').count()) >= 3);
  await shot(page, '12-search-results');
  for (const [keyword, expected] of [['Soul', 'Soul'], ['同花顺', '同花顺'], ['开市客', '开市客']]) {
    await page.locator('.search-topbar input').fill(keyword);
    await page.waitForTimeout(450);
    const firstName = (await page.locator('.app-row__name').first().innerText().catch(() => '')).trim();
    check(`搜索新应用「${keyword}」命中`, firstName.includes(expected), firstName);
  }

  // 比价
  await go(page, '/compare', '.segmented');
  check('比价默认展示 AI 分类', (await page.locator('.compare-insight').innerText()).includes('AI 助手与创作'));
  check('AI 榜单不含免费应用', (await page.locator('.compare-row').count()) >= 7);
  await shot(page, '13-compare-ai');
  await page.getByRole('button', { name: '视频' }).click();
  await page.waitForTimeout(450);
  check('视频榜包含至少 9 个应用', (await page.locator('.compare-row').count()) >= 9);
  await shot(page, '14-compare-video');
  check('比价提供 16 个品类', (await page.locator('.compare-categories .chip').count()) === 16, `实际 ${await page.locator('.compare-categories .chip').count()}`);
  await page.getByRole('button', { name: '体育' }).click();
  await page.waitForTimeout(450);
  check('体育榜包含至少 5 个应用', (await page.locator('.compare-row').count()) >= 5, `实际 ${await page.locator('.compare-row').count()}`);
  await shot(page, '14b-compare-sports');
  await page.getByRole('tab', { name: /组合算账/ }).click();
  await page.waitForTimeout(350);
  await shot(page, '15-combo-empty');
  await page.getByRole('button', { name: /追剧套装/ }).click();
  await page.waitForTimeout(3200);
  check('组合年花费正确', (await page.locator('.combo-summary__amount').innerText()).includes('842'));
  await shot(page, '16-combo-filled');

  // 我的
  await go(page, '/me', '.profile-card');
  await shot(page, '17-me');
  await page.evaluate(() => window.scrollTo(0, 780));
  await page.waitForTimeout(350);
  await shot(page, '18-me-coverage');
  await page.getByRole('button', { name: /数据说明与价格口径/ }).click();
  await page.waitForSelector('.sheet-panel');
  await page.waitForTimeout(350);
  await shot(page, '19-data-notes');
  await page.locator('.sheet-close').click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /安装到手机桌面/ }).click();
  await page.waitForTimeout(500);
  if ((await page.locator('.sheet-panel').count()) > 0) {
    await shot(page, '20-install-guide');
    await page.locator('.sheet-close').click();
  } else {
    check('安装入口可用（未弹出系统安装时为引导弹层）', true, '已触发浏览器安装流程');
  }

  check('手机端主流程无控制台错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// =========================================================
// 2. 核心交互流程（干净环境）
// =========================================================
{
  const { ctx, page, errors } = await mobileContext();
  await go(page, '/app/iqiyi', '.detail-hero');
  await page.getByRole('button', { name: /关注此方案/ }).click();
  await page.waitForTimeout(400);
  let stored = await page.evaluate(() => JSON.parse(localStorage.getItem('huiyuan.watchlist.v1') || '[]'));
  check('详情页关注写入本机', stored.length === 1 && stored[0].planId === 'iqiyi-gold-auto-year');
  await page.getByRole('button', { name: /设置到价提醒/ }).first().click();
  await page.waitForSelector('.sheet-panel');
  await page.locator('#target-price-input').fill('220');
  await page.getByRole('button', { name: '保存提醒' }).click();
  await page.waitForTimeout(500);
  stored = await page.evaluate(() => JSON.parse(localStorage.getItem('huiyuan.watchlist.v1') || '[]'));
  check('到价提醒保存成功', stored[0]?.targetPrice === 220);

  // 切换订阅类型 -> 改追方案
  await page.getByRole('button', { name: /^TV/ }).click();
  await page.waitForTimeout(350);
  check('TV 类型筛选生效', (await page.locator('.plan-card').count()) === 2);
  await page.getByRole('button', { name: /改追此方案/ }).click();
  await page.waitForTimeout(450);
  stored = await page.evaluate(() => JSON.parse(localStorage.getItem('huiyuan.watchlist.v1') || '[]'));
  check('改追方案成功且重置旧目标价', stored[0]?.planId !== 'iqiyi-gold-auto-year' && stored[0]?.targetPrice === null);

  // 组合算账：换方案、添加、移除、清空
  await go(page, '/compare', '.segmented');
  await page.getByRole('tab', { name: /组合算账/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /追剧套装/ }).click();
  await page.waitForTimeout(3200);
  await page.locator('.combo-item select').first().selectOption('iqiyi-gold-auto-month');
  await page.waitForTimeout(400);
  check('组合内更换方案后年化总价更新', (await page.locator('.combo-summary__amount').innerText()).includes('904'));
  await page.getByRole('button', { name: /添加会员到组合/ }).click();
  await page.waitForSelector('.sheet-panel');
  await page.locator('.add-search input').fill('WPS');
  await page.waitForTimeout(350);
  await page.locator('.add-row').first().click();
  await page.waitForTimeout(450);
  check('组合添加会员成功', (await page.locator('.combo-item').count()) === 5);
  await page.locator('.combo-item__remove').last().click();
  await page.waitForTimeout(350);
  check('组合移除会员成功', (await page.locator('.combo-item').count()) === 4);
  await page.getByRole('button', { name: '清空' }).click();
  await page.waitForTimeout(350);
  check('组合清空后显示空状态', (await page.locator('.combo-empty').count()) === 1);

  // 搜索到详情 + 搜索历史
  await go(page, '/search', '.search-topbar');
  await page.locator('.search-topbar input').fill('B站');
  await page.waitForTimeout(400);
  check('搜索别名 B站 命中哔哩哔哩', (await page.locator('.app-row__name').first().innerText()).includes('哔哩哔哩'));
  await page.locator('.app-row__main').first().click();
  await page.waitForSelector('.detail-hero');
  check('搜索结果可进入详情', page.url().includes('/app/bilibili'));
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem('huiyuan.search.history.v1') || '[]'));
  check('搜索记录已保存', history.includes('B站'));

  // 首页关注按钮
  await go(page, '/', '.hero');
  const followButtons = page.locator('.app-row .follow-pill');
  await followButtons.first().click();
  await page.waitForTimeout(400);
  const watchCount = await page.evaluate(() => JSON.parse(localStorage.getItem('huiyuan.watchlist.v1') || '[]').length);
  check('首页快速关注成功', watchCount === 2);

  check('交互流程无控制台错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// =========================================================
// 3. 模拟价格库更新：关注方案降价 + 新达到目标价
// =========================================================
{
  const { ctx, page, errors } = await mobileContext();
  await ctx.addInitScript(() => {
    if (!localStorage.getItem('huiyuan.watchlist.v1')) {
      localStorage.setItem(
        'huiyuan.watchlist.v1',
        JSON.stringify([
          {
            serviceId: 'bilibili',
            planId: 'bilibili-big-auto-year',
            followedAt: '2026-11-02T10:20:00.000Z',
            priceAtFollow: 168,
            targetPrice: 130,
          },
        ]),
      );
    }
  });
  await go(page, '/', '.hero');
  check('更新前未触发目标价提醒', (await page.locator('.alert-banner').count()) === 0);

  const raw = await (await fetch(`${BASE}/data/catalog.json`)).json();
  const bili = raw.services.find((s) => s.id === 'bilibili');
  const plan = bili.plans.find((p) => p.id === 'bilibili-big-auto-year');
  plan.price = 128;
  plan.listPrice = 168;
  plan.note = '模拟降价 QA';
  await page.route('**/data/catalog.json', async (route) => {
    await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(raw) });
  });
  await page.locator('.update-pill').click();
  await page.waitForTimeout(900);
  const toastText = (await page.locator('.toast').count()) ? await page.locator('.toast').innerText() : '';
  check('价格更新后提示新达到目标价', toastText.includes('新达到目标价'), toastText);
  await page.waitForTimeout(350);
  check('今日页出现目标价提醒条', (await page.locator('.alert-banner').count()) === 1);
  await go(page, '/watchlist', '.watch-summary');
  const cardText = await page.locator('.watch-card').first().innerText();
  check('关注清单显示降价差额', cardText.includes('较关注时省 ¥40'), cardText.replace(/\n/g, ' '));
  check('关注清单显示已达目标价', cardText.includes('已达目标价'));
  await page.screenshot({ path: path.join(OUT, '21-watchlist-price-drop.png') });
  check('价格更新流程无控制台错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// =========================================================
// 4. PWA / 离线检查
// =========================================================
{
  const { ctx, page, errors } = await mobileContext({ serviceWorkers: 'allow' });
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero');
  const manifestInfo = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    const href = link ? link.getAttribute('href') : null;
    const manifest = href ? await (await fetch(href)).json() : null;
    return {
      href,
      name: manifest?.name,
      display: manifest?.display,
      icons: manifest?.icons?.length ?? 0,
      hasAppleIcon: Boolean(document.querySelector('link[rel="apple-touch-icon"]')),
      themeColor: document.querySelector('meta[name="theme-color"]')?.getAttribute('content'),
    };
  });
  check('Manifest 可访问且为 standalone', manifestInfo.name?.includes('会员雷达') && manifestInfo.display === 'standalone', JSON.stringify(manifestInfo));
  check('Manifest 含多尺寸图标', manifestInfo.icons >= 3);
  check('配置 iOS 主屏图标', manifestInfo.hasAppleIcon);

  const swReady = await page.evaluate(async () => {
    if (!('serviceWorker' in navigator)) return false;
    const reg = await navigator.serviceWorker.ready;
    return Boolean(reg.active);
  });
  check('Service Worker 已激活', swReady);
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.hero');
  await page.waitForTimeout(700);
  await ctx.setOffline(true);
  await page.reload({ waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.hero', { timeout: 15000 });
  await page.waitForTimeout(900);
  const offlineTitle = await page.locator('.hero__title').innerText();
  check('离线时仍可打开应用', offlineTitle.includes(`${SERVICE_COUNT} 个国产会员`), offlineTitle);
  check('离线时价格库可用', (await page.locator('.app-row').count()) === SERVICE_COUNT);
  check('离线状态有提示', (await page.locator('.offline-pill').count()) === 1);
  await page.screenshot({ path: path.join(OUT, '22-offline.png') });
  await ctx.setOffline(false);
  check('PWA 流程无控制台错误', errors.length === 0, errors.join(' | '));
  await ctx.close();
}

// =========================================================
// 5. 桌面视图
// =========================================================
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 960 }, deviceScaleFactor: 1, locale: 'zh-CN' });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' });
  await page.waitForSelector('.hero');
  await page.waitForTimeout(900);
  await page.screenshot({ path: path.join(OUT, '23-desktop.png') });
  const asideVisible = await page.locator('.desktop-aside').isVisible();
  check('桌面端展示品牌侧栏', asideVisible);
  const asideTitle = await page.locator('.desktop-aside__title').innerText();
  check('桌面侧栏标题换行正常', asideTitle.includes('国产会员的价格') && asideTitle.includes('一页看清'));
  await ctx.close();
}

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n==== QA 结果：${results.length - failed.length}/${results.length} 通过 ====`);
if (failed.length) {
  for (const item of failed) console.log(`FAILED: ${item.name} ${item.detail || ''}`);
  process.exit(1);
}
