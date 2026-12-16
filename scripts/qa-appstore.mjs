#!/usr/bin/env node
/**
 * App Store 交付自检：
 * - 安全模式产物：无第三方图标、无外链按钮、无 WebP、无 Service Worker
 * - iOS 工程：AppIcon/Splash、Info.plist、版本、设备、Web 资源同步
 * - App Store 截图尺寸（6.9/6.7/6.5）
 * - 法务页面与 legal.config.json 完整度（区分技术检查与提交前人工项）
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import sharp from 'sharp';
import { chromium } from 'playwright-core';

const ROOT = process.cwd();
const results = [];
const blockers = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: Boolean(ok), detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}
function blocker(name, detail = '') {
  blockers.push({ name, detail });
  console.log(`TODO ${name}${detail ? ` — ${detail}` : ''}`);
}
async function exists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}
async function walk(dir, base = dir) {
  const out = [];
  for (const entry of await fs.readdir(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...(await walk(full, base)));
    else out.push(path.relative(base, full).replaceAll('\\', '/'));
  }
  return out;
}
async function hash(file) {
  return crypto.createHash('sha256').update(await fs.readFile(file)).digest('hex');
}

const DIST = path.join(ROOT, 'dist-appstore');
const BASELINE = JSON.parse(await fs.readFile(path.join(ROOT, 'src', 'data', 'catalog.json'), 'utf8'));
const EXPECTED_SERVICES = BASELINE.services.length;
const EXPECTED_PLANS = BASELINE.services.reduce((n, s) => n + (s.plans?.length || 0), 0);
const IOS_PUBLIC = path.join(ROOT, 'ios', 'App', 'App', 'public');
const LEGAL = path.join(ROOT, 'public', 'legal');
const SHOTS_SAFE = path.join(ROOT, 'app-store-assets', 'screenshots-safe');
const SHOTS_NORMAL = path.join(ROOT, 'app-store-assets', 'screenshots');

// 1) 安全模式构建
check('dist-appstore 存在', await exists(path.join(DIST, 'index.html')));
check('安全包已移除第三方图标目录', !(await exists(path.join(DIST, 'icons', 'apps'))));
const distFiles = await walk(DIST);
check('安全包无 WebP 第三方图标', !distFiles.some((f) => f.endsWith('.webp')));
check('安全包无 Service Worker', !(await exists(path.join(DIST, 'sw.js'))) && !(await exists(path.join(DIST, 'manifest.webmanifest'))));
const catalog = JSON.parse(await fs.readFile(path.join(DIST, 'data', 'catalog.json'), 'utf8'));
const planCount = catalog.services.reduce((n, s) => n + (s.plans?.length || 0), 0);
check(`安全包价格库完整（与基线一致：${EXPECTED_SERVICES} 应用 / ${EXPECTED_PLANS} 方案）`, catalog.services.length === EXPECTED_SERVICES && planCount === EXPECTED_PLANS, `${catalog.services.length} / ${planCount}`);
check('应用覆盖达到扩充目标（≥ 90 个应用）', catalog.services.length >= 200, `${catalog.services.length} 个应用`);
check('价格库已清除第三方图标字段', catalog.services.every((s) => !s.icon && !s.iconSource && !s.appStoreArtist));
check('安全包含法务页面', (await exists(path.join(DIST, 'legal', 'privacy.html'))) && (await exists(path.join(DIST, 'legal', 'support.html'))));

// 2) iOS 工程
check('iOS 已同步安全包 index', await exists(path.join(IOS_PUBLIC, 'index.html')));
const iosFiles = await walk(IOS_PUBLIC);
check('iOS 包无第三方图标（无 icons/apps、无 webp）', !iosFiles.some((f) => f.startsWith('icons/apps/') || f.endsWith('.webp')));
check('iOS 包无 Service Worker', !(await exists(path.join(IOS_PUBLIC, 'sw.js'))));
check('iOS 包已同步法务页面', await exists(path.join(IOS_PUBLIC, 'legal', 'privacy.html')));
const distSizes = new Map();
for (const rel of ['index.html', 'data/catalog.json', 'legal/privacy.html']) {
  distSizes.set(rel, await hash(path.join(DIST, rel)));
}
for (const rel of ['index.html', 'data/catalog.json', 'legal/privacy.html']) {
  check(`iOS 与 dist-appstore 一致：${rel}`, (await hash(path.join(IOS_PUBLIC, rel))) === distSizes.get(rel));
}
const iconPath = path.join(ROOT, 'ios', 'App', 'App', 'Assets.xcassets', 'AppIcon.appiconset', 'AppIcon-512@2x.png');
const iconMeta = await sharp(iconPath).metadata();
check('iOS AppIcon 为 1024×1024 无透明通道', iconMeta.width === 1024 && iconMeta.height === 1024 && !iconMeta.hasAlpha, `${iconMeta.width}×${iconMeta.height}, hasAlpha=${iconMeta.hasAlpha}`);
const splashMeta = await sharp(path.join(ROOT, 'ios', 'App', 'App', 'Assets.xcassets', 'Splash.imageset', 'splash-2732x2732.png')).metadata();
check('iOS Splash 为 2732×2732', splashMeta.width === 2732 && splashMeta.height === 2732);
const plist = await fs.readFile(path.join(ROOT, 'ios', 'App', 'App', 'Info.plist'), 'utf8');
check('Info.plist 显示名为 会员雷达', /<key>CFBundleDisplayName<\/key>\s*<string>会员雷达<\/string>/.test(plist));
check('Info.plist 声明标准加密豁免', /<key>ITSAppUsesNonExemptEncryption<\/key>\s*<false\/>/.test(plist));
check('Info.plist 只支持竖屏（iPhone）', (plist.match(/UIInterfaceOrientationPortrait/g) || []).length >= 1 && !/UIInterfaceOrientationLandscape/.test(plist));
const pbx = await fs.readFile(path.join(ROOT, 'ios', 'App', 'App.xcodeproj', 'project.pbxproj'), 'utf8');
check('iOS Bundle ID 为 com.huiyuan.radar', pbx.includes('PRODUCT_BUNDLE_IDENTIFIER = com.huiyuan.radar;'));
check('iOS 仅 iPhone（TARGETED_DEVICE_FAMILY = 1）', pbx.includes('TARGETED_DEVICE_FAMILY = 1;'));
check('iOS 版本 0.3.0', pbx.includes('MARKETING_VERSION = 0.3.0;'));
check('iOS 最低系统 16.0', pbx.includes('IPHONEOS_DEPLOYMENT_TARGET = 16.0;'));

// 3) App Store 截图
const shotSpecs = [
  { dir: 'iphone-6.9', width: 1320, height: 2868 },
  { dir: 'iphone-6.7', width: 1290, height: 2796 },
  { dir: 'iphone-6.5', width: 1242, height: 2688 },
];
for (const spec of shotSpecs) {
  const target = path.join(SHOTS_SAFE, spec.dir);
  const files = (await exists(target)) ? (await fs.readdir(target)).filter((f) => f.endsWith('.png')).sort() : [];
  check(`安全版截图 ${spec.dir} 共 6 张`, files.length === 6, files.join(', '));
  if (files.length) {
    const meta = await sharp(path.join(target, files[0])).metadata();
    check(`安全版截图 ${spec.dir} 尺寸 ${spec.width}×${spec.height}`, meta.width === spec.width && meta.height === spec.height, `${meta.width}×${meta.height}`);
  }
  const normalDir = path.join(SHOTS_NORMAL, spec.dir);
  const normalFiles = (await exists(normalDir)) ? (await fs.readdir(normalDir)).filter((f) => f.endsWith('.png')) : [];
  check(`普通版截图 ${spec.dir} 保留（备用）`, normalFiles.length === 6);
}

// 3b) 带营销标题的 6.9" 截图
const captionedDir = path.join(ROOT, 'app-store-assets', 'screenshots-captioned');
const captionedFiles = (await exists(captionedDir)) ? (await fs.readdir(captionedDir)).filter((f) => f.endsWith('.png')).sort() : [];
check('带标题截图 6.9" 共 6 张', captionedFiles.length === 6, captionedFiles.join(', '));
if (captionedFiles.length) {
  const meta = await sharp(path.join(captionedDir, captionedFiles[0])).metadata();
  check('带标题截图尺寸 1320×2868', meta.width === 1320 && meta.height === 2868, `${meta.width}×${meta.height}`);
}

// 4) 安全版运行时（需要 4180 服务）
try {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    headless: true,
  });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN', serviceWorkers: 'block' });
  const page = await ctx.newPage();
  const iconRequests = [];
  page.on('request', (request) => {
    if (/icons\/apps\/|\.webp($|\?)/.test(request.url())) iconRequests.push(request.url());
  });
  await page.goto('http://127.0.0.1:4180/#/app/bilibili?plan=bilibili-big-auto-year', { waitUntil: 'networkidle', timeout: 20000 });
  await page.waitForSelector('.detail-hero');
  await page.waitForTimeout(350);
  const runtime = await page.evaluate(() => ({
    externalButtons: document.querySelectorAll('.source-actions a').length,
    sourceAnchors: document.querySelectorAll('.source-list a').length,
    sourceItems: document.querySelectorAll('.source-item').length,
    iconImgs: [...document.querySelectorAll('.app-icon')].filter((el) => el.tagName === 'IMG').length,
    fallbacks: document.querySelectorAll('.app-icon--fallback').length,
    hasBuyWord: /去购买|立即购买|立即开通/.test(document.body.innerText),
  }));
  check('安全版详情无外链按钮/来源锚点', runtime.externalButtons === 0 && runtime.sourceAnchors === 0, JSON.stringify(runtime));
  check('安全版详情保留文字来源', runtime.sourceItems > 0);
  check('安全版不请求第三方图标/WebP', iconRequests.length === 0, iconRequests.slice(0, 2).join(', '));
  check('安全版使用自有单字图标', runtime.iconImgs === 0 && runtime.fallbacks > 0);
  check('安全版无购买/开通文案', !runtime.hasBuyWord);
  await browser.close();
} catch (err) {
  check('安全版运行时检查（需 4180 服务）', false, String(err).slice(0, 120));
}

// 5) 法务配置与提交阻塞项
const legalConfig = JSON.parse(await fs.readFile(path.join(ROOT, 'legal.config.json'), 'utf8'));
for (const rel of ['privacy.html', 'terms.html', 'support.html', 'index.html']) {
  check(`public/legal/${rel} 存在`, await exists(path.join(LEGAL, rel)));
}
const privacyHtml = await fs.readFile(path.join(LEGAL, 'privacy.html'), 'utf8');
check('法务页无“上架草稿”字样', !/上架草稿|上架前草稿/.test(privacyHtml));
check('法务页有备案号链接', privacyHtml.includes('https://beian.miit.gov.cn/') || legalConfig.icp === '');
if (!legalConfig.operator) blocker('填写 legal.config.json → operator（运营主体）');
if (!legalConfig.email) blocker('填写 legal.config.json → email（可用支持邮箱）');
if (!legalConfig.icp) blocker('完成工信部 APP 备案 → 填写 legal.config.json → icp');
if (!legalConfig.privacyUrl) blocker('部署法务页后填写 privacyUrl（HTTPS）并填入 App Store Connect');
if (!legalConfig.supportUrl) blocker('部署支持页后填写 supportUrl（HTTPS）并填入 App Store Connect');
if (/【[^】]*】/.test(privacyHtml)) blocker('重新运行 pnpm legal:build，确保法务页无【待填写】占位符');
blocker('注册 Apple Developer Program（个人/公司）并创建 App Store Connect 记录');
blocker('准备 macOS/Xcode 或 Xcode Cloud/CI，Archive 并上传 TestFlight');
blocker('完成 App Store 隐私标签、年龄分级、出口合规、截图与审核备注填写');
blocker('确认最终采用安全包（自有单字图标、无外链）提交；安全包已生成并通过技术自检');
blocker('App Review 前复核价格数据快照日期与商店文案中的“非实时”口径');

const failed = results.filter((item) => !item.ok);
console.log(`\n==== App Store 技术自检：${results.length - failed.length}/${results.length} 通过 ====`);
console.log(`提交前人工待办：${blockers.length} 项`);
if (failed.length) {
  for (const item of failed) console.log(`FAILED: ${item.name} ${item.detail || ''}`);
  process.exit(1);
}
