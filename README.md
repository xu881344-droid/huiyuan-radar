# 会员雷达 · 国产应用会员价格与关注清单

> **看清每一个国产会员的真实价格。**
> 天蓝色主题 · App Store 式浏览 × Pinlist 式关注清单 · App Store 渠道自动核验
> **V0.2** · 2026-12-16 · **109 个国产应用 / 584 个订阅方案 / 7 类订阅形态**

![首页](qa/screenshots/01-home.png)

<table>
<tr>
<td width="33%"><img src="qa/screenshots/09-watchlist.png" alt="关注清单" /></td>
<td width="33%"><img src="qa/screenshots/13-compare-ai.png" alt="同类比价" /></td>
<td width="33%"><img src="qa/screenshots/16-combo-filled.png" alt="组合算账" /></td>
</tr>
<tr>
<td align="center">关注清单：降价差额、到价提醒</td>
<td align="center">同类比价：按最省方案折算月均</td>
<td align="center">组合算账：一年到底花多少</td>
</tr>
</table>

> **项目位置**：`C:\Users\mFct1\OneDrive\Projects\huiyuan-radar`  
> 原路径 `C:\Users\mFct1\OneDrive\Harness\guohuo-membership` 在 2026-12-16 13:21 被 DSH 更新程序清空（项目误放在 DSH 安装目录内）。已从 DSH 会话日志与桌面 APK 完整恢复源码、数据与素材，并**迁移到 DSH 安装目录之外**；恢复备份在 `C:\Users\mFct1\OneDrive\Projects\huiyuan-radar-recovery`。桌面快捷方式与手机安装文件夹已指向新位置。

---

## 1. 这一版（V0.2）做了什么

V0.1 解决了“国产会员价格散落、买贵/买错/忘续费”的问题；V0.2 按你的三点要求做了升级：

1. **页面换成天蓝色**：全站设计系统、Hero/关注/比价/我的深色卡片、桌面侧栏、弹层、提示条、法律页面全部改为天蓝色系；App 图标、PWA/favicon、Android/iOS 图标与启动图、App Store 三套截图一起重做。原暖米色 + 墨绿 + 荧光绿配色已完全替换。
2. **应用覆盖大幅扩充**：从 63 个应用 / 342 个方案扩充到 **109 个应用 / 584 个方案**，新增 **46 个国产应用 / 242 个方案**，覆盖 AI 创作、视频直播、音乐音频、阅读、网盘/办公、学习、生活/出行。详见第 2 节。
3. **价格自动核验链路**：新增实时服务、App Store 中国区官方内购接口适配器、SSE/ETag/304、客户端自动轮询与前台恢复；**App Store 渠道方案会自动核验并更新**，官网活动价保持人工复核并如实标注覆盖率。详见第 3 节。

| 模块 | 能力 |
|---|---|
| **今日** | 以天蓝色 Hero 展示 109 个应用 / 584 个方案；今日优惠（按应用去重展示 38 个；共 81 个方案含明确划线价）、7 分类筛选、全量列表、搜索、到价提醒条、自动更新状态 |
| **应用详情** | 全部订阅方案；个人/学生/家庭/TV/联合/新人/其他筛选；折合月均与年付更省；价格记录/优惠/调价记录；来源、核验日期；关注、改追方案、到价提醒 |
| **关注清单** | 关注到具体方案；关注后价格快照与“较关注时”涨跌；目标价与已达目标价；年化总花费与月均；状态筛选 |
| **同类比价** | 7 个分类；标准/个人/学生/家庭/TV/联合等口径；月均价格榜；最低/平均/最高；关注前 6 个 |
| **组合算账** | 追剧/听歌阅读/网盘工具/AI 创作套装；添加/移除/切换方案；年花费、月均、分类占比；一键加入关注 |
| **搜索** | 应用名、别名、开发者、标签、订阅类型、方案名；46 个新增应用全部有中文别名（B站、88VIP、绿钻、黑胶、大会员、大神卡、麦金卡、Super 会员、山姆、115、飞书…） |
| **我的** | 关注/提醒概览；提醒中心；**自动核验覆盖率与下次检查时间**；数据覆盖看板；刷新；数据说明；安装引导；备案/隐私/支持信息 |
| **实时更新** | 本地实时服务：App Store 渠道每 30 分钟自动核验；客户端 90 秒轮询 + SSE 即时同步；离线自动暂停；桌面快捷方式默认启动实时服务 |
| **离线与安装** | PWA（Manifest、图标、Service Worker、离线价格库）；Android APK；iOS Capacitor 工程；桌面独立窗口 |
| **数据透明** | 每个应用来源与核验日期；数据口径/置信度；自动核验 vs 人工复核；不把官网活动价宣传成全自动实时；不提供购买/代充/支付 |

