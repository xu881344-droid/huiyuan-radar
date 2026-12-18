#!/usr/bin/env node
/**
 * 生成带营销标题的 App Store 6.9" 截图（1320×2868）。
 * 使用安全模式原始截图（自有单字图标、无外链），避免第三方图标/商标进入商店素材。
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { readFileSync } from 'node:fs';

const ROOT = process.cwd();
const CATALOG = JSON.parse(readFileSync(path.join(ROOT, 'src', 'data', 'catalog.json'), 'utf8'));
const STATS = {
  apps: CATALOG.services.length,
  plans: CATALOG.services.reduce((n, s) => n + (s.plans?.length || 0), 0),
};
const RAW = path.join(ROOT, 'app-store-assets', 'screenshots-safe', 'iphone-6.9');
const OUT = path.join(ROOT, 'app-store-assets', 'screenshots-captioned');
await fs.mkdir(OUT, { recursive: true });

const manrope = await fs.readFile(path.join(ROOT, 'src', 'assets', 'manrope-latin.woff2'));
const fontData = manrope.toString('base64');
const brandIconData = (await fs.readFile(path.join(ROOT, 'public', 'icons', 'icon-192.png'))).toString('base64');

const SLIDES = [
  {
    file: '01-home.png',
    eyebrow: '01 / 今日价格雷达',
    title: `${STATS.apps} 个国产会员\n${STATS.plans} 种方案，一页看清`,
    sub: 'AI、视频、体育、音乐、阅读、办公、设计、学习、健康、\n生活、电商、出行、社交、游戏、母婴、金融，标出优惠与年付折算。',
    accent: 'lime',
  },
  {
    file: '02-watchlist.png',
    eyebrow: '02 / 关注清单',
    title: '关注想买的方案\n降价与到价，一眼看到',
    sub: '关注后自动记录价格快照；设置目标价，\n达到时在关注清单与今日页提醒你。',
    accent: 'lime',
  },
  {
    file: '03-plans.png',
    eyebrow: '03 / 全部订阅类型',
    title: '学生、家庭、TV、联合\n每种订阅都收进来',
    sub: '个人 / 学生 / 家庭 / TV / 联合 / 新人 / 其他，\n7 类订阅可筛选、可对比。',
    accent: 'orange',
  },
  {
    file: '04-compare-ai.png',
    eyebrow: '04 / 同类比价',
    title: '同一个赛道\n谁更划算，一眼看懂',
    sub: '按月均价格排序，支持标准、学生、家庭、\nTV、联合等 7 种比价口径。',
    accent: 'lime',
  },
  {
    file: '05-combo.png',
    eyebrow: '05 / 组合算账',
    title: '把想用的会员加进来\n一年到底花多少',
    sub: '追剧、听歌、网盘、AI 创作、学习、购物、出行，一键组合；\n年花费、月均与分类占比自动算清。',
    accent: 'orange',
  },
  {
    file: '06-coverage.png',
    eyebrow: '06 / 数据与来源',
    title: '数据全，也可追溯\n每个价格都有来源',
    sub: `${STATS.apps} 个应用 · ${STATS.plans} 个方案；\n详情页附官方来源、核验日期与价格说明。`,
    accent: 'lime',
  },
];

function dataUri(buffer) {
  return `data:image/png;base64,${buffer.toString('base64')}`;
}

const html = (slide, rawUri) => `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<style>
  @font-face { font-family: 'Manrope'; src: url(data:font/woff2;base64,${fontData}) format('woff2'); font-weight: 200 800; }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1320px; height: 2868px; overflow: hidden; background: #eef7ff; }
  body { font-family: 'Manrope', 'PingFang SC', 'Microsoft YaHei', sans-serif; color: #0d2438; position: relative; }
  .bg { position: absolute; inset: 0; background:
      radial-gradient(760px 760px at 100% 2%, rgba(126,210,255,.62), transparent 62%),
      radial-gradient(900px 900px at -12% 48%, rgba(255,122,82,.12), transparent 55%),
      linear-gradient(180deg, #f9fdff 0%, #e8f5ff 100%); }
  .rings { position: absolute; top: -210px; right: -220px; width: 780px; height: 780px; opacity: .55; }
  .top { position: absolute; top: 86px; left: 88px; right: 88px; display: flex; align-items: center; justify-content: space-between; }
  .brand { display: flex; align-items: center; gap: 20px; font-size: 42px; font-weight: 800; letter-spacing: -.03em; }
  .brand img { width: 76px; height: 76px; border-radius: 22px; box-shadow: 0 10px 26px rgba(8,41,68,.20); }
  .edition { font-size: 24px; font-weight: 700; color: #5b7f99; letter-spacing: .02em; display: flex; align-items: center; gap: 10px; }
  .dot { width: 12px; height: 12px; border-radius: 50%; background: #0d8ce8; box-shadow: 0 0 0 6px rgba(13,140,232,.14); }
  .copy { position: absolute; top: 225px; left: 88px; right: 88px; }
  .eyebrow { display: inline-flex; align-items: center; gap: 12px; height: 56px; padding: 0 24px; border-radius: 999px; background: #082a44; color: #9fe1ff; font-size: 26px; font-weight: 700; letter-spacing: .02em; }
  h1 { margin-top: 36px; font-size: 94px; line-height: 1.13; font-weight: 800; letter-spacing: -.055em; color: #0d2438; white-space: pre-line; }
  .sub { margin-top: 28px; font-size: 33px; line-height: 1.55; color: #405f78; font-weight: 500; letter-spacing: -.01em; white-space: pre-line; }
  .phone-wrap { position: absolute; top: 706px; left: 0; right: 0; display: flex; justify-content: center; }
  .phone { position: relative; width: 884px; height: 1918px; border-radius: 76px; background: #082a44; padding: 14px; box-shadow: 0 50px 120px rgba(8,41,68,.32), 0 0 0 2px rgba(255,255,255,.22) inset, 0 0 0 1px rgba(8,41,68,.2); }
  .phone img { width: 100%; height: 100%; object-fit: cover; border-radius: 64px; display: block; }
  .notch { position: absolute; top: 30px; left: 50%; transform: translateX(-50%); width: 210px; height: 46px; border-radius: 999px; background: #061f34; z-index: 2; box-shadow: 0 0 0 1px rgba(255,255,255,.05); }
  .bottom { position: absolute; left: 88px; right: 88px; bottom: 58px; display: flex; align-items: center; justify-content: space-between; gap: 30px; color: #6b869e; font-size: 23px; letter-spacing: -.01em; }
  .bottom strong { color: #173b56; font-weight: 700; }
  .chip { display: inline-flex; align-items: center; gap: 10px; padding: 10px 20px; border-radius: 999px; border: 1px solid #c9e5f8; background: rgba(255,255,255,.72); font-size: 22px; font-weight: 600; color: #25465f; }
  .chips { display: flex; gap: 12px; }
  .glow { position: absolute; bottom: -200px; left: 50%; transform: translateX(-50%); width: 1100px; height: 300px; background: radial-gradient(ellipse at center, rgba(8,41,68,.16), transparent 70%); }
</style>
</head>
<body>
  <div class="bg"></div>
  <svg class="rings" viewBox="0 0 780 780" fill="none" aria-hidden="true">
    <circle cx="390" cy="390" r="360" stroke="#0d2438" stroke-opacity=".07" stroke-width="3"/>
    <circle cx="390" cy="390" r="280" stroke="#0d2438" stroke-opacity=".09" stroke-width="3"/>
    <circle cx="390" cy="390" r="200" stroke="#0d2438" stroke-opacity=".12" stroke-width="3"/>
    <path d="M390 390 L390 30 A360 360 0 0 1 700 210 Z" fill="#0d2438" fill-opacity=".045"/>
    <circle cx="670" cy="230" r="18" fill="#f25b32"/>
  </svg>
  <div class="top">
    <div class="brand"><img src="data:image/png;base64,${brandIconData}" alt="" />会员雷达</div>
    <div class="edition"><span class="dot"></span>国产应用会员价格与关注清单</div>
  </div>
  <div class="copy">
    <div class="eyebrow">${slide.eyebrow}</div>
    <h1>${slide.title}</h1>
    <div class="sub">${slide.sub}</div>
  </div>
  <div class="glow"></div>
  <div class="phone-wrap">
    <div class="phone"><div class="notch"></div><img src="${rawUri}" alt="" /></div>
  </div>
  <div class="bottom">
    <div class="chips"><span class="chip">官方来源</span><span class="chip">到价提醒</span><span class="chip">离线可用</span></div>
    <div>App Store 渠道自动核验 · 官网活动价人工复核 · 以官方结算页为准</div>
  </div>
</body>
</html>`;

const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  headless: true,
});
const ctx = await browser.newContext({ viewport: { width: 1320, height: 2868 }, deviceScaleFactor: 1, locale: 'zh-CN' });
for (const slide of SLIDES) {
  const raw = await fs.readFile(path.join(RAW, slide.file));
  const page = await ctx.newPage();
  await page.setContent(html(slide, dataUri(raw)), { waitUntil: 'load' });
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(OUT, slide.file) });
  await page.close();
  console.log(`captioned/${slide.file}`);
}
await browser.close();
console.log('带标题截图的 App Store 截图已输出到', path.relative(ROOT, OUT));
