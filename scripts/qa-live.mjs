#!/usr/bin/env node
/**
 * 会员雷达 · 实时更新链路验收（scripts/qa-live.mjs）
 *
 * 覆盖：
 *  A. 模拟 App Store API + refresh-prices CLI：映射/覆盖统计/不覆盖官网价/不改非 CN 方案/
 *     模拟价格变化只追加一次 history/失败回退旧数据/部分失败/--dry-run
 *  B. live-server（测试端口 4188，不触碰 4173）：/api/health、/api/catalog、/data/catalog.json
 *     ETag/Last-Modified/304、/download/、/api/events SSE、POST /api/refresh、失败回退、token 鉴权
 *  C. 浏览器端自动更新（Playwright + Chrome，可用时）：SSE 推送后自动更新关注页，且保留关注/目标价/本机价格记录；
 *     阻断 SSE 后自动退回轮询并继续更新
 *  D. 后台定时刷新（--auto-app + 极短间隔，验证启动刷新与下一次定时刷新）
 *  E. 真实 App Store 抓取 5 个应用（默认启用；网络/限流导致失败时记为 SKIP，可用 --no-online 关闭）
 *
 * 用法：
 *   node scripts/qa-live.mjs                 # 全量验收（建议先 pnpm build）
 *   node scripts/qa-live.mjs --no-online     # 跳过真实抓取（离线/快速）
 *   node scripts/qa-live.mjs --no-browser    # 跳过浏览器端验收
 *   node scripts/qa-live.mjs --keep          # 保留临时目录便于排查
 *   node scripts/qa-live.mjs --port=4188     # 主测试端口（默认 4188；token/auto 测试使用随机空闲端口）
 *
 * 说明：使用本地 mock API（随机端口），不修改 src/data 与 live-data；临时数据写入系统临时目录。
 *       测试结束会关闭所有由本脚本启动的进程。
 */
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const argv = process.argv.slice(2);
const argValue = (name) => {
  const hit = argv.find((a) => a.startsWith(`--${name}=`));
  return hit ? hit.slice(hit.indexOf('=') + 1) : undefined;
};
const hasFlag = (name) => argv.includes(`--${name}`);
const PORT = Number(argValue('port') || 4188);
const ONLINE = !hasFlag('no-online');
const BROWSER = !hasFlag('no-browser');
const KEEP = hasFlag('keep');
const TEMP_ROOT = path.join(os.tmpdir(), `huiyuan-live-qa-${Date.now()}`);
const SRC_CATALOG = path.join(ROOT, 'src', 'data', 'catalog.json');
const DIST = path.join(ROOT, 'dist');
const REFRESH = path.join(ROOT, 'scripts', 'refresh-prices.mjs');
const LIVE_SERVER = path.join(ROOT, 'scripts', 'live-server.mjs');
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';

const results = [];
const checks = (section) => {
  section.results = [];
  return {
    check(name, ok, detail = '') {
      const entry = { section: section.name, name, ok: Boolean(ok), detail: String(detail || '') };
      results.push(entry);
      section.results.push(entry);
      console.log(`${ok ? 'PASS' : 'FAIL'} [${section.name}] ${name}${detail ? ` — ${detail}` : ''}`);
      return Boolean(ok);
    },
    skip(name, detail = '') {
      const entry = { section: section.name, name, ok: true, skipped: true, detail: String(detail || '') };
      results.push(entry);
      section.results.push(entry);
      console.log(`SKIP [${section.name}] ${name}${detail ? ` — ${detail}` : ''}`);
    },
  };
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const sha = (buf) => crypto.createHash('sha1').update(buf).digest('hex');
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
const readBuf = (file) => fs.readFileSync(file);
const sameFile = (a, b) => fs.existsSync(a) && fs.existsSync(b) && sha(readBuf(a)) === sha(readBuf(b));

function getFreePort() {
  return new Promise((resolve, reject) => {
    const probe = net.createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const port = probe.address().port;
      probe.close(() => resolve(port));
    });
  });
}

const children = new Set();
const servers = new Set();
let mockHandle = null;
let browserHandle = null;

function spawnChild(args, env = {}) {
  const child = spawn(process.execPath, args, {
    cwd: ROOT,
    env: { ...process.env, ...env, NO_COLOR: '1' },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  children.add(child);
  child.on('close', () => children.delete(child));
  return child;
}

function runCli(cliArgs, { timeoutMs = 240_000, env = {} } = {}) {
  return new Promise((resolve) => {
    const child = spawnChild([REFRESH, ...cliArgs], env);
    let stdout = '';
    let stderr = '';
    child.stdout.on('data', (d) => (stdout += d));
    child.stderr.on('data', (d) => (stderr += d));
    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL');
      } catch {
        // ignore
      }
      resolve({ code: -1, stdout, stderr: `${stderr}\n[qa] CLI 超时`, timedOut: true });
    }, timeoutMs);
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code: code ?? -1, stdout, stderr, timedOut: false });
    });
  });
}

async function stopChild(child, timeoutMs = 4000) {
  if (!child || child.exitCode !== null) return;
  try {
    child.kill('SIGTERM');
  } catch {
    // ignore
  }
  const start = Date.now();
  while (child.exitCode === null && Date.now() - start < timeoutMs) await sleep(100);
  if (child.exitCode === null) {
    try {
      child.kill('SIGKILL');
    } catch {
      // ignore
    }
  }
}

async function httpJson(url, init) {
  const res = await fetch(url, init);
  let body = null;
  try {
    body = await res.json();
  } catch {
    body = null;
  }
  return { res, body };
}

async function waitFor(fn, timeoutMs = 10_000, intervalMs = 100) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const v = await fn();
      if (v) return v;
    } catch {
      // retry
    }
    await sleep(intervalMs);
  }
  return null;
}

// ---------------------------------------------------------------------------
// mock App Store API（可模拟价格变化 / 失败 / 分页）
// ---------------------------------------------------------------------------

const BASELINE = readJson(SRC_CATALOG);
const baselinePlans = new Map();
const baselineServices = new Map();
for (const service of BASELINE.services) {
  baselineServices.set(service.id, service);
  for (const plan of service.plans ?? []) baselinePlans.set(plan.id, { plan, service });
}

/** 列出某服务属于 App Store 渠道（CN）的方案 ID */
function appStorePlanIds(serviceId) {
  const service = baselineServices.get(serviceId);
  if (!service) return [];
  return (service.plans ?? [])
    .filter((p) => /apps\.apple\.com\/cn\/app\/id\d+/i.test(String(p.sourceUrl || '')))
    .map((p) => p.id);
}

const QA_SERVICES = ['iqiyi', 'bilibili', 'qqmusic', 'jianying', 'keep'];
const QA_TARGET_IDS = QA_SERVICES.flatMap((sid) => appStorePlanIds(sid));
const nonCnPlans = [];
for (const service of BASELINE.services) {
  for (const plan of service.plans ?? []) {
    const url = String(plan.sourceUrl || '');
    if (url.includes('apps.apple.com') && !/apps\.apple\.com\/cn\/app\/id\d+/i.test(url)) nonCnPlans.push({ serviceId: service.id, plan });
  }
}
// 选一个“官网/人工渠道”方案，验证不被自动改写
const manualSample = (() => {
  for (const service of BASELINE.services) {
    for (const plan of service.plans ?? []) {
      if (!String(plan.sourceUrl || '').includes('apps.apple.com')) return { serviceId: service.id, plan };
    }
  }
  return null;
})();