**新增（V0.2 纳入的 46 个应用）**

- **AI / 创作 / 工具**：秘塔AI搜索、讯飞听见、稿定设计、快影
- **视频 / 直播**：央视频、乐视视频、PP视频、斗鱼直播、虎牙直播
- **音乐 / 音频**：汽水音乐、番茄畅听、懒人听书、咪咕音乐
- **阅读**：七猫免费小说、QQ阅读、掌阅、豆瓣阅读
- **网盘 / 办公**：115 网盘、天翼云盘、腾讯微云、坚果云、飞书、钉钉、腾讯会议、印象笔记、滴答清单、石墨文档
- **学习**：粉笔、华图在线、中公教育、网易云课堂、中国大学MOOC、每日英语听力、欧路词典、作业帮
- **生活 / 出行**：山姆会员商店、苏宁易购、肯德基、麦当劳、瑞幸咖啡、滴滴出行、高德地图、哈啰、网易严选、朴朴超市、小象超市

> 为保证数据可溯源，**未纳入**：通义听悟（无阿里官方独立 App / 无官方公开价，商店同名应用为第三方）、墨墨背单词（仅一次性单词上限/补签卡，无会员订阅）、不背单词（会员靠酷币兑换，无公开人民币标价）、得物（得币充值非订阅，月卡价格口径不稳定）。均记录在 `research/extra2-*-notes.md`。

---

## 2. 数据：109 个应用 / 584 个方案

### 2.1 覆盖

| 分类 | 应用数 | 代表应用 |
|---|---:|---|
| AI 助手与创作 | 13 | 豆包、Kimi、千问、智谱清言、即梦AI、可灵AI、海螺AI、文心、腾讯元宝、DeepSeek、讯飞星火、秘塔AI搜索、讯飞听见 |
| 视频与体育 | 14 | 爱奇艺、腾讯视频、哔哩哔哩、优酷、芒果TV、咪咕视频、爱奇艺体育、腾讯体育、搜狐视频、央视频、乐视视频、PP视频、斗鱼、虎牙 |
| 音乐与音频 | 10 | QQ音乐、网易云音乐、酷狗、喜马拉雅、酷我、蜻蜓FM、汽水音乐、番茄畅听、懒人听书、咪咕音乐 |
| 阅读与社区 | 12 | 微信读书、知乎、微博、得到、番茄小说、起点、晋江、帆书、七猫、QQ阅读、掌阅、豆瓣阅读 |
| 网盘与工具 | 24 | 百度网盘、WPS、夸克、阿里云盘、剪映、迅雷、百度文库、腾讯文档、扫描全能王、Canva、醒图、美图、115、天翼云盘、微云、坚果云、飞书、钉钉、腾讯会议、印象笔记、滴答清单、石墨文档、稿定设计、快影 |
| 学习与健康 | 14 | 网易有道词典、百词斩、扇贝、流利说、Keep、薄荷健康、粉笔、华图在线、中公教育、网易云课堂、中国大学MOOC、每日英语听力、欧路词典、作业帮 |
| 生活与出行 | 22 | 京东PLUS、淘宝88VIP、美团、饿了么、携程、唯品会、拼多多、盒马、叮咚、同程、飞猪、山姆、苏宁、肯德基、麦当劳、瑞幸、滴滴、高德、哈啰、网易严选、朴朴、小象超市 |

**7 类订阅形态（共 584 个方案）**

