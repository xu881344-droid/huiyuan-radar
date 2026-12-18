#!/usr/bin/env node
/**
 * 合并 research/*.json 为 src/data/catalog.json。
 * - 以已核验的调研文件为准，服务按 id 去重（优先级见 FILES）
 * - 补齐 App Store 图标、开发者、商店链接
 * - 统一订阅类型、金额、来源与排序；输出可直接供前端使用的 catalog
 */
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const RESEARCH = path.join(ROOT, 'research');
const OUT = path.join(ROOT, 'src', 'data', 'catalog.json');
const META_FILE = path.join(ROOT, 'src', 'data', 'app-meta.json');
const ICON_DIR = path.join(ROOT, 'public', 'icons', 'apps');

const FILES = [
  'media-reading.json',
  'ai.json',
  'tools-life.json',
  'extra-media-reading.json',
  'extra-tools-growth.json',
  'extra-life.json',
  'core-media.json',
  'core-ai.json',
  'core-tools-life.json',
  'extra2-creative-media.json',
  'extra2-reading-tools.json',
  'extra2-growth.json',
  'extra2-life.json',
  'extra3-video-sports.json',
  'extra3-music-reading.json',
  'extra3-tools-design.json',
  'extra3-study-parenting.json',
  'extra3-health.json',
  'extra3-ai-finance.json',
  'extra3-shopping-travel.json',
  'extra3-social-gaming.json',
  'extra3-gaps-a.json',
  'extra3-gaps-b.json',
];

const CATEGORY_ORDER = [
  'ai', 'video', 'sports', 'music', 'reading', 'tools', 'design', 'growth', 'health',
  'life', 'shopping', 'travel', 'social', 'gaming', 'parenting', 'finance',
];
// 第三轮品类细分：把已有应用迁到更准确的分类（新调研文件直接使用新分类）
const CATEGORY_MIGRATION = {
  'iqiyi-sports': 'sports', 'tencent-sports': 'sports',
  jianying: 'design', kuaiying: 'design', 'canva-cn': 'design', xingtu: 'design', meitu: 'design', gaoding: 'design',
  keep: 'health', bohe: 'health',
  'jd-plus': 'shopping', 'taobao-88vip': 'shopping', vipshop: 'shopping', pdd: 'shopping', suning: 'shopping',
  yanxuan: 'shopping', sam: 'shopping',
  ctrip: 'travel', fliggy: 'travel', tongcheng: 'travel', didi: 'travel', amap: 'travel', hello: 'travel',
};
const KIND_ORDER = ['personal', 'student', 'family', 'tv', 'bundle', 'promo', 'other'];
const CYCLES = ['month', 'quarter', 'year'];

const SERVICE_ORDER = [
  // AI
  'doubao', 'kimi', 'tongyi', 'qingyan', 'jimeng', 'kling', 'hailuo', 'wenxin', 'yuanbao', 'deepseek', 'xunfei',
  'metaso', 'xunfei-tingjian',
  // 视频
  'iqiyi', 'tencent-video', 'bilibili', 'youku', 'mango-tv', 'migu-video', 'iqiyi-sports', 'tencent-sports', 'sohu-video',
  'yangshipin', 'le-video', 'pptv', 'douyu', 'huya',
  // 音乐
  'qqmusic', 'netease-music', 'kugou', 'ximalaya', 'kuwo', 'qingting',
  'qishui', 'fanqie-changting', 'lazy-audio', 'migu-music',
  // 阅读
  'weread', 'zhihu', 'weibo', 'dedao', 'fanqie-novel', 'qidian', 'jinjiang', 'fanshu',
  'qimao', 'qq-read', 'zhangyue', 'douban-read',
  // 工具
  'baidu-netdisk', 'wps', 'quark', 'aliyun-drive', 'jianying', 'xunlei', 'baidu-wenku', 'tencent-docs',
  'camscanner', 'canva-cn', 'xingtu', 'meitu',
  '115', 'tianyi-cloud', 'weiyun', 'nutstore', 'feishu', 'dingtalk', 'tencent-meeting', 'yinxiang', 'ticktick', 'shimo',
  'gaoding', 'kuaiying',
  // 学习健康
  'youdao', 'baicizhan', 'shanbay', 'liulishuo', 'keep', 'bohe',
  'fenbi', 'huatu', 'offcn', 'study163', 'icourse163', 'daily-english', 'momo-word', 'bubei', 'eudic', 'zuoyebang',
  // 生活
  'jd-plus', 'taobao-88vip', 'meituan', 'eleme', 'ctrip', 'vipshop', 'pdd', 'hema', 'dingdong', 'tongcheng', 'fliggy',
  'sam', 'suning', 'dewu', 'kfc', 'mcd', 'luckin', 'didi', 'amap', 'hello', 'yanxuan', 'pupu', 'xiaoxiang',
];