const APP_DEFS = [
  {
    appId: '393765873',
    serviceId: 'iqiyi',
    name: '爱奇艺（QA Mock）',
    items: [
      { name: '连续包月', offer: 'iqiyi_vip_iphone_video_autorenew', period: 'P1M', family: '爱奇艺VIP', rank: 3, planId: 'iqiyi-gold-auto-month', intro: 12 },
      { name: '连续包月', offer: 'iqiyi_vip_iphone_video_autorenew_1m_original_v1', period: 'P1M', family: '爱奇艺VIP', rank: 3, planId: 'iqiyi-gold-auto-month' },
      { name: '连续包月', offer: 'iqiyi_vip_iphone_video_autorenew_19saleonly', period: 'P1M', family: '爱奇艺VIP', rank: 3, planId: 'iqiyi-gold-auto-month' },
      { name: '连续包月', offer: 'iqiyi_pt_vip_iphone_video_autorenew_1m', period: 'P1M', family: '爱奇艺VIP', rank: 2, planId: 'iqiyi-platinum-auto-month', intro: 15 },
      { name: '连续包季', offer: 'iqiyi_vip_iphone_video_autorenew_3m_58yuan', period: 'P3M', family: '爱奇艺VIP', rank: 3, planId: 'iqiyi-gold-auto-quarter' },
      { name: '连续包年', offer: 'iqiyi_vip_iphone_video_autorenew_12m_218yuan', period: 'P1Y', family: '爱奇艺VIP', rank: 3, planId: 'iqiyi-gold-auto-year', intro: 148 },
      { name: '新春优选：连续包年', offer: 'iqiyi_vip_iphone_video_autorenew_12m_218saleonly', period: 'P1Y', family: '爱奇艺VIP', rank: 3, planId: 'iqiyi-gold-auto-year' },
      { name: '连续包年', offer: 'iqiyi_pt_vip_iphone_video_autorenew_12m', period: 'P1Y', family: '爱奇艺VIP', rank: 2, planId: 'iqiyi-platinum-auto-year' },
      { name: '月卡', offer: 'iqiyi_vip_iphone_video_1m', period: null, price: 30, isSub: true },
      { name: '连续包月', offer: 'iqiyi_diamond_vip_iphone_video_autorenew_1m_original', period: 'P1M', family: '爱奇艺VIP', rank: 1, price: 45 },
    ],
  },
  {
    appId: '736536022',
    serviceId: 'bilibili',
    name: '哔哩哔哩（QA Mock）',
    items: [
      { name: '连续包月大会员', offer: 'tv.danmaku.bilianimexAuto1Big', period: 'P1M', family: '大会员自动续费', rank: 1, planId: 'bilibili-big-auto-month' },
      { name: '连续包月大会员', offer: 'tv.danmaku.bilianimexAuto1VIP', period: 'P1M', family: '大会员自动续费', rank: 1, planId: 'bilibili-big-auto-month', intro: 12 },
      { name: '连续包月大会员', offer: 'tv.danmaku.bilianimexAuto1VIPbf1', period: 'P1M', family: '大会员自动续费', rank: 1, planId: 'bilibili-big-auto-month' },
      { name: '连续包季大会员', offer: 'tv.danmaku.bilianimexAuto3VIPgroup1', period: 'P3M', family: '大会员自动续费', rank: 1, planId: 'bilibili-big-auto-quarter' },
      { name: '高档充电P8-1连续包月', offer: 'highLevel8.battery.auto1month.1', period: 'P1M', family: '高档充电P8-1', rank: 2, price: 10 },
    ],
  },
  {
    appId: '414603431',
    serviceId: 'qqmusic',
    name: 'QQ音乐（QA Mock）',
    items: [
      { name: '豪华绿钻连续包月', offer: 'com.tencent.QQMusic.autorenew.svipfls.1month1', period: 'P1M', family: 'QQ音乐绿钻', rank: 1, planId: 'qqmusic-luxury-auto-month' },
      { name: '豪华绿钻连续包月', offer: 'com.tencent.QQMusic.autorenew.svipfls.1month5', period: 'P1M', family: '豪华绿钻自动订阅', rank: 1, planId: 'qqmusic-luxury-auto-month' },
      { name: '豪华绿钻连续包季', offer: 'com.tencent.QQMusic.autorenew.svip.3month1', period: 'P3M', family: 'QQ音乐绿钻', rank: 1, planId: 'qqmusic-luxury-auto-quarter' },
      { name: '超级会员连续包月', offer: 'com.tencent.QQMusic.autorenew.cjhyhd.1month1', period: 'P1M', planId: 'qqmusic-svip-auto-month' },
      { name: '超级会员连续包月', offer: 'com.tencent.QQMusic.autorenew.cjhyhd.1month2', period: 'P1M', family: '超级会员连续包月', rank: 1, planId: 'qqmusic-svip-auto-month' },
      { name: '超级会员连续包月', offer: 'com.tencent.QQMusic.autorenew.bookvipunion.1months', period: 'P1M', family: '超级会员连续包月', rank: 1, price: 19 },
      { name: '超级会员连续包年', offer: 'com.tencent.QQMusic.autorenew.cjhyhd.12month4', period: 'P1Y', family: '超级会员连续包月', rank: 1, planId: 'qqmusic-svip-auto-year' },
      { name: 'QQ音乐听书会员连续包月', offer: 'com.tencent.QQMusic.autorenew.bookvip.1month', period: 'P1M', planId: 'qqmusic-audiobook-auto-month' },
      { name: '1个月听书会员', offer: 'com.tencent.QQMusic.audiovip.autorenew.1months', period: 'P1M', family: 'QQ音乐听书会员自动续费月卡', rank: 1, planId: 'qqmusic-audiobook-auto-month' },
      { name: '情侣会员连续包月', offer: 'com.tencent.QQMusic.autorenew.cpvipxm.1month1', period: 'P1M', family: '情侣会员连续包月', rank: 1, planId: 'qqmusic-couple-auto-month' },
      { name: '连续包月付费音乐包', offer: 'com.tencent.QQMusic.autorenew.paidmusicpackage.1month', period: 'P1M', family: '付费音乐包', rank: 1, price: 8 },
    ],
  },
  {
    appId: '1458072671',
    serviceId: 'jianying',
    name: '剪映（QA Mock）',
    items: [
      { name: '剪映会员连续包月', offer: 'com.lemon.lvt_china_subscription_months_vip', period: 'P1M', family: '会员订阅', rank: 3, planId: 'jianying-vip-auto-month' },
      { name: '剪映会员连续包月', offer: 'jianying_vip_monthly_discount7', period: 'P1M', family: '会员订阅', rank: 3, planId: 'jianying-vip-auto-month', intro: 3 },
      { name: '剪映会员连续包年', offer: 'com.lemon.lvt_china_subscription_12months_vip_168', period: 'P1Y', family: '会员订阅', rank: 3, planId: 'jianying-vip-auto-year' },
      { name: '剪映SVIP连续包月会员', offer: 'jianying_svip_monthly_app', period: 'P1M', family: '会员订阅', rank: 2, planId: 'jianying-svip-auto-month' },
      { name: '剪映SVIP连续包月会员', offer: 'jianying_svip_monthly_app_discount_29', period: 'P1M', family: '会员订阅', rank: 2, planId: 'jianying-svip-auto-month', intro: 29 },
      { name: '剪映SVIP连续包年会员', offer: 'jianying_svip_yearly_app', period: 'P1Y', family: '会员订阅', rank: 2, planId: 'jianying-svip-auto-year' },
      { name: '剪映会员一个月', offer: 'com.lemon.lvt_china_subscription_months_vip_along', period: null, isSub: true, planId: 'jianying-vip-month' },
      { name: '剪映SVIP单月会员', offer: 'jianying_svip_onemonth_app', period: null, isSub: true, planId: 'jianying-svip-month' },
      { name: '剪映醒图联合会员连包月', offer: 'jianying.vip.xingtu.vip.monthly', period: 'P1M', family: '剪映X醒图联合会员', rank: 1, planId: 'jianying-xingtu-bundle-month' },
      { name: '剪映VIP.醒图VIP联合会员连包月', offer: 'jianying.vip.xingtu.vip.monthly.first22.renewal32', period: 'P1M', family: '剪映X醒图联合会员', rank: 1, planId: 'jianying-xingtu-bundle-month', intro: 22 },
      { name: '剪映SVIP×即梦联合会员连续包月', offer: 'jianying.svip.jimeng.monthly', period: 'P1M', family: '剪映X即梦联合会员', rank: 1, planId: 'jianying-jimeng-bundle-month' },
    ],
  },
  {
    appId: '952694580',
    serviceId: 'keep',
    name: 'Keep（QA Mock）',
    items: [
      { name: '连续包月会员', offer: 'com.gotokeep.prime.monthly', period: 'P1M', family: '连续包月会员', rank: 2, planId: 'keep-member-auto-month', intro: 9 },
      { name: '连续包月会员', offer: 'com.gotokeep.monthly.prime', period: 'P1M', family: '连续包月会员', rank: 2, planId: 'keep-member-auto-month' },
      { name: '连续包季会员', offer: 'com.gotokeep.quarterly.prime', period: 'P3M', family: '连续包月会员', rank: 2, planId: 'keep-member-auto-quarter' },
      { name: '连续包年会员', offer: 'com.gotokeep.annual.prime', period: 'P1Y', family: '连续包月会员', rank: 2, planId: 'keep-member-auto-year' },
      { name: '超级 AI 会员连包月', offer: 'com.gotokeep.monthly.AIprime', period: 'P1M', family: 'Keep AI 会员', rank: 4, planId: 'keep-ai-auto-month', intro: 30 },
      { name: 'AI 会员连续包月', offer: 'com.gotokeep.AIprime.monthly', period: 'P1M', family: 'Keep AI 会员', rank: 1, price: 68 },
      { name: 'Keep超级AI会员连续包年', offer: 'com.gotokeep.yearly.AIprime', period: 'P1Y', family: 'Keep AI 会员', rank: 4, planId: 'keep-ai-auto-year' },
      { name: '连续包年直播会员', offer: 'com.gotokeep.prime.live.annual', period: 'P1Y', family: '连续包月会员', rank: 1, planId: 'keep-live-auto-year' },
      { name: '连续包年直播会员', offer: 'com.gotokeep.live.annual', period: 'P1Y', family: '连续包月会员', rank: 1, planId: 'keep-live-auto-year' },
    ],
  },
];