| 类型 | 方案数 | 例子 |
|---|---:|---|
| 个人订阅 | 463 | 连续包月/季/年、单次月/季/年卡、多档位（黄金/白金/星钻、黑胶/SVIP、山姆普通/卓越等） |
| 学生优惠 | 15 | 爱奇艺学生、腾讯视频学生、豆包学生、网易云学生、京东PLUS学生、Keep 学生、快影学生等 |
| 家庭共享 | 11 | 腾讯视频家庭卡、爱奇艺亲情卡、网易云家庭、QQ音乐情侣、盒马 X 钻石副卡等 |
| TV / 大屏 | 28 | 爱奇艺白金、腾讯超级影视 SVIP、优酷 SVIP、芒果全屏、B站超级大会员、咪咕钻石等 |
| 联合会员 | 25 | B站+知乎、腾讯体育+视频、淘宝 88VIP、携程超级会员、同程黑鲸、山姆+京东等 |
| 新人专享 | 10 | 美团神会员限时、拼多多省钱月卡新用户、流利说首购等 |
| 其他方案 | 32 | 备份套餐、AI 创作单月/积分、斗鱼/虎牙贵族与钻粉、课程包、长期/终身卡等 |

- **今日优惠**：81 个方案有明确原价/划线价（`listPrice > price`）；首页按应用去重后展示 38 个优惠（每个应用选折扣最大的常规方案）；AI 免费应用（文心、腾讯元宝、DeepSeek、讯飞星火）保留为「免费」卡片。
- **置信度**：high 371 / medium 186 / low 27；低置信主要来自公开报道/活动价/同档多 SKU，已在方案 `note`、`confidence` 与来源中标注。
- **来源**：12 份调研文件（`research/*.json`，含 `extra2-*` 四份新调研）→ `scripts/merge-research.mjs` → `src/data/catalog.json`；每个方案均有 `sourceUrl`、`lastChecked`、来源列表；详情页展示。
- **口径**：`price` 为当前公开售价；`listPrice` 为官方划线价/原价；首月价、新人价、活动价写入 `note` 或 `badge`，不当作常规价；连续包月/包年与单次月卡/年卡分列。
- **局限**：价格会随活动、渠道、账号资格、设备类型、学生认证变化，**最终以官方结算页为准**；部分低置信活动价来自公开报道/晒单。完整调研说明见 `research/*-notes.md` 与 `research/SCHEMA.md`。

---

## 3. 实时更新：App Store 渠道自动核验

> 实现说明与验收见 [docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md)；运行数据在 `live-data/`（`catalog.json`、`live-state.json`、`price-history.json`、`mapping.json`）。

### 3.1 架构

```
App Store 中国区官方网页 API（apps.apple.com/api/apps/v1/catalog/cn/apps/{id}）
        │  获取内购/订阅项目（名称、周期、价格、优惠）
        ▼
scripts/refresh-prices.mjs
  ├─ 仅匹配 App Store 渠道方案（sourceUrl/history 含 apps.apple.com）
  ├─ 高置信匹配：档位/周期/自动续费/价格/持久化映射；歧义则 unmatched，不错误覆盖
  ├─ 价格变化时写入 plan.history、price-history.json；更新 lastChecked/autoCheckedAt
  └─ 输出 live-data/catalog.json、live-state.json、mapping.json
        ▼
scripts/live-server.mjs（默认 0.0.0.0:4173）
  ├─ 托管 dist/ + /download/ APK
  ├─ /data/catalog.json（ETag/304）、/api/catalog、/api/health
  ├─ /api/events（SSE：catalog-updated / refresh-failed / hello）
  ├─ POST /api/refresh（本机或 token）
  └─ 启动即刷新 + 每 30 分钟自动刷新（可配置/禁用）
        ▼
客户端 AppStore（SSE + 每 90 秒 ETag 轮询 + 前台/联网恢复立即检查）
  ├─ 版本未变：304 零解析；版本变化：静默更新价格库，保留关注/目标价/本地价格记录
  └─ 离线自动暂停同步，显示缓存；恢复联网自动继续
```

### 3.2 覆盖与边界（如实说明）