const NAME_OVERRIDES = {
  tongyi: { name: '千问', englishName: 'Qwen', tagline: '阿里 AI 助手，通义千问 App 现名千问' },
  wenxin: { name: '文心', englishName: 'ERNIE Bot', tagline: '百度 AI 助手，原「文心一言」' },
};

const KIND_RE = {
  student: /学生|校园|教育优惠/,
  family: /家庭|亲情|亲友|多人共享|共享卡/,
  tv: /TV|电视|大屏|奇异果|酷喵|极光|云视听|银河/,
  bundle: /联合|联名|权益包|组合卡|超级吃货卡.*联合/,
  promo: /新人|首月|体验|限时特惠|新客/,
};

function normalizeKind(plan) {
  if (plan.kind && KIND_ORDER.includes(plan.kind)) return plan.kind;
  const hay = `${plan.name || ''} ${plan.tier || ''} ${plan.badge || ''} ${plan.audience || ''} ${plan.devices || ''}`;
  if (KIND_RE.student.test(hay)) return 'student';
  if (KIND_RE.family.test(hay)) return 'family';
  if (KIND_RE.tv.test(hay)) return 'tv';
  if (KIND_RE.bundle.test(hay)) return 'bundle';
  if (KIND_RE.promo.test(hay)) return 'promo';
  return 'personal';
}

function cleanString(v) {
  if (v == null) return null;
  const s = String(v).trim();
  return s.length ? s : null;
}

function cleanNumber(v) {
  const n = typeof v === 'string' ? Number(v.replace(/[^\d.]/g, '')) : Number(v);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) / 100 : null;
}

function cleanPlan(raw, serviceId, index, warnings) {
  if (!raw || typeof raw !== 'object') return null;
  const cycle = CYCLES.includes(raw.cycle) ? raw.cycle : null;
  const price = cleanNumber(raw.price);
  if (!cycle || price == null) {
    warnings.push(`${serviceId}: 方案 ${raw.name || raw.id || index} 缺少合法 cycle/price，已跳过`);
    return null;
  }
  let listPrice = cleanNumber(raw.listPrice);
  if (listPrice != null && listPrice <= price) listPrice = null;
  const provider = normalizeKind(raw);
  const rawKind = raw.kind;
  if (!rawKind || !KIND_ORDER.includes(rawKind)) {
    warnings.push(`${serviceId}: 方案 ${raw.name || raw.id} 未提供合法 kind，按名称推断为 ${provider}`);
  }
  const history = Array.isArray(raw.history)
    ? raw.history
        .map((point) => {
          const p = cleanNumber(point?.price);
          const date = cleanString(point?.date);
          if (p == null || !date) return null;
          return {
            date: date.slice(0, 10),
            price: p,
            note: cleanString(point?.note),
            sourceUrl: cleanString(point?.sourceUrl),
          };
        })
        .filter(Boolean)
    : [];

  return {
    id: cleanString(raw.id) || `${serviceId}-plan-${index + 1}`,
    name: cleanString(raw.name) || `方案 ${index + 1}`,
    tier: cleanString(raw.tier),
    cycle,
    price,
    listPrice,
    autoRenew: Boolean(raw.autoRenew),
    devices: cleanString(raw.devices),
    kind: provider,
    audience: cleanString(raw.audience) || (provider === 'personal' ? '个人' : null),
    requires: cleanString(raw.requires),
    familyMembers: Number.isFinite(Number(raw.familyMembers)) && Number(raw.familyMembers) > 0 ? Number(raw.familyMembers) : null,
    note: cleanString(raw.note),
    badge: cleanString(raw.badge),
    recommended: Boolean(raw.recommended),
    sourceUrl: cleanString(raw.sourceUrl),
    lastChecked: cleanString(raw.lastChecked) || '2026-12-15',
    confidence: cleanString(raw.confidence) || 'medium',
    history,
  };
}

