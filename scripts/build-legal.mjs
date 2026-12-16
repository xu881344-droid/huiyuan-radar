#!/usr/bin/env node
/**
 * 把 docs/legal/*.md 渲染为可部署的静态页面 public/legal/*.html。
 * 运营主体、邮箱、APP 备案号等统一从 legal.config.json 读取；
 * 未填写的字段会保留提示并在页面顶部显示警告，避免误提交。
 *
 * 用法：填写 legal.config.json → node scripts/build-legal.mjs → 部署 / 重新构建
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const SRC = path.join(ROOT, 'docs', 'legal');
const OUT = path.join(ROOT, 'public', 'legal');
const CONFIG = path.join(ROOT, 'legal.config.json');

const PAGES = [
  { file: 'privacy-policy', out: 'privacy.html', title: '隐私政策', nav: '隐私政策' },
  { file: 'user-agreement', out: 'terms.html', title: '用户协议', nav: '用户协议' },
  { file: 'support', out: 'support.html', title: '帮助与支持', nav: '帮助与支持' },
];

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function inline(text) {
  let s = escapeHtml(text);
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  const anchors = [];
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_m, label, url) => {
    anchors.push(`<a href="${url}" target="_blank" rel="noreferrer">${label}</a>`);
    return `\u0000${anchors.length - 1}\u0000`;
  });
  const emails = [];
  s = s.replace(/([A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,})/g, (m) => {
    emails.push(`<a href="mailto:${m}">${m}</a>`);
    return `\u0001${emails.length - 1}\u0001`;
  });
  s = s.replace(/(https?:\/\/[^\s<>"'，。；）)]+)/g, '<a href="$1" target="_blank" rel="noreferrer">$1</a>');
  s = s.replace(/\u0000(\d+)\u0000/g, (_m, index) => anchors[Number(index)]);
  s = s.replace(/\u0001(\d+)\u0001/g, (_m, index) => emails[Number(index)]);
  return s;
}

function markdownToHtml(markdown) {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n');
  let html = '';
  let paragraph = [];
  let listType = null;
  let listItems = [];
  let quote = [];

  const flushParagraph = () => {
    if (!paragraph.length) return;
    html += `<p>${inline(paragraph.join(' '))}</p>\n`;
    paragraph = [];
  };
  const flushList = () => {
    if (!listType) return;
    html += `<${listType}>${listItems.map((item) => `<li>${inline(item)}</li>`).join('')}</${listType}>\n`;
    listType = null;
    listItems = [];
  };
  const flushQuote = () => {
    if (!quote.length) return;
    html += `<blockquote>${quote.map((item) => `<p>${inline(item)}</p>`).join('')}</blockquote>\n`;
    quote = [];
  };
  const flushAll = () => {
    flushParagraph();
    flushList();
    flushQuote();
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    if (heading) {
      flushAll();
      const level = heading[1].length;
      html += `<h${level}>${inline(heading[2])}</h${level}>\n`;
      continue;
    }
    if (/^>\s?/.test(line)) {
      flushParagraph();
      flushList();
      quote.push(line.replace(/^>\s?/, ''));
      continue;
    }
    if (!line.trim()) {
      flushAll();
      continue;
    }
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    if (bullet) {
      flushParagraph();
      flushQuote();
      if (listType && listType !== 'ul') flushList();
      listType = 'ul';
      listItems.push(bullet[1]);
      continue;
    }
    const ordered = /^\d+\.\s+(.*)$/.exec(line);
    if (ordered) {
      flushParagraph();
      flushQuote();
      if (listType && listType !== 'ol') flushList();
      listType = 'ol';
      listItems.push(ordered[1]);
      continue;
    }
    flushList();
    flushQuote();
    paragraph.push(line.trim());
  }
  flushAll();
  return html;
}

function formatDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!match) return { year: '2026', month: '【月】', day: '【日】', text: '2026年【月】【日】' };
  return {
    year: match[1],
    month: String(Number(match[2])),
    day: String(Number(match[3])),
    text: `${match[1]}年${Number(match[2])}月${Number(match[3])}日`,
  };
}

function buildReplaceMap(config) {
  const date = formatDate(config.effectiveDate);
  const operator = config.operator || '【待填写：开发者主体名称】';
  const email = config.email || '【待填写：联系邮箱】';
  const icp = config.icp || '【待填写：APP备案号】';
  const privacyUrl = config.privacyUrl || '【待填写：隐私政策链接】';
  const supportUrl = config.supportUrl || '【待填写：支持页链接】';
  return {
    '【开发者主体名称 / 个人姓名】': operator,
    '【开发者主体名称】': operator,
    '【support@example.com】': email,
    '【待取得后填写，如 京ICP备XXXXXXXX号-XA】': icp,
    '【待取得后填写】': icp,
    '【12】': date.month,
    '【__】': date.day,
    '【运营者所在地】': config.jurisdiction || '【待填写：运营者所在地】',
    '【公开的隐私政策链接】': privacyUrl,
    '【公开链接】': privacyUrl,
    '【15】': String(config.responseDays ?? 15),
    '【30】': String(config.retentionDays ?? 30),
  };
}

const css = `/* 会员雷达法务页面 · 与主应用一致的视觉语言 */
:root {
  --bg: #f4f3ee;
  --surface: #ffffff;
  --ink: #161915;
  --ink-soft: #3d413b;
  --muted: #7b7e76;
  --line: #e8e6df;
  --accent: #2b5bff;
  --lime: #d9f36b;
  --dark: #121713;
  --cream: #f8f5e9;
}
* { box-sizing: border-box; }
body {
  margin: 0;
  background: var(--bg);
  color: var(--ink);
  font-family: 'Manrope', -apple-system, BlinkMacSystemFont, 'PingFang SC', 'HarmonyOS Sans SC', 'MiSans', 'Microsoft YaHei', sans-serif;
  font-size: 15px;
  line-height: 1.75;
  -webkit-font-smoothing: antialiased;
}
a { color: var(--accent); text-decoration: none; }
a:hover { text-decoration: underline; }
.legal-top {
  background: var(--dark);
  color: var(--cream);
  padding: 18px 20px;
}
.legal-top__inner {
  max-width: 760px;
  margin: 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
}
.legal-brand {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: var(--cream);
  font-weight: 800;
  font-size: 17px;
  letter-spacing: -0.02em;
}
.legal-brand img { width: 30px; height: 30px; border-radius: 9px; }
.legal-nav { display: flex; gap: 14px; flex-wrap: wrap; font-size: 13px; }
.legal-nav a { color: rgba(248, 245, 233, 0.72); }
.legal-nav a.is-current { color: var(--lime); font-weight: 700; }
.legal-wrap { max-width: 760px; margin: 0 auto; padding: 26px 18px 56px; }
.legal-card {
  background: var(--surface);
  border: 1px solid var(--line);
  border-radius: 24px;
  padding: 28px 26px;
  box-shadow: 0 10px 28px rgba(22, 25, 21, 0.05);
}
.legal-warning {
  margin-bottom: 18px;
  padding: 12px 14px;
  border-radius: 14px;
  border: 1px solid #f2e1b9;
  background: #fff7e6;
  color: #8a5a00;
  font-size: 13px;
  line-height: 1.6;
}
.legal-card h1 { margin: 0 0 8px; font-size: clamp(26px, 5vw, 34px); line-height: 1.15; letter-spacing: -0.035em; }
.legal-meta { display: flex; flex-wrap: wrap; gap: 6px 16px; margin: 4px 0 20px; padding-bottom: 14px; border-bottom: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.legal-meta strong { color: var(--ink-soft); font-weight: 600; }
.legal-card h2 { margin: 30px 0 10px; font-size: 19px; line-height: 1.3; letter-spacing: -0.02em; }
.legal-card h3 { margin: 22px 0 8px; font-size: 16px; }
.legal-card p { margin: 0 0 12px; color: var(--ink-soft); }
.legal-card ul, .legal-card ol { margin: 0 0 14px; padding-left: 22px; color: var(--ink-soft); }
.legal-card li { margin-bottom: 5px; }
.legal-card strong { color: var(--ink); font-weight: 800; }
.legal-card blockquote {
  margin: 0 0 20px;
  padding: 12px 14px;
  background: #f8f7f3;
  border: 1px solid var(--line);
  border-radius: 14px;
  color: var(--muted);
  font-size: 13px;
}
.legal-card blockquote p { margin: 0; color: var(--muted); }
.legal-card code { padding: 1px 5px; border-radius: 5px; background: #f8f7f3; border: 1px solid var(--line); font-size: 13px; }
.legal-foot {
  max-width: 760px;
  margin: 18px auto 0;
  padding: 0 18px;
  color: var(--muted);
  font-size: 12px;
  line-height: 1.8;
}
.legal-foot a { color: var(--ink-soft); text-decoration: underline; text-underline-offset: 2px; }
@media (max-width: 560px) {
  .legal-card { padding: 22px 18px; border-radius: 20px; }
  .legal-wrap { padding-top: 18px; }
}
@media (prefers-color-scheme: dark) {
  /* 法务页面固定浅色，确保与 App 的浅色主题一致 */
}
`;

await fs.mkdir(OUT, { recursive: true });
let config = {};
try {
  config = JSON.parse((await fs.readFile(CONFIG, 'utf8')).replace(/^\uFEFF/, ''));
} catch {
  console.warn('[legal] 未找到 legal.config.json，使用占位内容生成模板');
}
const replaceMap = buildReplaceMap(config);
let hasPlaceholders = false;

for (const page of PAGES) {
  let markdown = await fs.readFile(path.join(SRC, `${page.file}.md`), 'utf8');
  for (const [token, value] of Object.entries(replaceMap)) markdown = markdown.split(token).join(value);
  let body = markdownToHtml(markdown);
  // 在标题下注入统一的元信息（生效日期/运营者/联系邮箱/备案号）
  const date = formatDate(config.effectiveDate);
  const metaItems = [
    `<span><strong>${page.file === 'support' ? '更新日期' : '生效日期'}：</strong>${date.text}</span>`,
    `<span><strong>运营者：</strong>${escapeHtml(config.operator || '【待填写：开发者主体名称】')}</span>`,
    `<span><strong>联系邮箱：</strong>${config.email ? `<a href="mailto:${escapeHtml(config.email)}">${escapeHtml(config.email)}</a>` : '【待填写：联系邮箱】'}</span>`,
    `<span><strong>APP 备案号：</strong>${config.icp ? `<a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer">${escapeHtml(config.icp)}</a>` : '【待填写：APP备案号】'}</span>`,
  ];
  body = body.replace(/<\/h1>\s*/, `</h1>\n<div class="legal-meta">${metaItems.join('')}</div>\n`);
  if (/【[^】]*】/.test(body)) hasPlaceholders = true;
  const nav = PAGES.map(
    (item) => `<a href="./${item.out}" class="${item.out === page.out ? 'is-current' : ''}">${item.nav}</a>`,
  ).join('');
  const operatorLine = config.operator ? `运营主体：${escapeHtml(config.operator)}` : '';
  const emailLine = config.email ? `联系邮箱：<a href="mailto:${escapeHtml(config.email)}">${escapeHtml(config.email)}</a>` : '';
  const icpLine = config.icp ? `APP 备案号：<a href="https://beian.miit.gov.cn/" target="_blank" rel="noreferrer">${escapeHtml(config.icp)}</a>` : '';
  const html = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <meta name="theme-color" content="#F4F4F0" />
  <meta name="robots" content="index,follow" />
  <title>${escapeHtml(page.title)} · 会员雷达</title>
  <link rel="icon" href="../favicon.svg" type="image/svg+xml" />
  <link rel="stylesheet" href="./legal.css" />
</head>
<body>
  <header class="legal-top">
    <div class="legal-top__inner">
      <a class="legal-brand" href="../"><img src="../icons/icon-192.png" alt="" />会员雷达</a>
      <nav class="legal-nav" aria-label="法务页面">${nav}</nav>
    </div>
  </header>
  <main class="legal-wrap">
    ${hasPlaceholders ? '<div class="legal-warning">本页仍含待填写信息。请先在 legal.config.json 中补充运营主体、联系邮箱、APP 备案号等，再运行 node scripts/build-legal.mjs 重新生成，之后才可用于 App Store 提交。</div>' : ''}
    <article class="legal-card">
      ${body}
    </article>
  </main>
  <footer class="legal-foot">
    ${[operatorLine, emailLine, icpLine].filter(Boolean).join(' · ')}
    ${operatorLine ? '<br />' : ''}会员雷达 · 国产应用会员价格与关注清单
  </footer>
</body>
</html>
`;
  await fs.writeFile(path.join(OUT, page.out), html, 'utf8');
}

// 法务首页
const indexHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
  <title>会员雷达 · 法务与支持</title>
  <link rel="stylesheet" href="./legal.css" />
</head>
<body>
  <header class="legal-top"><div class="legal-top__inner"><a class="legal-brand" href="../"><img src="../icons/icon-192.png" alt="" />会员雷达</a></div></header>
  <main class="legal-wrap">
    <article class="legal-card">
      <h1>法务与支持</h1>
      <p>会员雷达是国产应用会员价格与关注清单工具。我们只做价格信息展示与提醒，不销售会员、不代充值、不提供支付服务。</p>
      <ul>
        <li><a href="./privacy.html">隐私政策</a> —— 我们如何处理（以及不处理）你的信息</li>
        <li><a href="./terms.html">用户协议</a> —— 使用本应用的权利与边界</li>
        <li><a href="./support.html">帮助与支持</a> —— 常见问题与联系方式</li>
      </ul>
      <p>如需反馈价格、纠错或商务联系，请发送邮件至 ${config.email ? `<a href="mailto:${escapeHtml(config.email)}">${escapeHtml(config.email)}</a>` : '【待填写：联系邮箱】'}。</p>
    </article>
  </main>
  <footer class="legal-foot">会员雷达 · 国产应用会员价格与关注清单</footer>
</body>
</html>
`;
await fs.writeFile(path.join(OUT, 'index.html'), indexHtml, 'utf8');
await fs.writeFile(path.join(OUT, 'legal.css'), css, 'utf8');

console.log(`[legal] 已生成 public/legal/：${PAGES.map((p) => p.out).join('、')}、index.html`);
if (hasPlaceholders) {
  console.log('[legal] 提示：页面仍含【待填写】字段；填写 legal.config.json 后重新运行本脚本即可。');
}
if (!config.icp || !config.privacyUrl || !config.supportUrl) {
  console.log('[legal] 提示：icp / privacyUrl / supportUrl 尚未配置，App 内页脚不会显示备案或政策链接。');
}