- **自动核验**：仅覆盖 **App Store 渠道方案**（方案 `sourceUrl`/`history` 指向 `apps.apple.com/cn/app/id...`）。当前基线结构为：App Store 渠道方案 **366 个**（覆盖 **81 个应用**；其中 CN 可自动核验 **363 个**，非 CN 跳过 3 个），官网/媒体等人工复核方案 **218 个**；每次真实运行的匹配/变更/未匹配明细见 `live-data/live-state.json` 的 `coverage` 及「我的 → 价格库覆盖」。
- **全量核验（2026-12-16）**：81 个 App Store 应用全部成功。**构建快照（18:39，APK / App Store 截图）**：363 个可自动核验方案中 314 个命中（86.5%）、49 未匹配、13 个调价；**最新在线自动核验（22:04，桌面实时服务当前数据）**：**318/363 命中（87.6%）、45 未匹配、0 失败，累计 15 个调价**（新增 快影会员 连续包年 88→128、扇贝大会员 年卡 248→348——App Store 当前为双11 活动价，以购买页为准）；全库自动覆盖 **54.4%（318/584）**。218 个官网/活动价方案人工复核；多期年卡误匹配已修正（4 年/2 年方案保持 299/198/298）；明细见 `live-data/price-history.json`、`live-data/live-state.json`。
- **人工复核**：官网活动价、学生/联合/首月优惠、以及官方未通过 App Store 内购售卖的价格（京东PLUS、88VIP、美团、携程、山姆、肯德基等大量生活类会员）无法用 App Store 接口自动核验，仍由人工复核；**不会用 App Store 价格覆盖官网活动价**。
- **未匹配保护**：同一档位多 SKU、渠道价与官网价不一致、非中国区方案、接口失败时保留旧数据并记入 `unmatchedPlans` / `failedApps` / `skippedPlans`，不使用错误价格覆盖。
- **桌面默认**：桌面快捷方式启动 `scripts/live-server.mjs`；打开即自动刷新，之后每 30 分钟检查，页面自动更新。普通静态预览 `pnpm serve` 只提供打包时的价格库。
- **失败重试与超时**：单次全量自动刷新子进程超时默认 3600 秒（应用规模扩大后全量 15–25 分钟，受 App Store 429 退避影响；自动刷新每 App 最多 8 页、请求间隔 500ms）；刷新失败/超时后 10 分钟自动重试一次，成功则恢复每 30 分钟。`--refresh-timeout=<秒>` 可覆盖。
- **手机 / App Store 实时更新**：需要把 `scripts/live-server.mjs` 部署到公网 HTTPS（如境内云服务器），构建 APK/iOS 时设置 `VITE_CATALOG_URL=https://你的域名/data/catalog.json`；客户端轮询走远程价格库，`/api/health`、`/api/events` 走同源 `/api/*`；未部署 API 时自动回退为轮询。**当前本地环境未部署公网服务**，所以 Android APK 内置的是构建时快照（联网后仍会按远程 URL 检查，如果构建时设置了该变量）。
- **系统推送**：尚未接入 APNs/FCM；到价提醒仅在应用内生效（打开/回到前台/价格库更新时检查）。
- **隐私**：自动核验服务会记录标准访问日志（IP、时间、UA、请求路径），用于安全与故障排查，保留不超过 30 天，不用于广告/画像/追踪；详见 [隐私政策](docs/legal/privacy-policy.md)。

### 3.3 运行与验证

```bash
# 桌面实时服务（默认 4173，启动自动刷新 + 每 30 分钟；也可 --no-refresh）
pnpm live
# 或在项目根目录：node scripts/live-server.mjs --refresh-interval=15

# 手动刷新一次（不启动服务器；默认写 live-data/）
pnpm refresh:prices
node scripts/refresh-prices.mjs --dry-run --app=iqiyi,bilibili   # 只验证映射，不写盘

# 实时链路验收（使用 4188 测试端口，不影响 4173）
pnpm qa:live
```

- 桌面快捷方式会优先启动 `scripts/live-server.mjs`（找不到时回退 `serve.mjs`）；首次启动会先返回页面，后台完成首次刷新，刷新完成后 SSE 自动推送更新。
- 刷新频率由 `--refresh-interval` / `REFRESH_INTERVAL_MINUTES` 控制（默认 30 分钟）；`POST /api/refresh` 可手动触发。
- 手机远程部署的完整说明、`VITE_CATALOG_URL`、Nginx/HTTPS 与备份策略见 [docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md)。

---

## 4. 现在怎么用

### 4.1 电脑桌面（已放置）

- 快捷方式：`C:\Users\mFct1\Desktop\会员雷达.lnk`；手机安装包在 `C:\Users\mFct1\Desktop\会员雷达-手机安装`。
- 双击快捷方式：后台启动本地实时服务，并用 Chrome/Edge App 模式打开独立窗口；首次启动等几秒。
- 本机地址：`http://127.0.0.1:4173/`；局域网地址以 `scripts/live-server.mjs` 启动日志为准（如 `http://10.71.6.62:4173/`，手机与电脑同一 Wi-Fi）。
- 静态预览：`pnpm serve`（4173，不含自动刷新）；App Store 安全包：`pnpm serve:appstore`（4180）。

