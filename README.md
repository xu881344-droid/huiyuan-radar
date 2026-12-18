<div align="center">

<img src="app-store-assets/AppIcon-1024.png" width="104" alt="会员雷达 App 图标" />

# 会员雷达 · Huiyuan Radar

**看清每一个国产会员的真实价格。**

国产应用会员价格与关注清单：App Store 式浏览 × Pinlist 式关注清单，本地优先、可自托管。

[English](README.en.md) | 简体中文

[![apps](https://img.shields.io/badge/应用-266-0D8CE8)](https://github.com/xu881344-droid/huiyuan-radar)
[![plans](https://img.shields.io/badge/方案-1,286-0D8CE8)](https://github.com/xu881344-droid/huiyuan-radar)
[![categories](https://img.shields.io/badge/品类-16-0D8CE8)](https://github.com/xu881344-droid/huiyuan-radar)
[![CI](https://github.com/xu881344-droid/huiyuan-radar/actions/workflows/ci.yml/badge.svg)](https://github.com/xu881344-droid/huiyuan-radar/actions/workflows/ci.yml)
[![Deploy Pages](https://github.com/xu881344-droid/huiyuan-radar/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/xu881344-droid/huiyuan-radar/actions/workflows/deploy-pages.yml)
[![license](https://img.shields.io/badge/license-MIT-2EA44F)](LICENSE)

[在线体验](https://xu881344-droid.github.io/huiyuan-radar/) · [下载 Android APK](https://github.com/xu881344-droid/huiyuan-radar/releases/latest) · [覆盖与缺口](docs/COVERAGE_AND_GAPS.md) · [实时更新说明](docs/LIVE_UPDATE.md)

</div>

![会员雷达首页](app-store-assets/screenshots-captioned/01-home.png)

## 这是什么

**会员雷达**是一个本地优先的国产会员价格工具：把分散在各个 App 里的会员方案收进同一个界面，帮你**看清方案差异、关注真正会买的方案、追踪价格变化、算清一年到底花多少钱**。

- **266 个国产应用 / 1,286 个订阅方案 / 16 大品类 / 7 类订阅形态**（数据快照：2026-12-18）。
- **不需要注册登录，没有广告，没有内购，不卖会员、不代充、不提供支付入口**；关注、目标价、组合与搜索记录只保存在本机。
- **App Store 渠道价格自动核验**：`live-server` 定时调用中国区 App Store 官方内购接口，匹配成功才更新；官网活动价与未匹配方案保留人工复核，并如实标注置信度。
- **可完全自托管**：PWA + Node 实时服务；也提供 Android APK 与 Capacitor iOS 工程源码。

> 在线体验是 GitHub Pages 上的**静态快照**（没有后端，不会自动更新）；要自动核验价格，按「快速开始」在本机或自己的服务器运行 `pnpm live`。GitHub Releases 提供可直接安装的 Android APK 与静态 Web 包。

## 功能

| 模块 | 能做什么 |
|---|---|
| **今日** | 16 大品类 Hero、今日优惠、分类筛选、全量应用列表、搜索、到价提醒条、自动更新状态 |
| **应用详情** | 全部会员方案；个人/学生/家庭/TV/联合/新人/其他筛选；折合月均与年付更省；价格历史/优惠记录；来源、核验日期、置信度；关注、改追方案、到价提醒 |
| **关注清单** | 关注到具体方案；关注时的价格快照与涨跌；目标价与“已达目标价”；年化总花费/月均；状态筛选 |
| **同类比价** | 16 个品类、7 种比价口径；按最省方案折算月均；最低/平均/最高；关注前 6 个 |
| **组合算账** | 11 个快捷组合（追剧/听歌阅读/网盘工具/AI 创作/学习考证/购物/出行/运动健康/亲子/游戏加速/行情投顾）；年花费、月均与分类占比 |
| **搜索** | 应用名、别名、开发者、标签、方案名；覆盖约 160 个品牌简称/英文名 |
| **数据与透明** | 每个应用/方案附来源与核验日期；自动核验 vs 人工复核；覆盖与未纳入清单；离线可用 |
| **实时更新** | App Store 渠道自动核验（默认 30 分钟）；SSE + 90 秒轮询 + ETag/304；失败 10 分钟重试 |

更多截图（安全品牌模式：单字图标，无第三方 Logo）：

<table>
<tr>
<td width="33%"><img src="app-store-assets/screenshots-captioned/02-watchlist.png" alt="关注清单" /></td>
<td width="33%"><img src="app-store-assets/screenshots-captioned/04-compare-ai.png" alt="同类比价" /></td>
<td width="33%"><img src="app-store-assets/screenshots-captioned/06-coverage.png" alt="数据覆盖" /></td>
</tr>
<tr>
<td align="center">关注清单：降价差额、到价提醒</td>
<td align="center">同类比价：按最省方案折算月均</td>
<td align="center">数据覆盖：自动核验与人工复核</td>
</tr>
</table>

## 立即使用

### 1. 在线体验（静态快照，零安装）

打开 **https://xu881344-droid.github.io/huiyuan-radar/** 即可浏览、搜索、关注、比价和组合算账。

- 这是纯静态 PWA，内置 2026-12-18 的价格快照；**不会自动更新**。
- 关注/目标价/组合保存在你自己的浏览器本地，不会上传到任何服务器。
- 需要自动更新时，在电脑或服务器上运行本项目的 `pnpm live`，得到完整的实时版。

### 2. Android APK（推荐安装）

到 **[Releases](https://github.com/xu881344-droid/huiyuan-radar/releases/latest)** 下载：

| 文件 | 大小 | 说明 |
|---|---|---|
| `huiyuan-radar-0.3.0-debug.apk` | 10.41 MB | **首选测试包**；未开 R8，行为最接近 PWA |
| `huiyuan-radar-0.3.0-release.apk` | 6.48 MB | R8 精简版，体积更小 |
| `huiyuan-radar-0.3.0-web.zip` | 2.47 MB | 静态 Web 包（`dist/`），解压后任意静态服务器/对象存储即可托管 |

- 包名 `com.huiyuan.radar`；`minSdk 26`（Android 8.0+）/ `targetSdk 37`；versionName `0.3.0` / versionCode `3`。
- 两个 APK 都是 **debug 签名**（测试包，**不能上架应用商店**），同一台手机只装一个即可。
- 安装：传到手机 → 文件管理器点击安装 → 允许“安装未知应用”；或 `adb install -r huiyuan-radar-0.3.0-debug.apk`。
- 内置 2026-12-18 快照；**手机端自动更新**需部署自己的 HTTPS 实时服务，并在构建时设置 `VITE_CATALOG_URL`（见下文）。
- SHA-256 见 [release/SHA256SUMS.txt](release/SHA256SUMS.txt) 与 Release 说明；版本变更见 [docs/RELEASE_V0.3.0.md](docs/RELEASE_V0.3.0.md)。

> iOS：仓库包含 Capacitor iOS 工程（`ios/`，0.3.0 Build 3），但**没有预编译 IPA，也未提交 App Store**；需要 Mac + Xcode 自行构建（见 [docs/IOS_BUILD.md](docs/IOS_BUILD.md)）。

### 3. 自己运行（实时版，含自动更新）

环境：Node.js 22+（验证环境 Node 24）、pnpm 10+。Windows / macOS / Linux 均可。

```bash
git clone https://github.com/xu881344-droid/huiyuan-radar.git
cd huiyuan-radar
pnpm install
pnpm build          # 构建 dist/（PWA）
pnpm live           # http://127.0.0.1:4173/ 实时服务：自动刷新 + SSE/轮询 + APK 下载
```

- 第一次启动会自动从 `dist/data/catalog.json`（或 `src/data/catalog.json`）种子 `live-data/`，随后后台执行全量 App Store 核验（266 应用规模约 24 分钟；期间页面仍可用旧快照，完成后自动更新）。
- 桌面快捷方式/独立窗口可参考 `scripts/launch-member-radar.vbs` 与 `scripts/package-desktop.ps1`。
- 不想开自动刷新：`node scripts/live-server.mjs --no-refresh`；静态预览：`pnpm serve`。

```bash
pnpm dev              # 开发服务器 5173
pnpm serve            # 静态服务 4173（无自动刷新）
pnpm refresh:prices   # 手动全量核验 App Store 渠道价格（写入 live-data/）
pnpm qa               # 产品验收 78 项
pnpm qa:live          # 实时链路验收 85 项
```

## 价格如何保持更新

```
App Store 中国区官方内购 API
        │  名称 / 周期 / 价格 / 优惠
        ▼
scripts/refresh-prices.mjs
  ├─ 只更新 App Store 渠道方案；官网/活动价不覆盖
  ├─ 高置信匹配：人工 override → 持久化映射 → 名称/档位/订阅族/价格/时长守卫
  ├─ 促销/COHORT 降权；多期年卡时长必须一致；歧义保留旧价
  └─ 变化写入 history / price-history；note 标注“可能为活动价”
        ▼
scripts/live-server.mjs（默认 4173）
  ├─ /data/catalog.json（ETag/304）、/api/health、/api/events（SSE）、/api/refresh
  └─ 每 30 分钟自动核验；失败 10 分钟重试；单次超时 3600 秒
        ▼
浏览器 / PWA / APK：SSE + 90 秒 ETag 轮询 + 前台/联网恢复检查
```

**V0.3 实测（2026-12-18）**

- 全量核验 **216 个 App Store 应用，全部成功、0 失败**；耗时约 **23.6 分钟**。
- **897/988 个可自动核验方案命中（90.8%）**、91 个未匹配（保留人工价）；**全库自动覆盖 897/1,286（69.8%）**；295 个官网/活动价方案人工复核；3 个非 CN 跳过。
- 首轮发现 27 个价格变化：3 个错配被拒绝/人工保留，**24 个采纳**（如微信读书月卡 30→6、QQ音乐听书 6→8、Keep AI 68→60、番茄小说 4 档、云听 VIP 18→28/50→78、快影会员 88→128、用药助手 PLUS 45→30/348→248 等）。
- 未匹配 91 个原因：low-confidence 49、ambiguous 18、cycle-mismatch 9、price-multiple 6、auto-renew-mismatch 5、promo-plan 2、manual-skip 1、no-confident-match 1。

**边界（请务必理解）**

- **只有 App Store 渠道方案会自动核验**；官网活动价、学生/联合/首月优惠、大量生活/电商/出行会员仍由人工复核，可能滞后。
- 91 个未匹配方案保留研究价并标记；自动价可能对应 App Store 当前活动 SKU（如微信读书 30 天卡 ¥6），`note` 会提示“可能为活动价，以购买页为准”。
- 手机 APK 默认使用**构建时快照**；手机端自动更新需自建公网 HTTPS 实时服务 + `VITE_CATALOG_URL` 重打包。**当前没有官方公网服务**。
- 系统级推送（APNs/FCM）未接入；到价提醒仅在应用内生效。
- 完整机制、部署（Nginx/HTTPS/SSE/远程构建）与限制见 [docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md)。

## 数据与覆盖

| 品类 | 应用 | 品类 | 应用 |
|---|---:|---|---:|
| AI 助手与创作 | 22 | 健康与医疗 | 21 |
| 视频与直播 | 24 | 生活与美食 | 9 |
| 体育与赛事 | 8 | 电商与购物 | 13 |
| 音乐与音频 | 20 | 出行与旅行 | 16 |
| 阅读与社区 | 24 | 社交与婚恋 | 13 |
| 网盘与办公 | 27 | 游戏与加速 | 9 |
| 设计与剪辑 | 15 | 母婴与亲子 | 13 |
| 学习与考试 | 23 | 金融与理财 | 9 |
| **合计** | **266 应用 / 1,286 方案 / 16 品类** | | |

- **置信度**：应用 high 153 / medium 105 / low 8；方案 high 873 / medium 370 / low 43。
- **来源**：22 份调研文件（`research/*.json`，含 8 组主调研、2 组缺口补录）；每个方案有 `sourceUrl`、`lastChecked`、来源与置信度。
- **范围**：中国大陆应用市场、有公开周期性付费会员/订阅的应用；不含一次性购买/课程包/游戏内购/企业版/银行积分等。
- **未纳入原因、边界项与下一轮缺口**：见 **[docs/COVERAGE_AND_GAPS.md](docs/COVERAGE_AND_GAPS.md)**。
- 数据快照日期 **2026-12-18**；价格会随活动、渠道、账号资格、设备类型变化，**最终以官方结算页为准**。

## 项目结构

```
src/                React + TypeScript 前端（今日/详情/关注/比价/搜索/我的）
src/state/          本地关注/提醒/价格记录 + 自动同步（SSE/轮询/ETag）
src/data/           editorial（16 品类/别名/组合）、catalog.json、app-meta.json
scripts/            merge / refresh-prices / live-server / qa* / assets / android* / ios*
research/           调研 JSON、notes、SCHEMA 与批次 brief
public/             PWA 图标、应用图标、法务页面模板、favicon
android/ ios/       Capacitor 原生工程
app-store-assets/   原创图标（AppIcon-source.png 源图 + AppIcon-1024.png）、安全版/带标题截图
docs/               覆盖与缺口、实时更新、上架资料、法务模板、iOS 构建等
release/            SHA256SUMS 与打包说明（APK 在 GitHub Releases）
```

## 开发与测试

```bash
pnpm install
pnpm exec tsc --noEmit
pnpm build
pnpm qa              # 78/78（需 4173 静态/实时服务）
pnpm qa:live         # 85/85（自带 mock API + 4188 live-server + 浏览器；真实抓取 5 应用）
pnpm qa:appstore     # 46/46（App Store 安全包技术自检，需 4180 安全包服务）
pnpm android:build   # 需 JDK 21 + Android SDK；可先跑 scripts/android-setup.ps1
```

- 数据流水线：`research/*.json` → `pnpm merge:data` → `scripts/sync-data.mjs` → `public/data/catalog.json`；新增应用后运行 `node scripts/fetch-app-icons.mjs` 抓图标/写 `app-meta.json`。
- 更换应用图标：替换 `app-store-assets/AppIcon-source.png`（1024×1024 正方形），再运行 `node scripts/build-app-icons.mjs` → `node scripts/android-assets.mjs` → `node scripts/build-ios-assets.mjs`；随后重建截图/APK/Web 包。
- 研究规范：[research/SCHEMA.md](research/SCHEMA.md)、[research/extra3-BRIEF.md](research/extra3-BRIEF.md)。
- 验收细节与截图：`qa/screenshots/`（本地生成，不入库）、`app-store-assets/screenshots*/`。
- 构建/打包说明：[release/README.md](release/README.md)、[docs/IOS_BUILD.md](docs/IOS_BUILD.md)。

## 隐私

- 本应用**没有账号系统、广告、第三方统计/崩溃 SDK、跨应用追踪**；关注、目标价、组合、搜索记录只保存在本机浏览器/应用内。
- 自托管的实时服务会在自己的服务器记录标准访问日志（IP、时间、UA、请求路径），用于安全与故障排查；本仓库不运营官方后端，也不收集任何用户数据。
- 法务页面模板（隐私政策/用户协议/支持页）位于 [docs/legal/](docs/legal/)；正式对外提供服务前，请替换运营主体、联系方式与备案信息。GitHub Pages 演示为纯静态页面，无后端日志。

## 免责声明与第三方权利

- 本项目是**独立的第三方信息工具**，与 Apple、Google、各应用开发者及任何应用商店均无关联、合作或授权关系。
- 应用名称、图标、商标与截图来自公开 App Store 信息，版权归各自权利人所有，**仅用于识别、比价与信息展示**；README 截图使用安全品牌模式（单字图标）。如权利人认为使用不当，请通过 GitHub Issues 联系，我们会及时调整或移除。
- 价格信息来自公开渠道，仅供参考，**不构成购买建议或投资建议**；会员价格、权益、设备限制、活动规则以官方结算页为准。本项目不销售会员、不代充、不提供支付入口。
- 实时核验仅覆盖 App Store 渠道，未匹配/人工价/活动价/低置信项已标注；请以官方页面为准。
- 本项目按“现状”提供，不保证数据持续准确或服务不中断。

## 参与贡献

欢迎 Issue / PR；详细规范见 **[CONTRIBUTING.md](CONTRIBUTING.md)**，Issue 表单已准备好（价格纠错 / 新增应用 / Bug）。

- **价格纠错**：请附应用名、方案名、当前官方价、来源 URL 与截图/日期；不接受无来源价格。
- **新增应用**：先确认有公开、周期性的付费会员/订阅，并按 `research/SCHEMA.md` / `research/extra3-BRIEF.md` 提交数据；不收录一次性购买、课程包、游戏内购或企业版。
- **代码/界面**：请先开 Issue 说明想法；保持轻量、无追踪、可离线。
- **边界项/低置信项**：欢迎提供官方当前价或指出错误，我们会复核后更新。
- **安全**：请按 [SECURITY.md](SECURITY.md) 私下报告，不要在公开 Issue 贴利用细节或敏感信息。

CI 会在 push/PR 时跑类型检查与构建；`master` 推送后自动部署到 GitHub Pages（见 `.github/workflows/`）。版本历史见 [CHANGELOG.md](CHANGELOG.md)。

## License

- 代码与文档采用 **[MIT License](LICENSE)**。
- 第三方应用名称、图标、商标、截图与价格数据**不在 MIT 授权范围内**，权利归各自所有者；仅用于识别与信息展示。

## 致谢

- 字体：[Manrope](https://fonts.google.com/specimen/Manrope)（OFL）、[Noto Sans SC](https://fonts.google.com/noto/specimen/Noto+Sans+SC)（OFL）
- 图标：[Lucide](https://lucide.dev/)（ISC）
- 技术栈：React、Vite、TypeScript、Capacitor、Playwright、sharp
- 数据与灵感：来自各应用官方公开页面与中国区 App Store 公开信息；也参考了价格追踪与关注清单类产品的公开思路，未复制其素材或代码。

---

*如果这个项目对你有帮助，欢迎 Star、提 Issue 或提交价格纠错。*