const COVERED_IDS = new Set(APP_DEFS.flatMap((d) => d.items.map((i) => i.planId).filter(Boolean)));
const EXPECTED_MATCHED = QA_TARGET_IDS.filter((id) => COVERED_IDS.has(id));
const EXPECTED_UNMATCHED = QA_TARGET_IDS.filter((id) => !COVERED_IDS.has(id));

function planPrice(planId) {
  const found = baselinePlans.get(planId);
  if (!found) return undefined;
  return Number(found.plan.price);
}

function startMockApi() {
  const state = {
    prices: {}, // planId -> override price（模拟 App Store 调价）
    failApps: new Set(),
    requests: 0,
  };
  const server = http.createServer((req, res) => {
    state.requests += 1;
    const url = new URL(req.url || '/', 'http://localhost');
    const pageMatch = url.pathname.match(/^\/api\/apps\/v1\/catalog\/cn\/apps\/(\d+)$/);
    const viewMatch = url.pathname.match(/^\/api\/apps\/v1\/catalog\/cn\/apps\/(\d+)\/view\/top-in-app-purchasables$/);
    const appId = pageMatch?.[1] || viewMatch?.[1];
    const send = (status, body) => {
      const data = Buffer.from(JSON.stringify(body));
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': String(data.length) });
      res.end(data);
    };
    if (!appId) return send(404, { errors: [{ status: '404', title: 'Not Found' }] });
    if (state.failApps.has(appId)) return send(404, { errors: [{ status: '404', title: 'QA mock failure' }] });
    const def = APP_DEFS.find((d) => d.appId === appId);
    if (!def) {
      // 未知 App：合法返回 0 个内购，供定时刷新全量场景快速通过
      return send(200, { data: [{ id: appId, type: 'apps', attributes: { name: `QA Mock ${appId}`, artistName: 'QA Mock', url: `https://apps.apple.com/cn/app/id${appId}` }, views: {} }] });
    }
    const items = def.items.map((spec, index) => {
      const price = spec.planId != null ? state.prices[spec.planId] ?? planPrice(spec.planId) ?? spec.price ?? 0 : spec.price ?? 0;
      const offer = {
        price,
        priceFormatted: `¥${Number(price).toFixed(2)}`,
        priceString: Number(price).toFixed(2),
        currencyCode: 'CNY',
        type: 'buy',
      };
      if (spec.period) offer.recurringSubscriptionPeriod = spec.period;
      if (spec.intro != null) offer.discounts = [{ price: spec.intro, priceFormatted: `¥${Number(spec.intro).toFixed(2)}`, recurringSubscriptionPeriod: spec.period || 'P1M', type: 'IntroOffer' }];
      const attributes = {
        name: spec.name,
        offerName: spec.offer,
        isSubscription: spec.isSub === true || Boolean(spec.period),
        offers: [offer],
        description: { standard: '' },
        url: `https://apps.apple.com/cn/app/id${appId}`,
      };
      if (spec.family) {
        attributes.subscriptionFamilyName = spec.family;
        attributes.subscriptionFamilyRank = spec.rank ?? 1;
      }
      return { id: String(800000 + index), type: 'in-apps', attributes };
    });
    const offset = Number(url.searchParams.get('offset') || 0);
    const pageSize = 10;
    const slice = items.slice(offset, offset + pageSize);
    const next = offset + pageSize < items.length ? `/v1/catalog/cn/apps/${appId}/view/top-in-app-purchasables?l=zh-Hans-CN&offset=${offset + pageSize}` : undefined;
    if (pageMatch) {
      return send(200, {
        data: [
          {
            id: appId,
            type: 'apps',
            attributes: { name: def.name, artistName: 'QA Mock', url: `https://apps.apple.com/cn/app/id${appId}` },
            views: { 'top-in-app-purchasables': { href: `/v1/catalog/cn/apps/${appId}/view/top-in-app-purchasables`, ...(next ? { next } : {}), data: slice } },
          },
        ],
      });
    }
    return send(200, { ...(next ? { next } : {}), data: slice });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      resolve({
        state,
        base: `http://127.0.0.1:${port}/api/apps`,
        close: () => new Promise((r) => server.close(() => r())),
      });
    });
  });
}

// ---------------------------------------------------------------------------
// live-server 管理
// ---------------------------------------------------------------------------

async function startLiveServer({ port, dataDir, apiBase, extra = [], label = 'live-server' }) {
  const args = [LIVE_SERVER, `--port=${port}`, '--host=127.0.0.1', `--data-dir=${dataDir}`, `--dir=${DIST}`, '--quiet'];
  if (apiBase) args.push(`--api-base=${apiBase}`);
  args.push(...extra);
  const child = spawnChild(args);
  const logs = [];
  child.stdout.on('data', (d) => logs.push(String(d)));
  child.stderr.on('data', (d) => logs.push(String(d)));
  const target = `http://127.0.0.1:${port}`;
  const started = await waitFor(async () => {
    if (child.exitCode !== null) return 'exited';
    try {
      const res = await fetch(`${target}/api/health`);
      if (res.ok) return true;
    } catch {
      // retry
    }
    return false;
  }, 20_000, 150);
  if (started !== true) {
    await stopChild(child);
    throw new Error(`${label} 启动失败（端口 ${port}）：${logs.join('').slice(-800)}`);
  }
  const handle = { child, base: target, port, label, logs };
  servers.add(handle);
  return handle;
}

async function stopLiveServer(handle) {
  if (!handle) return;
  servers.delete(handle);
  await stopChild(handle.child);
  await sleep(200);
}

async function openSse(base) {
  const controller = new AbortController();
  const res = await fetch(`${base}/api/events`, { headers: { Accept: 'text/event-stream' }, signal: controller.signal });
  const events = [];
  let buffer = '';
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  const loop = (async () => {
    try {
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let idx;
        while ((idx = buffer.indexOf('\n\n')) !== -1) {
          const raw = buffer.slice(0, idx).trim();
          buffer = buffer.slice(idx + 2);
          const event = /^event: (.+)$/m.exec(raw)?.[1] || 'message';
          const dataLine = /^data: (.+)$/m.exec(raw)?.[1];
          let data = null;
          if (dataLine) {
            try {
              data = JSON.parse(dataLine);
            } catch {
              data = dataLine;
            }
          }
          events.push({ event, data, raw });
        }
      }
    } catch {
      // aborted or closed
    }
  })();
  return {
    res,
    events,
    close: () => {
      controller.abort();
      void loop;
    },
  };
}

// ---------------------------------------------------------------------------
// 主流程
// ---------------------------------------------------------------------------