function cleanService(raw, metaById, iconSet, warnings, seenPlanIds) {
  if (!raw || typeof raw !== 'object' || !cleanString(raw.id)) return null;
  const id = cleanString(raw.id);
  let category = CATEGORY_MIGRATION[id] || cleanString(raw.category);
  if (!CATEGORY_ORDER.includes(category)) {
    warnings.push(`${id}: 未知分类 ${raw.category}，归入 tools`);
    category = 'tools';
  }
  const appMeta = metaById.get(id) || null;
  const plans = [];
  const rawPlans = Array.isArray(raw.plans) ? raw.plans : [];
  rawPlans.forEach((rawPlan, index) => {
    const plan = cleanPlan(rawPlan, id, index, warnings);
    if (!plan) return;
    if (!plan.id.startsWith(`${id}-`) && !plan.id.includes(id)) {
      plan.id = `${id}-${plan.id}`;
    }
    if (seenPlanIds.has(plan.id)) {
      const original = plan.id;
      plan.id = `${id}-dup-${index + 1}`;
      warnings.push(`${id}: 方案 id 重复 (${original})，已重命名为 ${plan.id}`);
    }
    seenPlanIds.add(plan.id);
    plans.push(plan);
  });

  // 推荐方案排在最前，方便详情页默认选中后立刻看到
  const orderedPlans = plans
    .map((plan, index) => ({ plan, index }))
    .sort((a, b) => Number(b.plan.recommended) - Number(a.plan.recommended) || a.index - b.index)
    .map((entry) => entry.plan);

  // 若没有任何推荐标记，把最低月均的个人方案标为推荐
  if (orderedPlans.length > 0 && !orderedPlans.some((plan) => plan.recommended)) {
    const personal = orderedPlans.filter((plan) => plan.kind === 'personal');
    const pool = personal.length ? personal : orderedPlans;
    let best = pool[0];
    let bestMonthly = Infinity;
    for (const plan of pool) {
      const months = plan.cycle === 'year' ? 12 : plan.cycle === 'quarter' ? 3 : 1;
      const monthly = plan.price / months;
      if (monthly < bestMonthly) {
        best = plan;
        bestMonthly = monthly;
      }
    }
    best.recommended = true;
  }

  const changes = Array.isArray(raw.changes)
    ? raw.changes
        .map((change) => {
          if (!change || !cleanString(change.summary)) return null;
          return {
            date: cleanString(change.date) || '2026-12-15',
            type: cleanString(change.type) || 'other',
            summary: cleanString(change.summary),
            fromPrice: cleanNumber(change.fromPrice),
            toPrice: cleanNumber(change.toPrice),
            planName: cleanString(change.planName),
            sourceUrl: cleanString(change.sourceUrl),
            confidence: cleanString(change.confidence) || 'medium',
          };
        })
        .filter(Boolean)
    : [];

  const rawSources = Array.isArray(raw.sources) ? raw.sources : [];
  const seenUrls = new Set();
  const sources = [];
  for (const source of rawSources) {
    const url = cleanString(source?.url);
    if (!url || seenUrls.has(url)) continue;
    seenUrls.add(url);
    sources.push({
      url,
      title: cleanString(source?.title) || url,
      type: cleanString(source?.type) || 'other',
      accessedAt: cleanString(source?.accessedAt) || '2026-12-15',
    });
  }
  // 保证方案来源至少进入 sources 列表
  for (const plan of orderedPlans) {
    if (plan.sourceUrl && !seenUrls.has(plan.sourceUrl)) {
      seenUrls.add(plan.sourceUrl);
      sources.push({ url: plan.sourceUrl, title: '方案价格来源', type: 'official', accessedAt: plan.lastChecked || '2026-12-15' });
    }
  }

  const override = NAME_OVERRIDES[id] || {};
  const appName = cleanString(appMeta?.appName);
  const name = override.name || cleanString(raw.name) || appName || id;
  const iconFile = iconSet.has(id) ? `icons/apps/${id}.webp` : null;
  if (!iconFile) warnings.push(`${id}: 缺少图标 public/icons/apps/${id}.webp`);

  return {
    id,
    name,
    englishName: override.englishName || cleanString(raw.englishName) || null,
    developer: cleanString(raw.developer) || cleanString(appMeta?.artistName) || '未知开发者',
    category,
    subcategory: cleanString(raw.subcategory) || null,
    tagline: override.tagline || cleanString(raw.tagline) || cleanString(raw.description) || '',
    description: cleanString(raw.description) || cleanString(raw.tagline) || '',
    officialUrl: cleanString(raw.officialUrl) || null,
    officialPriceUrl: cleanString(raw.officialPriceUrl) || null,
    appStoreUrl: cleanString(raw.appStoreUrl) || cleanString(appMeta?.appStoreUrl) || null,
    appStoreName: appName,
    appStoreArtist: cleanString(appMeta?.artistName) || null,
    icon: iconFile,
    iconSource: cleanString(appMeta?.iconSource) || null,
    tags: Array.isArray(raw.tags) ? raw.tags.map(cleanString).filter(Boolean).slice(0, 5) : [],
    highlights: Array.isArray(raw.highlights) ? raw.highlights.map(cleanString).filter(Boolean).slice(0, 5) : [],
    isFree: orderedPlans.length === 0 ? raw.isFree !== false : false,
    freeNote: cleanString(raw.freeNote),
    priceNote: cleanString(raw.priceNote),
    plans: orderedPlans,
    sources,
    changes,
    lastChecked: cleanString(raw.lastChecked) || '2026-12-15',
    confidence: cleanString(raw.confidence) || 'medium',
  };
}