### 4.2 Android 手机

- 桌面 `会员雷达-手机安装` 文件夹包含两个 APK（0.2.0）；或项目 `release/`：
  - `release/huiyuan-radar-0.2.0-debug.apk`（8.32 MB，测试版，未开 R8，优先试装）
  - `release/huiyuan-radar-0.2.0-release.apk`（4.76 MB，R8 精简版；如运行异常换测试版）
- 包名 `com.huiyuan.radar`；minSdk 26 / targetSdk 37；versionName 0.2.0 / versionCode 2；天蓝色自有图标与启动图（与 V0.1 一样，均为测试用 debug keystore 签名）。
- **注意**：当前 APK 内置构建时价格库；如要手机端自动实时更新，需部署公网 HTTPS 实时服务并在构建时设置 `VITE_CATALOG_URL`（见第 3 节）；未部署时仍可离线查看与手动刷新（若远程 URL 不可达则使用内置数据）。
- 重新打包：`pnpm android:build` / `pnpm android:release` / `pnpm android:verify`；工具链在 `C:\Users\mFct1\OneDrive\Projects\.toolchains`（已恢复，不占系统环境）；`scripts/android-setup.ps1` 可重建。

### 4.3 iPhone / iPad 与 App Store

- 当前可作 PWA 使用；iOS 工程见 [ios/](ios/)：Bundle ID `com.huiyuan.radar`、显示名「会员雷达」、版本 0.2.0 Build 2、仅 iPhone、仅竖屏、iOS 16+、天蓝色图标与启动图；已同步安全包 Web 资源（无第三方图标/外链/Service Worker）。
- 手机端自动实时更新同样需要公网 HTTPS 实时服务 + 构建时设置 `VITE_CATALOG_URL`；本地开发可直接连同一 Wi-Fi 的 `http://<电脑IP>:4173`（需处理 HTTPS/ATS 或部署 HTTPS）。
- **Windows 无法编译/上传 iOS**：需 Mac + Xcode 或 Xcode Cloud/Codemagic；详见 [docs/IOS_BUILD.md](docs/IOS_BUILD.md)。
- 上架所需资质、APP 备案、审核风险与竞品判断见 [上架行动清单](docs/APP_STORE_CN_ACTION_PLAN.md)、[上架与竞品调研](docs/appstore-cn-research.md)、[商店资料草稿](docs/APP_STORE_LISTING_DRAFT.md)、[竞品扫描](docs/COMPETITOR_SCAN.md)。
- App Store 提交版默认用**安全模式**（自有单字图标、无外链、无购买 CTA）；带营销标题的 6.9" 截图在 `app-store-assets/screenshots-captioned/`，三尺寸安全版在 `app-store-assets/screenshots-safe/`。

### 4.4 开发预览

```bash
pnpm install
pnpm dev             # 5173（开发；会先 sync 数据）
pnpm build           # 普通构建 dist/（PWA；官方图标 + 外链）
pnpm build:appstore  # 安全模式 dist-appstore/（无第三方图标/外链/SW）
pnpm live            # 实时服务 4173（自动刷新）
pnpm serve           # 静态服务 4173（无自动刷新）
pnpm serve:appstore  # 安全包静态服务 4180
pnpm merge:data      # 合并 research/*.json → src/data/catalog.json
pnpm refresh:prices  # 手动刷新 App Store 渠道价格 → live-data/
pnpm qa              # 71 项产品验收（需先有静态/实时服务 4173）
pnpm qa:live         # 实时链路验收（4188）
pnpm qa:appstore     # App Store 技术自检（需 4180 服务）
pnpm legal:build     # docs/legal → public/legal（读 legal.config.json）
pnpm store:assets / store:assets:safe / store:captioned
pnpm ios:appstore / ios:appstore:sync
```

---

## 5. 数据更新与二次开发

### 5.1 价格库流水线

```
research/*.json ──merge-research.mjs──▶ src/data/catalog.json ──sync-data.mjs──▶ public/data/catalog.json
                                                                                   │
                                           dist/ 或 live-server 动态提供 ◀──────────┘
                                                                                   ▼
                                                                            应用运行时
```

