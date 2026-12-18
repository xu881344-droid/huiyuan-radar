#!/usr/bin/env node
/**
 * 从中国区 App Store 搜索接口获取国产应用图标与基础元数据。
 * 图标仅用于识别应用，版权归各应用开发者所有。
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const ROOT = path.resolve(import.meta.dirname, '..');
const ICON_DIR = path.join(ROOT, 'public', 'icons', 'apps');
const META_FILE = path.join(ROOT, 'src', 'data', 'app-meta.json');

const APPS = [
  // AI
  { id: 'doubao', query: '豆包', expect: /豆包/ },
  { id: 'kimi', query: 'Kimi', expect: /Kimi/i },
  { id: 'wenxin', query: '文心一言', expect: /文心/ },
  { id: 'tongyi', query: '通义', expect: /通义|千问/, appId: 6466733523 },
  { id: 'yuanbao', query: '腾讯元宝', expect: /元宝/ },
  { id: 'qingyan', query: '智谱清言', expect: /智谱|清言/ },
  { id: 'deepseek', query: 'DeepSeek', expect: /DeepSeek/i },
  { id: 'xunfei', query: '讯飞星火', expect: /星火/ },
  { id: 'jimeng', query: '即梦AI', expect: /即梦/ },
  { id: 'kling', query: '可灵AI', expect: /可灵/ },
  { id: 'hailuo', query: '海螺AI', expect: /海螺/ },
  // 视频
  { id: 'iqiyi', query: '爱奇艺', expect: /爱奇艺/ },
  { id: 'tencent-video', query: '腾讯视频', expect: /腾讯视频/ },
  { id: 'youku', query: '优酷视频', expect: /优酷/ },
  { id: 'mango-tv', query: '芒果TV', expect: /芒果/ },
  { id: 'bilibili', query: '哔哩哔哩', expect: /哔哩哔哩|bilibili/i },
  { id: 'migu-video', query: '咪咕视频', expect: /咪咕/ },
  { id: 'iqiyi-sports', query: '爱奇艺体育', expect: /爱奇艺体育|体育/ },
  { id: 'tencent-sports', query: '腾讯体育', expect: /腾讯体育/ },
  { id: 'sohu-video', query: '搜狐视频', expect: /搜狐视频/ },
  // 音乐音频
  { id: 'qqmusic', query: 'QQ音乐', expect: /QQ音乐/i },
  { id: 'netease-music', query: '网易云音乐', expect: /网易云音乐/ },
  { id: 'kugou', query: '酷狗音乐', expect: /酷狗/ },
  { id: 'ximalaya', query: '喜马拉雅', expect: /喜马拉雅/ },
  { id: 'kuwo', query: '酷我音乐', expect: /酷我/ },
  { id: 'qingting', query: '蜻蜓FM', expect: /蜻蜓/ },
  // 阅读社区
  { id: 'weread', query: '微信读书', expect: /微信读书/ },
  { id: 'zhihu', query: '知乎', expect: /知乎/ },
  { id: 'weibo', query: '微博', expect: /微博/ },
  { id: 'dedao', query: '得到', expect: /得到/ },
  { id: 'fanqie-novel', query: '番茄免费小说', expect: /番茄/ },
  { id: 'qidian', query: '起点读书', expect: /起点/ },
  { id: 'jinjiang', query: '晋江小说阅读', expect: /晋江/ },
  { id: 'fanshu', query: '帆书', expect: /帆书|樊登/ },
  // 工具网盘
  { id: 'baidu-netdisk', query: '百度网盘', expect: /百度网盘/ },
  { id: 'quark', query: '夸克', expect: /夸克/ },
  { id: 'aliyun-drive', query: '阿里云盘', expect: /阿里云盘/ },
  { id: 'wps', query: 'WPS Office', expect: /WPS/i },
  { id: 'jianying', query: '剪映', expect: /剪映/ },
  { id: 'meitu', query: '美图秀秀', expect: /美图秀秀/ },
  { id: 'xunlei', query: '迅雷', expect: /迅雷/ },
  { id: 'baidu-wenku', query: '百度文库', expect: /百度文库/ },
  { id: 'tencent-docs', query: '腾讯文档', expect: /腾讯文档/ },
  { id: 'camscanner', query: '扫描全能王', expect: /扫描全能王/ },
  { id: 'canva-cn', query: 'Canva可画', expect: /Canva/i },
  { id: 'xingtu', query: '醒图', expect: /醒图/ },
  // 学习健康
  { id: 'youdao', query: '网易有道词典', expect: /有道/ },
  { id: 'baicizhan', query: '百词斩', expect: /百词斩/ },
  { id: 'shanbay', query: '扇贝单词', expect: /扇贝/ },
  { id: 'liulishuo', query: '流利说英语', expect: /流利说/ },
  { id: 'keep', query: 'Keep', expect: /Keep/i },
  { id: 'bohe', query: '薄荷健康', expect: /薄荷/ },
  // 生活电商
  { id: 'jd-plus', query: '京东', expect: /京东/ },
  { id: 'taobao-88vip', query: '淘宝', expect: /淘宝/ },
  { id: 'meituan', query: '美团', expect: /美团/ },
  { id: 'eleme', query: '饿了么', expect: /饿了么/ },
  { id: 'ctrip', query: '携程旅行', expect: /携程/ },
  { id: 'vipshop', query: '唯品会', expect: /唯品会/ },
  { id: 'pdd', query: '拼多多', expect: /拼多多/ },
  { id: 'hema', query: '盒马', expect: /盒马/ },
  { id: 'dingdong', query: '叮咚买菜', expect: /叮咚/ },
  { id: 'tongcheng', query: '同程旅行', expect: /同程/ },
  { id: 'fliggy', query: '飞猪', expect: /飞猪/ },
  // 扩充组 1：AI/创作/视频直播/音乐
  { id: 'metaso', query: '秘塔AI搜索', expect: /秘塔/ },
  { id: 'xunfei-tingjian', query: '讯飞听见', expect: /讯飞听见|听见/ },
  { id: 'gaoding', query: '稿定设计', expect: /稿定/ },
  { id: 'kuaiying', query: '快影', expect: /快影/ },
  { id: 'yangshipin', query: '央视频', expect: /央视频/ },
  { id: 'le-video', query: '乐视视频', expect: /乐视/ },
  { id: 'pptv', query: 'PP视频', expect: /PP视频|PPTV/i },
  { id: 'douyu', query: '斗鱼直播', expect: /斗鱼/ },
  { id: 'huya', query: '虎牙直播', expect: /虎牙/ },
  { id: 'qishui', query: '汽水音乐', expect: /汽水音乐/ },
  { id: 'fanqie-changting', query: '番茄畅听', expect: /番茄畅听/ },
  { id: 'lazy-audio', query: '懒人听书', expect: /懒人听书/ },
  { id: 'migu-music', query: '咪咕音乐', expect: /咪咕音乐/ },
  // 扩充组 2：阅读 + 工具
  { id: 'qimao', query: '七猫免费小说', expect: /七猫/ },
  { id: 'qq-read', query: 'QQ阅读', expect: /QQ阅读/i },
  { id: 'zhangyue', query: '掌阅', expect: /掌阅/ },
  { id: 'douban-read', query: '豆瓣阅读', expect: /豆瓣阅读|豆瓣/ },
  { id: '115', query: '115网盘', expect: /115/, appId: 1469012999 },
  { id: 'tianyi-cloud', query: '天翼云盘', expect: /天翼/ },
  { id: 'weiyun', query: '腾讯微云', expect: /微云/ },
  { id: 'nutstore', query: '坚果云', expect: /坚果云/, appId: 444442371 },
  { id: 'feishu', query: '飞书', expect: /飞书/ },
  { id: 'dingtalk', query: '钉钉', expect: /钉钉/ },
  { id: 'tencent-meeting', query: '腾讯会议', expect: /腾讯会议/ },
  { id: 'yinxiang', query: '印象笔记', expect: /印象笔记/ },
  { id: 'ticktick', query: '滴答清单', expect: /滴答/ },
  { id: 'shimo', query: '石墨文档', expect: /石墨/ },
  // 扩充组 3：学习/健康
  { id: 'fenbi', query: '粉笔', expect: /粉笔/ },
  { id: 'huatu', query: '华图在线', expect: /华图/, appId: 940376535 },
  { id: 'offcn', query: '中公教育', expect: /中公/, appId: 735754930 },
  { id: 'study163', query: '网易云课堂', expect: /网易云课堂|云课堂/ },
  { id: 'icourse163', query: '中国大学MOOC', expect: /中国大学MOOC|慕课/ },
  { id: 'daily-english', query: '每日英语听力', expect: /每日英语听力/ },
  { id: 'momo-word', query: '墨墨背单词', expect: /墨墨/ },
  { id: 'bubei', query: '不背单词', expect: /不背单词/ },
  { id: 'eudic', query: '欧路词典', expect: /欧路/ },
  { id: 'zuoyebang', query: '作业帮', expect: /作业帮/ },
  // 扩充组 4：生活/电商/出行
  { id: 'sam', query: '山姆会员商店', expect: /山姆/ },
  { id: 'suning', query: '苏宁易购', expect: /苏宁/ },
  { id: 'dewu', query: '得物', expect: /得物/ },
  { id: 'kfc', query: '肯德基', expect: /肯德基|KFC/i },
  { id: 'mcd', query: '麦当劳', expect: /麦当劳/ },
  { id: 'luckin', query: '瑞幸咖啡', expect: /瑞幸/ },
  { id: 'didi', query: '滴滴出行', expect: /滴滴/ },
  { id: 'amap', query: '高德地图', expect: /高德/ },
  { id: 'hello', query: '哈啰', expect: /哈啰|哈罗/ },
  { id: 'yanxuan', query: '网易严选', expect: /网易严选|严选/ },
  { id: 'pupu', query: '朴朴超市', expect: /朴朴/ },
  { id: 'xiaoxiang', query: '小象超市', expect: /小象/ },
];

// 自动把 catalog 里新增（尚未写入 APPS 清单）的应用加入抓取队列：
// 优先用 appStoreUrl 中的 App Store ID 精确 lookup，其次按名称搜索。
const knownIds = new Set(APPS.map((a) => a.id));
let catalogServices = null;
try {
  const catalog = JSON.parse(await fs.readFile(path.join(ROOT, 'src', 'data', 'catalog.json'), 'utf8'));
  catalogServices = new Map((catalog.services ?? []).map((s) => [s.id, s]));
  for (const service of catalog.services ?? []) {
    if (knownIds.has(service.id)) continue;
    const hit = /\/id(\d+)/.exec(String(service.appStoreUrl || ''));
    if (hit) {
      APPS.push({ id: service.id, query: service.name, expect: null, appId: Number(hit[1]), auto: true });
    } else {
      const escaped = String(service.name || service.id).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      APPS.push({ id: service.id, query: service.name || service.id, expect: new RegExp(escaped), auto: true });
    }
  }
} catch {
  // catalog 尚不存在时只使用手工清单
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function searchApp(app) {
  if (app.appId) {
    const url = new URL('https://itunes.apple.com/lookup');
    url.searchParams.set('id', String(app.appId));
    url.searchParams.set('country', 'cn');
    url.searchParams.set('entity', 'software');
    url.searchParams.set('lang', 'zh_cn');
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const results = data.results || [];
      return { app, results, matched: results };
    } catch (err) {
      return { app, results: [], matched: [], error: String(err) };
    }
  }
  const url = new URL('https://itunes.apple.com/search');
  url.searchParams.set('term', app.query);
  url.searchParams.set('country', 'cn');
  url.searchParams.set('entity', 'software');
  url.searchParams.set('limit', '6');
  url.searchParams.set('lang', 'zh_cn');
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (res.status === 403 || res.status === 429) {
        await sleep(1800 * (attempt + 1));
        continue;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      const results = data.results || [];
      const matched = results.filter((r) => app.expect.test(r.trackName || ''));
      return { app, results, matched };
    } catch (err) {
      if (attempt === 3) return { app, results: [], matched: [], error: String(err) };
      await sleep(1200 * (attempt + 1));
    }
  }
  return { app, results: [], matched: [] };
}

async function main() {
  await fs.mkdir(ICON_DIR, { recursive: true });
  const existing = {};
  try {
    const prev = JSON.parse(await fs.readFile(META_FILE, 'utf8'));
    for (const item of prev.apps || []) existing[item.id] = item;
  } catch {}

  const report = [];
  const apps = [];
  const onlyArg = process.argv.find((a) => a.startsWith('--only='));
  const only = onlyArg ? new Set(onlyArg.slice('--only='.length).split(',').map((x) => x.trim()).filter(Boolean)) : null;
  // 默认只补抓 catalog 里尚无图标的 App（或 --only 指定的），避免每次都重抓全部图标。
  const queue = [...APPS].filter((a) => {
    if (only) return only.has(a.id);
    if (!catalogServices) return true;
    const service = catalogServices.get(a.id);
    return Boolean(service) && !service.icon;
  });
  const workers = Array.from({ length: 2 }, async () => {
    while (queue.length) {
      const app = queue.shift();
      const { results, matched, error } = await searchApp(app);
      const chosen = matched[0] || results[0];
      if (!chosen || error) {
        report.push({ id: app.id, query: app.query, status: 'MISSING', error: error || 'no result' });
        await sleep(250);
        continue;
      }
      const isMatch = matched.length > 0;
      const selected = matched[0] || results[0];
      let iconFile = `${app.id}.webp`;
      try {
        const imgRes = await fetch(selected.artworkUrl512 || selected.artworkUrl100, {
          signal: AbortSignal.timeout(20000),
        });
        if (!imgRes.ok) throw new Error(`icon HTTP ${imgRes.status}`);
        const buf = Buffer.from(await imgRes.arrayBuffer());
        await sharp(buf)
          .resize(256, 256, { fit: 'cover' })
          .webp({ quality: 84, effort: 4 })
          .toFile(path.join(ICON_DIR, iconFile));
      } catch (e) {
        iconFile = null;
        report.push({ id: app.id, status: 'ICON_FAIL', error: String(e) });
      }
      const item = {
        id: app.id,
        appName: selected.trackName,
        artistName: selected.artistName,
        appStoreId: selected.trackId,
        appStoreUrl: (selected.trackViewUrl || '').replace(/\?uo=4$/, ''),
        icon: iconFile ? `/icons/apps/${iconFile}` : null,
        iconSource: selected.artworkUrl512,
      };
      apps.push(item);
      report.push({
        id: app.id,
        query: app.query,
        match: app.appId ? 'by-id' : isMatch ? 'exact-ish' : 'FALLBACK',
        chosen: selected.trackName,
        artist: selected.artistName,
        alternatives: results.slice(0, 3).map((r) => `${r.trackName} / ${r.artistName}`),
      });
      await sleep(220);
    }
  });
  await Promise.all(workers);

  const merged = { ...existing };
  for (const item of apps) merged[item.id] = item;
  const finalApps = Object.values(merged).sort((a, b) => a.id.localeCompare(b.id));
  await fs.mkdir(path.dirname(META_FILE), { recursive: true });
  await fs.writeFile(
    META_FILE,
    JSON.stringify({ fetchedAt: new Date().toISOString(), apps: finalApps }, null, 2) + '\n',
    'utf8',
  );
  console.log(JSON.stringify({ total: apps.length, missing: report.filter((r) => r.status), report }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
