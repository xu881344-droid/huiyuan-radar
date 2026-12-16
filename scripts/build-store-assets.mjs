#!/usr/bin/env node
/**
 * 生成 App Store 国区上架用 iPhone 截图（6.9" / 6.7" / 6.5"），
 * 以及 App Store Connect 展示用的原始界面截图。
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright-core';

function argValue(name) {
  const prefix = `--${name}=`;
  const hit = process.argv.find((arg) => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

const BASE = argValue('base') || process.env.QA_BASE || 'http://127.0.0.1:4173';
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const ROOT = argValue('out') || process.env.STORE_OUT || 'app-store-assets/screenshots';

const SIZES = [
  { name: 'iphone-6.9', width: 440, height: 956, scale: 3 },
  { name: 'iphone-6.7', width: 430, height: 932, scale: 3 },
  { name: 'iphone-6.5', width: 414, height: 896, scale: 3 },
];

const WATCHLIST = [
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

const browser = await chromium.launch({ executablePath: CHROME, headless: true });

for (const size of SIZES) {
  const dir = path.join(ROOT, size.name);
  await fs.mkdir(dir, { recursive: true });
  const ctx = await browser.newContext({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: size.scale,
    isMobile: true,
    hasTouch: true,
    locale: 'zh-CN',
    serviceWorkers: 'block',
  });
  await ctx.addInitScript((watchlist) => {
    if (!localStorage.getItem('huiyuan.watchlist.v1')) {
      localStorage.setItem('huiyuan.watchlist.v1', JSON.stringify(watchlist));
    }
  }, WATCHLIST);
  const page = await ctx.newPage();
  const shot = async (name, fullPage = false) => {
    await page.waitForTimeout(650);
    await page.screenshot({ path: path.join(dir, `${name}.png`), fullPage });
    console.log(`${size.name}/${name}.png`);
  };
  const go = async (hash, selector) => {
    await page.goto(`${BASE}/#${hash}`, { waitUntil: 'networkidle' });
    if (selector) await page.waitForSelector(selector, { timeout: 15000 });
    await page.waitForTimeout(400);
  };

  // 1. 首页
  await go('/', '.hero');
  await shot('01-home');

  // 2. 关注清单
  await go('/watchlist', '.watch-summary');
  await shot('02-watchlist');

  // 3. 应用详情：订阅类型与方案
  await go('/app/bilibili?plan=bilibili-big-auto-year', '.detail-hero');
  await page.evaluate(() => document.querySelector('#plans-title')?.scrollIntoView({ block: 'start' }));
  await shot('03-plans');

  // 4. 同类比价
  await go('/compare', '.segmented');
  await shot('04-compare-ai');

  // 5. 组合算账
  await page.getByRole('tab', { name: /组合算账/ }).click();
  await page.waitForTimeout(300);
  await page.getByRole('button', { name: /追剧套装/ }).click();
  await page.waitForTimeout(3000);
  await shot('05-combo');

  // 6. 我的 · 价格库覆盖
  await go('/me', '.profile-card');
  await page.evaluate(() => document.querySelector('#coverage-title')?.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(250);
  await page.evaluate(() => window.scrollBy(0, -16));
  await shot('06-coverage');

  await ctx.close();
}

await browser.close();
console.log('App Store 截图已输出到', ROOT);