- 新增调研：按 `research/SCHEMA.md` 写入 `research/extra2-*.json` → 在 `scripts/merge-research.mjs` 的 `FILES` / `SERVICE_ORDER` 加入新文件与应用顺序 → `pnpm merge:data`；图标在 `scripts/fetch-app-icons.mjs` 的 `APPS` 中加 `id/query/expect`（或 `appId` 直查）后运行 `node scripts/fetch-app-icons.mjs --only=...`。
- `pnpm refresh:prices` 只改 `live-data/`，不改人工基线；要固定最新自动核验结果到打包数据，可在确认后把 `live-data/catalog.json` 复制为 `src/data/catalog.json` 再 `pnpm build`（此时 `meta.liveUpdatedAt`/`liveCoverage` 会随包发布；如需保留该状态，建议同时记录到发布说明）。
- 远程更新：`VITE_CATALOG_URL` 指向公网实时价格库；客户端自动核验走远程，SSE 走同源 `/api/events`。
- **真正的“实时”边界**：App Store 渠道自动；官网/活动价人工。不要用“全网最低/秒级实时”等绝对表述；页面已如实显示“自动核验 + 人工复核”。

### 5.2 构建、法务与合规开关

| 变量 / 文件 | 作用 | 说明 |
|---|---|---|
| `legal.config.json` | 法务与备案配置 | `operator` / `email` / `icp` / `privacyUrl` / `supportUrl` / `effectiveDate` 等；`pnpm legal:build` 生成页面并注入 App 页脚（备案号链接工信部备案系统） |
| `VITE_CATALOG_URL` | 远程价格库地址 | 桌面默认同源 `./data/catalog.json`；手机/远程部署填 `https://域名/data/catalog.json` |
| `.env.appstore` → `VITE_SAFE_STORE=true` | 安全品牌模式 | `pnpm build:appstore` 使用；无第三方图标/外链/购买 CTA/Service Worker |
| `VITE_SAFE_ICONS=true` | 仅替换图标 | 保留外链，仅用单字图标（特殊需求） |
| `REFRESH_INTERVAL_MINUTES` / `REFRESH_DISABLED` / `REFRESH_TOKEN` | 实时服务配置 | 刷新间隔/禁用/手动刷新 token（见 `scripts/live-server.mjs --help`） |
| `VITE_ICP_NUMBER` 等旧 env | 已不优先 | 统一由 `legal.config.json` 注入 |

> 安全包与 iOS：`pnpm build:appstore` → `pnpm ios:appstore`（cap copy，可在 Windows）；macOS 上用 `pnpm ios:appstore:sync`（cap sync，保持 `CAP_WEB_DIR=dist-appstore`）。**不要在 Mac 上直接 `npx cap sync ios`**，否则会用普通 dist 覆盖安全包。

### 5.3 关键文件

```
src/pages/          HomePage / AppDetailPage / WatchlistPage / ComparePage / SearchPage / MePage
src/components/     AppIcon / Brand / DealCard / ServiceRow / TargetPriceSheet / PriceChart / Sheet / TabBar ...
src/state/          AppStore：价格库加载、关注/提醒/价格快照、离线、自动同步（SSE/轮询/ETag）
src/lib/            catalog / live / selectors / format / types
src/data/           editorial、catalog.json、app-meta.json
research/           12 份调研 JSON + SCHEMA + notes
public/             PWA 图标、应用图标（webp）、法务页面、favicon、下载
scripts/            merge/sync/icons/fetch/serve/live-server/refresh-prices/qa*/store-assets/captioned/android*/ios*
server/             （可选）服务端相关文件
live-data/          运行数据：catalog.json、live-state.json、price-history.json、mapping.json、cache/
docs/               App Store 调研/行动清单/商店资料/竞品/法务/iOS 构建/实时更新说明
app-store-assets/   App 图标、普通/安全/带标题三套截图
android/ ios/       Capacitor 原生工程
legal.config.json   法务/备案配置
.env.appstore       安全模式开关
```

---

## 6. 验收与质量