async function main() {
  await fsp.mkdir(TEMP_ROOT, { recursive: true });
  const dirs = {
    cli: path.join(TEMP_ROOT, 'cli'),
    server: path.join(TEMP_ROOT, 'server'),
    token: path.join(TEMP_ROOT, 'token'),
    auto: path.join(TEMP_ROOT, 'auto'),
    autoNoStartup: path.join(TEMP_ROOT, 'auto-nostartup'),
    online: path.join(TEMP_ROOT, 'online'),
  };
  for (const dir of Object.values(dirs)) await fsp.mkdir(dir, { recursive: true });

  console.log('== 会员雷达 · 实时更新链路验收 ==');
  console.log(`基线：${BASELINE.services.length} 应用 / ${BASELINE.services.reduce((n, s) => n + (s.plans?.length ?? 0), 0)} 方案；App Store 渠道（CN）待验收样本：${QA_SERVICES.join(', ')}（${QA_TARGET_IDS.length} 个方案）`);
  const tokenPort = await getFreePort();
  const autoPort = await getFreePort();
  const autoNoStartupPort = await getFreePort();
  console.log(`端口：主测试 ${PORT}，token 测试 ${tokenPort}，定时刷新测试 ${autoPort}，跳过启动刷新测试 ${autoNoStartupPort}（不触碰 4173）\n`);

  mockHandle = await startMockApi();
  let exitCode = 0;

  // =========================================================================
  // A. CLI 刷新（mock API）
  // =========================================================================
  const A = {
    name: 'A 刷新/映射',
    results: [],
  };
  const aCheck = checks(A);
  {
    const baseArgs = [
      `--data-dir=${dirs.cli}`,
      `--api-base=${mockHandle.base}`,
      `--app=${QA_SERVICES.join(',')}`,
      '--delay=0',
      '--app-delay=0',
      '--interval=30',
    ];
    const args = baseArgs;
    // 第一次显式从基线种子开始；后续运行不传 --seed，让 live-data 继承上一次自动核验结果（真实运行方式）
    const run1 = await runCli([...baseArgs, `--seed=${SRC_CATALOG}`]);
    aCheck.check('refresh CLI 基线运行成功（exit 0）', run1.code === 0, `exit=${run1.code} ${run1.stderr.slice(-160)}`);
    const catalogPath = path.join(dirs.cli, 'catalog.json');
    const statePath = path.join(dirs.cli, 'live-state.json');
    const histPath = path.join(dirs.cli, 'price-history.json');
    const mapPath = path.join(dirs.cli, 'mapping.json');
    const state1 = readJson(statePath);
    const catalog1 = readJson(catalogPath);
    const history1 = readJson(histPath);
    const mapping1 = readJson(mapPath);
    aCheck.check('输出 live-data 四件套存在', ['catalog.json', 'live-state.json', 'price-history.json', 'mapping.json'].every((f) => fs.existsSync(path.join(dirs.cli, f))));
    aCheck.check(
      '目标样本全部高置信匹配（无未匹配/失败）',
      state1.coverage.plansMatched === EXPECTED_MATCHED.length && state1.coverage.plansUnmatched === EXPECTED_UNMATCHED.length && state1.coverage.appsFailed === 0,
      `matched=${state1.coverage.plansMatched}/${EXPECTED_MATCHED.length} unmatched=${state1.coverage.plansUnmatched} failedApps=${state1.coverage.appsFailed}`,
    );
    aCheck.check('首次运行价格变化为 0（夹具与基线一致）', state1.coverage.plansChanged === 0 && history1.events.length === 0, `changed=${state1.coverage.plansChanged} events=${history1.events.length}`);
    aCheck.check('catalog 结构/服务数与基线一致', catalog1.services.length === BASELINE.services.length && catalog1.services.reduce((n, s) => n + s.plans.length, 0) === BASELINE.services.reduce((n, s) => n + (s.plans?.length ?? 0), 0), `${catalog1.services.length} 服务 / ${catalog1.services.reduce((n, s) => n + s.plans.length, 0)} 方案`);
    aCheck.check('meta.liveVersion 已写入且 updatedAt 更新', Number(catalog1.meta.liveVersion) >= 1 && catalog1.meta.updatedAt !== BASELINE.meta.updatedAt, `liveVersion=${catalog1.meta.liveVersion}`);
    aCheck.check('live-coverage 摘要写入 catalog.meta', catalog1.meta.liveCoverage?.appStoreMatchedPlans === EXPECTED_MATCHED.length, JSON.stringify(catalog1.meta.liveCoverage));
    aCheck.check('price-history 为空（无变化不追加）', Array.isArray(history1.events) && history1.events.length === 0);
    // 映射与样例
    const mapBili = mapping1.mappings['bilibili-big-auto-month'];
    aCheck.check('持久化映射写入（bilibili-big-auto-month）', Boolean(mapBili?.offerName), mapBili?.offerName || 'missing');
    const mapIqiyiYear = mapping1.mappings['iqiyi-gold-auto-year'];
    aCheck.check('promo 变体（新春优选）不抢占正式商品映射', Boolean(mapIqiyiYear?.offerName) && !/saleonly/i.test(mapIqiyiYear.offerName), mapIqiyiYear?.offerName || 'missing');
    // 官网/人工与 CN 限制
    if (manualSample) {
      const before = manualSample.plan;
      const after = catalog1.services.find((s) => s.id === manualSample.serviceId)?.plans.find((p) => p.id === before.id);
      aCheck.check('官网/人工复核方案未被自动改写', Boolean(after) && after.price === before.price && after.lastChecked === before.lastChecked && after.sourceUrl === before.sourceUrl, `${manualSample.serviceId}/${before.id} ¥${before.price}`);
    }
    const nonCnExpected = nonCnPlans.length;
    if (nonCnExpected > 0) {
      const sample = nonCnPlans[0];
      const after = catalog1.services.find((s) => s.id === sample.serviceId)?.plans.find((p) => p.id === sample.plan.id);
      aCheck.check('非 CN storefront 方案跳过且不改写', after && after.price === sample.plan.price && state1.coverage.skippedNonCnPlans === nonCnExpected, `skipped=${state1.coverage.skippedNonCnPlans} 例=${sample.plan.id}`);
    }
    // 历史基线保留、官网方案总数不丢
    const biliAfter = catalog1.services.find((s) => s.id === 'bilibili')?.plans.find((p) => p.id === 'bilibili-big-auto-month');
    aCheck.check('App Store 方案 lastChecked/autoCheckedAt 已写入', Boolean(biliAfter?.autoCheckedAt) && /^\d{4}-\d{2}-\d{2}$/.test(String(biliAfter?.lastChecked)), `lastChecked=${biliAfter?.lastChecked}`);
    aCheck.check('listPrice 保留（bilibili 15 档，list=25）', biliAfter?.listPrice === 25 && biliAfter?.price === planPrice('bilibili-big-auto-month'), `price=${biliAfter?.price} list=${biliAfter?.listPrice}`);
    const catBili = catalog1.services.find((s) => s.id === 'bilibili')?.plans.find((p) => p.id === 'bilibili-big-auto-year');
    const baseBili = baselinePlans.get('bilibili-big-auto-year')?.plan;
    aCheck.check('官网渠道方案（bilibili 大会员年卡）保持人工值', Boolean(catBili && baseBili) && catBili.price === baseBili.price && !catBili.autoCheckedAt, `price=${catBili?.price}`);

    // --- 模拟价格变化 ---
    const newIqiyiYear = planPrice('iqiyi-gold-auto-year') - 20;
    const newBiliMonth = planPrice('bilibili-big-auto-month') - 3;
    const newQqAudio = planPrice('qqmusic-audiobook-auto-month') + 2;
    mockHandle.state.prices['iqiyi-gold-auto-year'] = newIqiyiYear;
    mockHandle.state.prices['bilibili-big-auto-month'] = newBiliMonth;
    mockHandle.state.prices['qqmusic-audiobook-auto-month'] = newQqAudio;
    const run2 = await runCli(args);
    const state2 = readJson(statePath);
    const catalog2 = readJson(catalogPath);
    const history2 = readJson(histPath);
    aCheck.check('模拟调价运行成功（exit 0）', run2.code === 0, `exit=${run2.code}`);
    aCheck.check('changedPlans 精确记录 3 个变化', state2.coverage.plansChanged === 3 && state2.changedPlans.length === 3, state2.changedPlans.map((p) => `${p.planId}:${p.oldPrice}->${p.newPrice}`).join(', '));
    const changedIds = new Set(state2.changedPlans.map((p) => p.planId));
    aCheck.check('变化方案与模拟一致', ['iqiyi-gold-auto-year', 'bilibili-big-auto-month', 'qqmusic-audiobook-auto-month'].every((id) => changedIds.has(id)));
    const iqiyiPlan2 = catalog2.services.find((s) => s.id === 'iqiyi')?.plans.find((p) => p.id === 'iqiyi-gold-auto-year');
    const biliPlan2 = catalog2.services.find((s) => s.id === 'bilibili')?.plans.find((p) => p.id === 'bilibili-big-auto-month');
    aCheck.check('catalog 价格已更新为新值', iqiyiPlan2?.price === newIqiyiYear && biliPlan2?.price === newBiliMonth, `iqiyi=${iqiyiPlan2?.price} bilibili=${biliPlan2?.price}`);
    aCheck.check('价格变化追加 history（且仅一次）', (iqiyiPlan2?.history ?? []).length === (baselinePlans.get('iqiyi-gold-auto-year')?.plan.history?.length ?? 0) + 1 && (biliPlan2?.history ?? []).some((h) => h.price === newBiliMonth && /自动核验/.test(String(h.note || ''))), `iqiyi history=${iqiyiPlan2?.history?.length}`);
    aCheck.check('未变化方案不追加 history', (catalog2.services.find((s) => s.id === 'iqiyi')?.plans.find((p) => p.id === 'iqiyi-gold-auto-month')?.history ?? []).length === (baselinePlans.get('iqiyi-gold-auto-month')?.plan.history?.length ?? 0));
    aCheck.check('price-history 事件流水追加 3 条', history2.events.length === 3, `events=${history2.events.length}`);
    aCheck.check('bilibili listPrice 仍保留（现价低于划线价）', biliPlan2?.listPrice === 25, `listPrice=${biliPlan2?.listPrice}`);
    aCheck.check('mapping 在调价后保持同一 offerName', readJson(mapPath).mappings['bilibili-big-auto-month']?.offerName === mapBili?.offerName, `${readJson(mapPath).mappings['bilibili-big-auto-month']?.offerName}`);

    // --- 无变化重跑 ---
    const run3 = await runCli(args);
    const state3 = readJson(statePath);
    const history3 = readJson(histPath);
    const catalog3 = readJson(catalogPath);
    const iqiyiPlan3 = catalog3.services.find((s) => s.id === 'iqiyi')?.plans.find((p) => p.id === 'iqiyi-gold-auto-year');
    aCheck.check('无变化重跑：changed=0 且 history 不再追加', run3.code === 0 && state3.coverage.plansChanged === 0 && history3.events.length === 3 && (iqiyiPlan3?.history ?? []).length === (iqiyiPlan2?.history ?? []).length, `changed=${state3.coverage.plansChanged} events=${history3.events.length}`);

    // --- 全量失败：保留旧数据 ---
    const beforeFailCatalog = readBuf(catalogPath);
    const beforeFailHistory = readBuf(histPath);
    const beforeFailState = readJson(statePath);
    mockHandle.state.failApps.add('414603431');
    const runFail = await runCli(['--data-dir=' + dirs.cli, '--api-base=' + mockHandle.base, '--app=qqmusic', '--delay=0', '--app-delay=0']);
    const stateFail = readJson(statePath);
    aCheck.check('全部失败时退出码 1', runFail.code === 1, `exit=${runFail.code}`);
    aCheck.check('全部失败时 catalog/history 字节未变', sha(readBuf(catalogPath)) === sha(beforeFailCatalog) && sha(readBuf(histPath)) === sha(beforeFailHistory));
    aCheck.check('失败记录写入 live-state.failedApps/lastError', stateFail.failedApps.some((a) => a.appStoreId === '414603431') && Boolean(stateFail.lastError), stateFail.lastError?.slice(0, 80));
    aCheck.check('失败不推进 lastRefreshAt/nextRefreshAt', stateFail.lastRefreshAt === beforeFailState.lastRefreshAt && stateFail.nextRefreshAt === beforeFailState.nextRefreshAt, `lastRefreshAt=${stateFail.lastRefreshAt}`);
    // --- 部分失败 ---
    const biliPartial = planPrice('bilibili-big-auto-month') - 5;
    mockHandle.state.prices['bilibili-big-auto-month'] = biliPartial;
    const runPartial = await runCli(['--data-dir=' + dirs.cli, '--api-base=' + mockHandle.base, '--app=qqmusic,bilibili', '--delay=0', '--app-delay=0']);
    const statePartial = readJson(statePath);
    aCheck.check('部分失败：退出码 0 且 partial=true', runPartial.code === 0 && statePartial.partial === true, `exit=${runPartial.code} partial=${statePartial.partial}`);
    aCheck.check('部分失败：成功 App 更新、失败 App 保留旧价', statePartial.failedApps.some((a) => a.appStoreId === '414603431') && statePartial.changedPlans.some((p) => p.planId === 'bilibili-big-auto-month' && p.newPrice === biliPartial), JSON.stringify(statePartial.changedPlans.map((p) => p.planId)));
    mockHandle.state.failApps.delete('414603431');
    // --- dry-run ---
    const beforeDry = { c: readBuf(catalogPath), s: readBuf(statePath), h: readBuf(histPath), m: readBuf(mapPath) };
    mockHandle.state.prices['iqiyi-gold-auto-month'] = planPrice('iqiyi-gold-auto-month') - 1;
    const runDry = await runCli(['--data-dir=' + dirs.cli, '--api-base=' + mockHandle.base, '--app=iqiyi', '--delay=0', '--app-delay=0', '--dry-run']);
    aCheck.check('--dry-run 退出 0 且不写任何文件', runDry.code === 0 && sha(readBuf(catalogPath)) === sha(beforeDry.c) && sha(readBuf(statePath)) === sha(beforeDry.s) && sha(readBuf(histPath)) === sha(beforeDry.h) && sha(readBuf(mapPath)) === sha(beforeDry.m));
    mockHandle.state.prices = {};
  }

  // =========================================================================
  // B/C. live-server（4188）：API / 304 / SSE / 刷新 / 浏览器端自动更新
  // =========================================================================
  const B = { name: 'B live-server', results: [] };
  const bCheck = checks(B);
  const biliBase = planPrice('bilibili-big-auto-month');
  let serverMain = null;
  try {
    const seedRun = await runCli(['--data-dir=' + dirs.server, '--seed=' + SRC_CATALOG, '--api-base=' + mockHandle.base, '--app=' + QA_SERVICES.join(','), '--delay=0', '--app-delay=0']);
    if (seedRun.code !== 0) console.warn('[qa] 服务端测试种子刷新失败：', seedRun.stderr.slice(-300));
    serverMain = await startLiveServer({ port: PORT, dataDir: dirs.server, apiBase: mockHandle.base, extra: ['--no-refresh'], label: 'live-server-main' });
    const base = serverMain.base;
    const health = await httpJson(`${base}/api/health`);
    bCheck.check('/api/health 200 且标识 live-server', health.res.status === 200 && health.body?.name === 'huiyuan-radar-live' && health.body?.ok === true);
    bCheck.check('/api/health 暴露刷新状态与覆盖摘要', health.body?.refresh?.autoRefresh === false && health.body?.refresh?.intervalMinutes === 30 && health.body?.catalog?.source === 'live-data' && Boolean(health.body?.liveState?.coverage), JSON.stringify(health.body?.refresh));
    bCheck.check('/api/health 暴露 APK 下载列表', Array.isArray(health.body?.apk) && health.body.apk.some((a) => a.name.endsWith('.apk')), `${health.body?.apk?.length} 个`);

    const cat = await fetch(`${base}/api/catalog`);
    const catEtag = cat.headers.get('etag');
    const catJson = await cat.json();
    bCheck.check('/api/catalog 200 + ETag + X-Catalog-Source', cat.status === 200 && Boolean(catEtag) && cat.headers.get('x-catalog-source') === 'live-data' && Array.isArray(catJson.services), `etag=${catEtag}`);
    const cat304 = await fetch(`${base}/api/catalog`, { headers: { 'If-None-Match': catEtag } });
    bCheck.check('/api/catalog If-None-Match → 304', cat304.status === 304);

    const data1 = await fetch(`${base}/data/catalog.json`);
    const dataEtag = data1.headers.get('etag');
    const lastMod = data1.headers.get('last-modified');
    const dataJson = await data1.json();
    bCheck.check('/data/catalog.json 动态返回实时价格库', data1.status === 200 && data1.headers.get('x-live-catalog') === '1' && dataJson.services.length === BASELINE.services.length, `services=${dataJson.services.length} etag=${dataEtag}`);
    bCheck.check('跨域头 CORS 就绪（远程 APK/iOS 可访问）', data1.headers.get('access-control-allow-origin') === '*' && String(data1.headers.get('access-control-expose-headers') || '').includes('ETag'));
    const preflight = await fetch(`${base}/api/refresh`, { method: 'OPTIONS', headers: { Origin: 'https://localhost', 'Access-Control-Request-Method': 'POST', 'Access-Control-Request-Headers': 'authorization, content-type' } });
    bCheck.check('OPTIONS 预检返回 204 且允许 Authorization', preflight.status === 204 && String(preflight.headers.get('access-control-allow-headers') || '').toLowerCase().includes('authorization'), `status=${preflight.status}`);
    bCheck.check('/data/catalog.json 带 Last-Modified', Boolean(lastMod), lastMod || '');
    const data304a = await fetch(`${base}/data/catalog.json`, { headers: { 'If-None-Match': dataEtag } });
    bCheck.check('/data/catalog.json ETag → 304', data304a.status === 304);
    const data304b = await fetch(`${base}/data/catalog.json`, { headers: { 'If-Modified-Since': lastMod } });
    bCheck.check('/data/catalog.json Last-Modified → 304', data304b.status === 304);
    const dataHead = await fetch(`${base}/data/catalog.json`, { method: 'HEAD' });
    bCheck.check('/data/catalog.json HEAD 200 无 body', dataHead.status === 200 && (await dataHead.text()) === '');

    const home = await fetch(`${base}/`);
    bCheck.check('静态托管 / 返回 index.html', home.status === 200 && (await home.text()).toLowerCase().includes('<!doctype html'));
    const apk = health.body?.apk?.[0];
    if (apk) {
      const dl = await fetch(`${base}${apk.url}`, { method: 'HEAD' });
      bCheck.check('/download/ 复用 release/ 下 APK', dl.status === 200 && /attachment/i.test(String(dl.headers.get('content-disposition') || '')), `${apk.name}`);
    } else {
      bCheck.skip('/download/ APK 检查', 'release/ 下没有 APK');
    }
    const dl404 = await fetch(`${base}/download/nope.apk`);
    bCheck.check('/download/ 缺失文件 404', dl404.status === 404);
    const api404 = await httpJson(`${base}/api/unknown`);
    bCheck.check('未知 /api/* → 404 JSON', api404.res.status === 404 && api404.body?.error === 'not-found');
    const method405 = await fetch(`${base}/api/refresh`);
    bCheck.check('GET /api/refresh → 405', method405.status === 405);

    const sse = await openSse(base);
    await waitFor(() => sse.events.some((e) => e.event === 'catalog-updated'), 6000);
    bCheck.check('SSE 连接即收到 hello + catalog-updated', sse.events.some((e) => e.event === 'hello') && sse.events.some((e) => e.event === 'catalog-updated' && e.data?.catalog?.etag === dataEtag), sse.events.map((e) => e.event).join(','));

    // 模拟 App Store 调价：bilibili 大会员连续包月 → 基线 - 3
    mockHandle.state.prices['bilibili-big-auto-month'] = biliBase - 3;
    const refresh1 = await httpJson(`${base}/api/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app: 'bilibili' }),
    });
    bCheck.check('POST /api/refresh 200 且返回 changedPlans', refresh1.res.status === 200 && refresh1.body?.ok === true && refresh1.body?.state?.changedPlans?.some((p) => p.planId === 'bilibili-big-auto-month' && p.newPrice === biliBase - 3), `status=${refresh1.res.status} changed=${JSON.stringify(refresh1.body?.state?.changedPlans)}`);
    const evNew = await waitFor(() => sse.events.find((e) => e.event === 'catalog-updated' && e.data?.catalog?.etag && e.data.catalog.etag !== dataEtag), 8000);
    bCheck.check('刷新完成后 SSE 推送 catalog-updated（新 ETag）', Boolean(evNew), evNew ? `liveVersion=${evNew.data?.catalog?.liveVersion} changed=${JSON.stringify(evNew.data?.stats?.changedPlanIds)}` : 'no event');
    bCheck.check('SSE 事件携带 updatedAt/liveVersion/stats', Boolean(evNew?.data?.catalog?.updatedAt && evNew?.data?.catalog?.liveVersion != null && evNew?.data?.stats), JSON.stringify({ updatedAt: evNew?.data?.catalog?.updatedAt, liveVersion: evNew?.data?.catalog?.liveVersion }));
    const data2 = await fetch(`${base}/data/catalog.json`);
    const data2Etag = data2.headers.get('etag');
    const data2Json = await data2.json();
    const biliPlanServer = data2Json.services.find((s) => s.id === 'bilibili')?.plans.find((p) => p.id === 'bilibili-big-auto-month');
    bCheck.check('新价格库 ETag 变化且价格已更新', data2Etag !== dataEtag && biliPlanServer?.price === biliBase - 3, `etag=${data2Etag} price=${biliPlanServer?.price}`);
    bCheck.check('价格变化写入 history 与 price-history.json', (biliPlanServer?.history ?? []).some((h) => h.price === biliBase - 3) && readJson(path.join(dirs.server, 'price-history.json')).events.some((e) => e.planId === 'bilibili-big-auto-month' && e.newPrice === biliBase - 3));
    const histLenAfter = readJson(path.join(dirs.server, 'price-history.json')).events.length;
    const refresh2 = await httpJson(`${base}/api/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'bilibili' }) });
    bCheck.check('无变化再次刷新：changed=0 且不追加 history', refresh2.res.status === 200 && refresh2.body?.state?.coverage?.plansChanged === 0 && readJson(path.join(dirs.server, 'price-history.json')).events.length === histLenAfter);
    // 失败回退
    const etagBeforeFail = (await fetch(`${base}/api/catalog`)).headers.get('etag');
    mockHandle.state.failApps.add('414603431');
    const failRes = await httpJson(`${base}/api/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'qqmusic' }) });
    const dataAfterFail = await fetch(`${base}/api/catalog`);
    bCheck.check('刷新失败返回 500 且旧价格库保持不变', failRes.res.status === 500 && failRes.body?.ok === false && dataAfterFail.headers.get('etag') === etagBeforeFail, `status=${failRes.res.status} error=${String(failRes.body?.error || '').slice(0, 80)}`);
    bCheck.check('失败通过 SSE 通知 refresh-failed', Boolean(await waitFor(() => sse.events.find((e) => e.event === 'refresh-failed'), 4000)));
    mockHandle.state.failApps.delete('414603431');

    // =========================================================================
    // C. 浏览器端：SSE 自动更新 + 保留关注/目标价/本机记录；SSE 失败退回轮询
    // =========================================================================
    const C = { name: 'C 客户端自动拉取', results: [] };
    const cCheck = checks(C);
    let browser = null;
    if (BROWSER && fs.existsSync(CHROME) && fs.existsSync(path.join(DIST, 'index.html'))) {
      try {
        const { chromium } = await import('playwright-core');
        browser = await chromium.launch({ executablePath: CHROME, headless: true });
        browserHandle = browser;
        const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN', serviceWorkers: 'block' });
        const watch = [
          {
            serviceId: 'bilibili',
            planId: 'bilibili-big-auto-month',
            followedAt: '2026-12-01T08:00:00.000Z',
            priceAtFollow: biliBase,
            targetPrice: biliBase - 4,
          },
        ];
        await ctx.addInitScript(
          ({ watchlist, pollMs }) => {
            if (!localStorage.getItem('huiyuan.watchlist.v1')) localStorage.setItem('huiyuan.watchlist.v1', JSON.stringify(watchlist));
            window.__HUIYUAN_LIVE_POLL_MS__ = pollMs;
          },
          { watchlist: watch, pollMs: 1200 },
        );
        const page = await ctx.newPage();
        const consoleErrors = [];
        page.on('console', (m) => {
          if (m.type() === 'error') consoleErrors.push(m.text());
        });
        page.on('pageerror', (e) => consoleErrors.push(`pageerror: ${e.message}`));
        await page.goto(`${base}/#/watchlist`, { waitUntil: 'domcontentloaded' });
        await page.waitForSelector('.watch-card', { timeout: 15000 });
        const initialText = await page.locator('.watch-card').first().innerText();
        cCheck.check('页面加载后展示当前价（模拟调价后）', initialText.includes(String(biliBase - 3)), initialText.replace(/\n/g, ' ').slice(0, 80));
        const modeSse = await waitFor(async () => (await page.evaluate(() => document.documentElement.dataset.liveMode)) === 'sse', 8000);
        cCheck.check('live-server 下接入 SSE（data-live-mode=sse）', modeSse === true, `mode=${await page.evaluate(() => document.documentElement.dataset.liveMode)}`);
        const syncAt1 = await page.evaluate(() => document.documentElement.dataset.liveSyncAt || '');
        // SSE 推送新价格：bilibili 再降到 基线 - 5，目标价 基线 - 4 达成
        mockHandle.state.prices['bilibili-big-auto-month'] = biliBase - 5;
        const push = await httpJson(`${base}/api/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'bilibili' }) });
        cCheck.check('服务端刷新成功并触发 SSE', push.res.status === 200 && push.body?.ok === true);
        const updated = await waitFor(async () => {
          const text = await page.locator('.watch-card').first().innerText();
          return text.includes('已达目标价') && text.includes(`¥${biliBase - 5}`) ? text : false;
        }, 12_000);
        cCheck.check('SSE 推送后页面自动更新（价格与到价提醒）', Boolean(updated), updated ? String(updated).replace(/\n/g, ' ').slice(0, 100) : 'timeout');
        cCheck.check('关注清单/目标价未丢失', Boolean(updated?.includes('较关注时省 ¥5')));
        const stored = await page.evaluate(() => ({
          watchlist: JSON.parse(localStorage.getItem('huiyuan.watchlist.v1') || '[]'),
          priceLog: JSON.parse(localStorage.getItem('huiyuan.pricelog.v1') || '{}'),
          liveMode: document.documentElement.dataset.liveMode,
          liveSyncAt: document.documentElement.dataset.liveSyncAt || '',
        }));
        cCheck.check('localStorage 关注条目保留 planId 与 targetPrice', stored.watchlist.length === 1 && stored.watchlist[0].planId === 'bilibili-big-auto-month' && stored.watchlist[0].targetPrice === biliBase - 4, JSON.stringify(stored.watchlist[0]));
        cCheck.check('本机价格记录追加新低点', Array.isArray(stored.priceLog['bilibili-big-auto-month']) && stored.priceLog['bilibili-big-auto-month'].some((p) => p.price === biliBase - 5), JSON.stringify(stored.priceLog['bilibili-big-auto-month']));
        cCheck.check('同步后 liveMode=sse 且 lastLiveSyncAt 更新', stored.liveMode === 'sse' && stored.liveSyncAt && stored.liveSyncAt !== syncAt1, `syncAt=${stored.liveSyncAt}`);
        cCheck.check('SSE 流程无控制台错误', consoleErrors.length === 0, consoleErrors.join(' | ').slice(0, 200));
        await ctx.close();

        // --- 轮询回退：阻断 /api/events，SSE 失败后靠 1.2s 轮询拉取 ---
        const ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'zh-CN', serviceWorkers: 'block' });
        await ctx2.addInitScript(
          ({ watchlist, pollMs }) => {
            if (!localStorage.getItem('huiyuan.watchlist.v1')) localStorage.setItem('huiyuan.watchlist.v1', JSON.stringify(watchlist));
            window.__HUIYUAN_LIVE_POLL_MS__ = pollMs;
          },
          { watchlist: [{ ...watch[0], targetPrice: biliBase - 6 }], pollMs: 1200 },
        );
        const page2 = await ctx2.newPage();
        await page2.route('**/api/events', (route) => route.abort());
        const errors2 = [];
        page2.on('pageerror', (e) => errors2.push(e.message));
        await page2.goto(`${base}/#/watchlist`, { waitUntil: 'domcontentloaded' });
        await page2.waitForSelector('.watch-card', { timeout: 15000 });
        const modePoll = await waitFor(async () => (await page2.evaluate(() => document.documentElement.dataset.liveMode)) === 'poll', 8000);
        cCheck.check('SSE 不可用时自动退回轮询（data-live-mode=poll）', modePoll === true, `mode=${await page2.evaluate(() => document.documentElement.dataset.liveMode)}`);
        mockHandle.state.prices['bilibili-big-auto-month'] = biliBase - 7;
        const push2 = await httpJson(`${base}/api/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ app: 'bilibili' }) });
        const polled = await waitFor(async () => {
          const text = await page2.locator('.watch-card').first().innerText();
          return text.includes('已达目标价') && text.includes(`¥${biliBase - 7}`) ? text : false;
        }, 12_000);
        cCheck.check('轮询在无 SSE 时自动拉取价格更新', push2.res.status === 200 && Boolean(polled), polled ? String(polled).replace(/\n/g, ' ').slice(0, 100) : 'timeout');
        cCheck.check('轮询更新后关注/目标价仍保留', Boolean(polled?.includes('较关注时省 ¥7')));
        cCheck.check('轮询流程无页面错误', errors2.length === 0, errors2.join(' | ').slice(0, 200));
        await ctx2.close();
      } catch (err) {
        cCheck.check('浏览器端验收执行', false, String(err?.message || err).slice(0, 300));
      } finally {
        if (browser) {
          try {
            await browser.close();
          } catch {
            // ignore
          }
          browserHandle = null;
          browser = null;
        }
      }
    } else {
      cCheck.skip('浏览器端自动拉取验收', !BROWSER ? '--no-browser' : '未找到 Chrome 或 dist/index.html（请先 pnpm build）');
    }
    sse.close();
  } finally {
    await stopLiveServer(serverMain);
  }

  // =========================================================================
  // D. token 鉴权 + 后台定时刷新
  // =========================================================================
  const D = { name: 'D 鉴权/定时刷新', results: [] };
  const dCheck = checks(D);
  let serverToken = null;
  let serverAuto = null;
  try {
    await runCli(['--data-dir=' + dirs.token, '--seed=' + SRC_CATALOG, '--api-base=' + mockHandle.base, '--app=iqiyi', '--delay=0', '--app-delay=0']);
    serverToken = await startLiveServer({ port: tokenPort, dataDir: dirs.token, apiBase: mockHandle.base, extra: ['--no-refresh', '--token=qa-secret'], label: 'live-server-token' });
    const noToken = await httpJson(`${serverToken.base}/api/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
    dCheck.check('配置 token 后无 token → 401', noToken.res.status === 401, `status=${noToken.res.status}`);
    const wrongToken = await httpJson(`${serverToken.base}/api/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer wrong' }, body: '{}' });
    dCheck.check('错误 token → 401', wrongToken.res.status === 401);
    const withToken = await httpJson(`${serverToken.base}/api/refresh`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer qa-secret' }, body: JSON.stringify({ app: 'iqiyi' }) });
    dCheck.check('正确 token → 200 且刷新成功', withToken.res.status === 200 && withToken.body?.ok === true, `status=${withToken.res.status}`);
    const healthNoAuth = await httpJson(`${serverToken.base}/api/health`);
    dCheck.check('/api/health 无需 token', healthNoAuth.res.status === 200 && healthNoAuth.body?.refresh?.tokenRequired === true);
  } finally {
    await stopLiveServer(serverToken);
  }
  try {
    serverAuto = await startLiveServer({
      port: autoPort,
      dataDir: dirs.auto,
      apiBase: mockHandle.base,
      extra: ['--refresh-interval=0.03', '--auto-app=bilibili,iqiyi'],
      label: 'live-server-auto',
    });
    const first = await waitFor(async () => {
      const h = await httpJson(`${serverAuto.base}/api/health`);
      return h.body?.catalog?.source === 'live-data' && h.body?.refresh?.lastRefreshAt ? h.body : null;
    }, 20_000, 250);
    dCheck.check('启动后自动完成首次刷新', Boolean(first), first ? `lastRefreshAt=${first.refresh.lastRefreshAt} liveVersion=${first.catalog.liveVersion}` : 'timeout');
    dCheck.check('自动刷新 mode/coverage 正确（仅指定 2 个 App）', first?.liveState?.coverage?.appsChecked === 2 && first?.catalog?.liveVersion >= 1, JSON.stringify({ appsChecked: first?.liveState?.coverage?.appsChecked, plansMatched: first?.liveState?.coverage?.plansMatched, liveVersion: first?.catalog?.liveVersion }));
    dCheck.check('nextRefreshAt 已按间隔排程', Boolean(first?.refresh?.nextRefreshAt), first?.refresh?.nextRefreshAt || '');
    const second = await waitFor(async () => {
      const h = await httpJson(`${serverAuto.base}/api/health`);
      // 同时等待 liveVersion 与 lastRefreshAt 更新，避免 catalog 已更新而 live-state 尚未落盘的瞬时竞态
      const versionAdvanced = Number(h.body?.catalog?.liveVersion) >= 2;
      const refreshAdvanced = Boolean(h.body?.refresh?.lastRefreshAt) && h.body.refresh.lastRefreshAt !== first?.refresh?.lastRefreshAt;
      return versionAdvanced && refreshAdvanced ? h.body : null;
    }, 15_000, 300);
    dCheck.check('按间隔触发下一次后台刷新（liveVersion 递增）', Boolean(second), second ? `liveVersion=${second.catalog.liveVersion}` : 'timeout');
    dCheck.check('自动刷新后 lastRefreshAt 更新', Boolean(second?.refresh?.lastRefreshAt && first?.refresh?.lastRefreshAt && second.refresh.lastRefreshAt !== first.refresh.lastRefreshAt));
  } finally {
    await stopLiveServer(serverAuto);
  }
  // D2) --no-startup-refresh 只跳过启动刷新，仍必须保留定时刷新（回归：此前漏排程导致永不自动刷新）
  let serverAutoNoStartup = null;
  try {
    serverAutoNoStartup = await startLiveServer({
      port: autoNoStartupPort,
      dataDir: dirs.autoNoStartup,
      apiBase: mockHandle.base,
      extra: ['--no-startup-refresh', '--refresh-interval=0.03', '--auto-app=iqiyi'],
      label: 'live-server-no-startup',
    });
    await sleep(450);
    const initial = await httpJson(`${serverAutoNoStartup.base}/api/health`);
    dCheck.check(
      '--no-startup-refresh 不立即刷新但保留下一次排程',
      !initial.body?.refresh?.lastRefreshAt && Boolean(initial.body?.refresh?.nextRefreshAt),
      JSON.stringify({ lastRefreshAt: initial.body?.refresh?.lastRefreshAt, nextRefreshAt: initial.body?.refresh?.nextRefreshAt }),
    );
    const later = await waitFor(async () => {
      const h = await httpJson(`${serverAutoNoStartup.base}/api/health`);
      return h.body?.refresh?.lastRefreshAt ? h.body : null;
    }, 15_000, 300);
    dCheck.check(
      '--no-startup-refresh 到点后自动刷新',
      Boolean(later),
      later ? `lastRefreshAt=${later.refresh.lastRefreshAt} liveVersion=${later.catalog?.liveVersion}` : 'timeout',
    );
  } finally {
    await stopLiveServer(serverAutoNoStartup);
  }

  // =========================================================================
  // E. 真实 App Store 抓取（≥5 个应用）
  // =========================================================================
  const E = { name: 'E 真实抓取', results: [] };
  const eCheck = checks(E);
  if (ONLINE) {
    const runOnline = await runCli(
      [
        `--data-dir=${dirs.online}`,
        `--seed=${SRC_CATALOG}`,
        '--app=iqiyi,bilibili,qqmusic,jianying,keep',
        '--max-pages=8',
        '--delay=650',
        '--app-delay=150',
        '--timeout=15000',
        '--retries=4',
      ],
      { timeoutMs: 240_000 },
    );
    const statePath = path.join(dirs.online, 'live-state.json');
    if (runOnline.code === 0 && fs.existsSync(statePath)) {
      const st = readJson(statePath);
      eCheck.check('真实抓取 5 个应用成功（exit 0）', st.coverage.appsSucceeded === 5 && st.coverage.appsFailed === 0, `apps=${st.coverage.appsSucceeded}/${st.coverage.targetedApps} plans=${st.coverage.plansMatched}/${st.coverage.targetedPlans}`);
      eCheck.check('真实映射匹配 ≥ 20 个 App Store 方案', st.coverage.plansMatched >= 20, `matched=${st.coverage.plansMatched} changed=${st.coverage.plansChanged} unmatched=${st.coverage.plansUnmatched}`);
      eCheck.check('真实抓取得到有效价格变化/或零变化均可解释', st.coverage.plansMatched + st.coverage.plansUnmatched === st.coverage.targetedPlans || st.coverage.plansFailed > 0);
      console.log(`  [在线] matched=${st.coverage.plansMatched}/${st.coverage.targetedPlans} changed=${st.coverage.plansChanged} unmatched=${st.coverage.plansUnmatched} failedApps=${st.coverage.appsFailed}`);
      if (st.changedPlans.length) console.log(`  [在线] 价格变化：${st.changedPlans.map((p) => `${p.serviceId}/${p.planId} ¥${p.oldPrice}→¥${p.newPrice}`).join('；')}`);
      if (st.unmatchedPlans.length) console.log(`  [在线] 未匹配：${st.unmatchedPlans.map((p) => `${p.serviceId}/${p.planId}(${p.reason})`).join('；')}`);
    } else {
      eCheck.skip('真实 App Store 抓取（网络/限流不可用）', `exit=${runOnline.code} ${String(runOnline.stderr || runOnline.stdout).slice(-160)}`);
    }
  } else {
    eCheck.skip('真实 App Store 抓取', '--no-online');
  }

  // =========================================================================
  // 汇总
  // =========================================================================
  const failed = results.filter((r) => !r.ok);
  const skipped = results.filter((r) => r.skipped);
  console.log(`\n==== QA-LIVE 结果：${results.length - failed.length - skipped.length}/${results.length - skipped.length} 通过${skipped.length ? `，${skipped.length} 项 SKIP` : ''} ====`);
  for (const s of skipped) console.log(`SKIP: [${s.section}] ${s.name} — ${s.detail}`);
  if (failed.length) {
    for (const f of failed) console.log(`FAILED: [${f.section}] ${f.name} — ${f.detail}`);
    exitCode = 1;
  }
  return exitCode;
}

// ---------------------------------------------------------------------------
// 清理 & 入口
// ---------------------------------------------------------------------------

let cleaned = false;
async function cleanup() {
  if (cleaned) return;
  cleaned = true;
  if (browserHandle) {
    try {
      await browserHandle.close();
    } catch {
      // ignore
    }
  }
  for (const server of [...servers]) {
    try {
      await stopChild(server.child, 1500);
    } catch {
      // ignore
    }
  }
  servers.clear();
  for (const child of [...children]) {
    try {
      child.kill('SIGTERM');
    } catch {
      // ignore
    }
  }
  if (mockHandle) {
    try {
      await mockHandle.close();
    } catch {
      // ignore
    }
    mockHandle = null;
  }
  if (!KEEP) {
    await sleep(300);
    try {
      await fsp.rm(TEMP_ROOT, { recursive: true, force: true, maxRetries: 3, retryDelay: 300 });
    } catch {
      // Windows 文件占用时忽略
    }
  } else {
    console.log(`[qa] 保留临时目录：${TEMP_ROOT}`);
  }
}

process.on('SIGINT', async () => {
  await cleanup();
  process.exit(130);
});
process.on('SIGTERM', async () => {
  await cleanup();
  process.exit(143);
});

let code = 1;
try {
  code = await main();
} catch (err) {
  console.error('[qa] 验收脚本异常：', err?.stack || err);
  code = 1;
} finally {
  await cleanup();
  process.exit(code);
}