async function main() {
  const metaFile = JSON.parse(await fs.readFile(META_FILE, 'utf8'));
  const metaById = new Map((metaFile.apps || []).map((app) => [app.id, app]));
  const iconSet = new Set((await fs.readdir(ICON_DIR)).map((file) => file.replace(/\.webp$/, '')));

  const warnings = [];
  const seenServices = new Set();
  const seenPlanIds = new Set();
  const services = [];
  const usedFiles = [];

  for (const file of FILES) {
    let raw;
    try {
      raw = JSON.parse(await fs.readFile(path.join(RESEARCH, file), 'utf8'));
    } catch {
      continue;
    }
    if (!raw || !Array.isArray(raw.services)) continue;
    usedFiles.push(`${file} (${raw.services.length})`);
    for (const rawService of raw.services) {
      const service = cleanService(rawService, metaById, iconSet, warnings, seenPlanIds);
      if (!service) continue;
      if (seenServices.has(service.id)) continue;
      seenServices.add(service.id);
      services.push(service);
    }
  }

  // 排序：先按 16 个品类分组，再按人工编排顺序；未在清单中的应用按 id 追加在该品类末尾
  const orderIndex = new Map(SERVICE_ORDER.map((id, index) => [id, index]));
  const categoryIndex = new Map(CATEGORY_ORDER.map((id, index) => [id, index]));
  services.sort((a, b) => {
    const ac = categoryIndex.has(a.category) ? categoryIndex.get(a.category) : 99;
    const bc = categoryIndex.has(b.category) ? categoryIndex.get(b.category) : 99;
    const ai = orderIndex.has(a.id) ? orderIndex.get(a.id) : 9999;
    const bi = orderIndex.has(b.id) ? orderIndex.get(b.id) : 9999;
    return ac - bc || ai - bi || a.id.localeCompare(b.id);
  });
  services.forEach((service, index) => {
    service.rank = index + 1;
  });

  const totalPlans = services.reduce((sum, service) => sum + service.plans.length, 0);
  const catalog = {
    meta: {
      updatedAt: new Date().toISOString(),
      version: '0.3.0',
      researchedAt: '2026-12-15 ~ 2026-12-16',
      notes:
        '2026-12-15 ~ 2026-12-16 调研与人工复核；第三轮扩充至 16 大品类（AI/视频/体育/音乐/阅读/工具/设计/学习/健康/生活/电商/出行/社交/游戏/母婴/金融）；App Store 渠道价格可由 live 服务定时自动核验，官网活动价仍以人工复核与官方结算页为准。每个应用均附来源与最后核验日期。',
      sources: usedFiles,
      totalServices: services.length,
      totalPlans,
    },
    services,
  };
  await fs.writeFile(OUT, JSON.stringify(catalog, null, 2) + '\n', 'utf8');
  const byCategory = {};
  for (const service of services) {
    byCategory[service.category] = (byCategory[service.category] || 0) + 1;
  }
  console.log(`[merge] 写出 src/data/catalog.json：${services.length} 个应用 / ${totalPlans} 个方案`);
  console.log(`[merge] 分类：${Object.entries(byCategory).map(([k, v]) => `${k}=${v}`).join(' ')}`);
  console.log(`[merge] 来源文件：${usedFiles.join('；')}`);
  const missing = SERVICE_ORDER.filter((id) => !seenServices.has(id));
  if (missing.length) console.log(`[merge] 尚未收录（${missing.length}）：${missing.join(', ')}`);
  if (warnings.length) {
    console.log(`[merge] 提示 ${warnings.length} 条：`);
    for (const warning of warnings.slice(0, 30)) console.log('  - ' + warning);
    if (warnings.length > 30) console.log(`  ... 其余 ${warnings.length - 30} 条已省略`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