- **产品验收 71/71 通过**：`pnpm qa`（Playwright + Chrome，390×844）。覆盖首页、109 个应用、81 个优惠、详情/关注/目标价/筛选、搜索别名、同类比价（AI/视频）、组合算账（追剧套装 ¥842；切换月付 ¥904）、模拟价格库更新（B站 148→128、新达到目标价）、PWA Manifest/SW/离线、桌面侧栏。
- **实时链路验收 85/85 通过**：`pnpm qa:live`（4188 测试端口；详细记录见 [docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md)）。覆盖模拟调价/失败回退、`/api/catalog`、`/data/catalog.json` ETag/304、`/api/health`、`/api/events` SSE、`POST /api/refresh`、token 鉴权、定时刷新（含 `--no-startup-refresh` 仍按计划自动刷新的回归）、浏览器端 SSE 自动更新 + 轮询回退、真实抓取 5 个应用。
- **App Store 技术自检 46/46 通过**：`pnpm qa:appstore`（需 4180 安全包服务；当前以 live-server 托管安全包，覆盖安全包、无第三方图标/WebP/SW、无外链/购买文案、iOS 工程与图标/Splash、三尺寸截图与带标题截图、法务页与 11 项人工待办清单）。
- **构建产物**：普通 dist（含 109 个应用图标与法务页）约 2.1 MB；安全包 `dist-appstore` 约 1.5 MB；APK：debug 8.32 MB / release 4.76 MB（见 [release/README.md](release/README.md)）。
- **实时连接实测截图**：`qa/screenshots/live-home.png`（首页显示“自动更新中（SSE）”）与 `qa/screenshots/live-me.png`（「我的」显示实时服务已连接、下次自动检查时间、314/363 覆盖率与客户端最近同步）；`pnpm qa:live` 验证了“调价 → SSE 推送 → 关注页自动更新且保留目标价/本机记录”的闭环。
- 说明：QA 中的关注数据为模拟种子数据，用于验证降价/目标价逻辑；不是线上用户数据。

---

## 7. 国区 App Store：现状与下一步

**竞品结论（2026-12-15）**：国区 App Store 暂未发现「国产应用会员价格 + 关注清单 + 到价提醒 + 组合算账」的直接竞品 App。邻近原生 App 为 App Store 价格/内购追踪（关注清单 Pinlist、Follow、AppTide、AppSight、PutApp）与个人订阅管理；网页/小程序已有 **会员比比**、**熙狐订阅**，需求已验证、原生位置仍空着但窗口期有限。详见 [docs/COMPETITOR_SCAN.md](docs/COMPETITOR_SCAN.md) 与 [docs/appstore-cn-research.md](docs/appstore-cn-research.md)。

**已准备（V0.2）**：目录 109 应用/584 方案；天蓝色 App 图标与三套截图；iOS 工程 0.2.0 Build 2；安全包（无第三方图标/外链/SW）；法务页与 `legal.config.json` 流程；APP 备案号/隐私/支持 URL 页脚展示；上架文案、审核备注、行动清单、iOS 构建指南；实时服务本地版与部署路径。

**要真正提交，仍需你拍板/提供**：

1. **主体**：个人（姓名、所在省市）还是公司（公司全称、统一社会信用代码、省市）？若 6–12 个月确定做 Pro/推送/广告，建议公司；只做免费 MVP 可个人。
2. **支持邮箱**（隐私政策/支持页/App Store）。
3. **域名 + 境内服务器 + APP 备案**：周期最长（官方 20 个工作日，整体按 4–8 周预留）；取得备案号后填 `legal.config.json`。App 上架前需部署公网 HTTPS 服务（实时价格库 + 法务页），并设置 `VITE_CATALOG_URL`。
4. **名称/商标**：是否确认「会员雷达」？国区 App Store 暂未见同名；仍需 App Store Connect 占名与 CNIPA 检索。
5. **提交版**：默认安全模式（自有单字图标、无外链）+ 免费无内购；首版如做 Pro/推送需 IAP 与隐私标签更新。
6. **iOS 构建**：Mac + Xcode 或 Xcode Cloud/Codemagic；Windows 无法产出 IPA。
7. **系统推送**：是否下一阶段接入 APNs/FCM（到价提醒目前仅应用内）。

> 完整步骤、成本、时间线与提交前检查见 [docs/APP_STORE_CN_ACTION_PLAN.md](docs/APP_STORE_CN_ACTION_PLAN.md)；上架文案见 [docs/APP_STORE_LISTING_DRAFT.md](docs/APP_STORE_LISTING_DRAFT.md)。调研文档中“没有 ios/、没有实时”等表述均以本 README 与上述更新文档为准。

---

## 8. 已知限制与路线图

**V0.2 限制**

- 自动核验只覆盖 App Store 渠道方案；官网活动价、部分生活/出行会员仍为人工复核；同一档位多 SKU、渠道价差异可能造成 unmatched，已保留旧价并记录，不错误覆盖。
- 实时服务目前运行在本地（桌面）；Android/iOS 内置构建时快照；手机端自动更新需部署公网 HTTPS 服务并设置 `VITE_CATALOG_URL`。
- 到价提醒仅应用内生效，无系统推送；无账号/云同步，关注/目标价/组合只在本机。
- Android 未真机验证（debug/release 均测试签名）；iOS 未编译（需 Mac）；App Store 未提交。
- 数据中仍有 27 个 low、186 个 medium 置信方案（活动价/多 SKU/公开报道），需持续人工复核。
- 部分应用会员体系易变（如斗鱼/虎牙贵族、直播钻粉、联合卡）；已标注口径与核验日期。
- 项目文档/计划路径已迁移，旧 `Harness\guohuo-membership` 路径不再使用。

**路线图**

1. **服务端部署**：境内云服务器/Nginx HTTPS + `live-server` 常驻 + 定时刷新；App 构建注入 `VITE_CATALOG_URL`；价格库 CDN；监控与告警。
2. **扩大自动源**：官网活动价适配器（视频/音乐/网盘重点页面）、差异检测与人工复核队列；App Store 多地区/多 SKU 匹配优化。
3. **系统推送**：APNs/FCM + 本地续费日历/通知偏好；到价/降价提醒。
4. **原生体验**：iOS/Android 本地通知、小组件、分享卡片、iPad 适配；App Store 上架。
5. **商业化（可选）**：Pro 订阅走 IAP（无限关注/历史曲线/推送/导出）；保持“不卖会员、不代充”边界。
6. **数据深度**：更多应用/地区/渠道/学生认证；来源与置信度透明化；纠错反馈（防刷/审核）。
7. **合规**：主体/商标、图标授权、隐私合规、APP 备案与年度更新。

---

## 9. 版权、商标与免责声明

- 界面设计、Logo（天蓝色雷达 + ¥）、代码与文案为原创；参考了「关注清单」类价格追踪的产品思路，未复制 Pinlist / Follow 等产品素材或代码。
- 第三方应用名称、图标与商标来自公开 App Store 信息，版权归各自开发者所有，仅用于识别、比价与信息展示，不代表合作、授权或背书。商用/上架前请评估授权或切换 `VITE_SAFE_STORE=true`。
- 字体：Manrope（SIL Open Font License）；图标：Lucide（ISC）；应用图标来自中国区 App Store 公开信息；PWA 图标与启动图为本项目原创。
- 价格信息来自公开渠道，仅供参考；会员价格、权益、设备限制与活动规则以官方结算页为准。本应用不提供购买、代充、代下单或支付服务，不构成购买建议。
- 法务页面：内容源 [docs/legal/](docs/legal/)，维护说明 [docs/legal/README.md](docs/legal/README.md)；填写 [legal.config.json](legal.config.json) 后 `pnpm legal:build` 生成 [public/legal/](public/legal/)；正式发布前请替换主体/邮箱/备案号并让法务确认。
- 自动核验服务日志披露见 [隐私政策](docs/legal/privacy-policy.md)；到价提醒/数据口径见 [帮助与支持](docs/legal/support.md) 与 [用户协议](docs/legal/user-agreement.md)。

---

## 10. 版本记录

- **V0.2（2026-12-16）**：天蓝色视觉改版（含图标/启动图/三套截图）；应用扩充至 109 个 / 584 个方案（新增 46 个 / 242 个）；实时更新链路（App Store 渠道自动核验 + live-server + SSE/ETag + 客户端自动拉取）；iOS/Android 0.2.0；法务/上架资料与行动清单更新；项目迁移至 `OneDrive\Projects\huiyuan-radar`。
- **V0.1（2026-12-15）**：63 个应用 / 342 个方案；PWA + Android APK + iOS 工程；关注清单/到价提醒/同类比价/组合算账；App Store 安全模式与上架调研。

---

*V0.2 仍以“数据可溯源、价格不误导、安装包轻量”为底线：自动核验能自动的，官网活动价如实标注人工复核；下一步重点是把实时服务部署到公网、完成 APP 备案与 iOS 上架。*
