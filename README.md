# 会员雷达 · 国产应用会员价格与关注清单

> **看清每一个国产会员的真实价格。**
> 天蓝色主题 · App Store 式浏览 × Pinlist 式关注清单 · App Store 渠道自动核验
> **V0.3** · 2026-12-18 · **266 个国产应用 / 1,286 个订阅方案 / 16 大品类 / 7 类订阅形态**

![首页](qa/screenshots/01-home.png)

<table>
<tr>
<td width="33%"><img src="qa/screenshots/09-watchlist.png" alt="关注清单" /></td>
<td width="33%"><img src="qa/screenshots/13-compare-ai.png" alt="同类比价" /></td>
<td width="33%"><img src="qa/screenshots/16-combo-filled.png" alt="组合算账" /></td>
</tr>
<tr>
<td align="center">关注清单：降价差额、到价提醒</td>
<td align="center">同类比价：16 大品类按最省方案折算月均</td>
<td align="center">组合算账：一年到底花多少</td>
</tr>
</table>

> **项目位置**：`C:\Users\mFct1\OneDrive\Projects\huiyuan-radar`  
> 原路径 `C:\Users\mFct1\OneDrive\Harness\guohuo-membership` 在 2026-12-16 被 DSH 更新程序清空（项目误放在 DSH 安装目录内）。已从 DSH 会话日志与桌面 APK 完整恢复并迁移到 DSH 安装目录之外；恢复备份在 `C:\Users\mFct1\OneDrive\Projects\huiyuan-radar-recovery`。

---

## 1. V0.3 做了什么：从「够用」到「基本囊括」

V0.2 是 **109 个应用 / 584 个方案 / 7 类**；V0.3 按“品类更全、基本囊括中国应用市场里能订阅会员的应用”的目标，做了第三轮系统扩充：

1. **16 大品类**：AI、视频、体育、音乐、阅读、网盘办公、设计与剪辑、学习考试、健康医疗、生活美食、电商购物、出行旅行、社交婚恋、游戏加速、母婴亲子、金融理财。旧应用也做了分类迁移（体育/设计/健康/电商/出行 5 个新分类拆分）。
2. **266 个应用 / 1,286 个方案**：新增 **157 个应用 / 702 个方案**（原 109 应用 + 8 组主调研 136 个 + 2 组缺口补录 21 个）。新增代表：
   - 视频/体育：西瓜视频、风行视频+、1905电影网、百视TV、南瓜电影、Z视介、5G云TV、河马剧场、快手、抖音；央视体育VIP、中国体育、懂球帝、虎扑、直播吧、雷速体育
   - 音乐/阅读：猫耳FM、全民K歌、唱吧、云听、微信听书、波点音乐、十点读书、小宇宙、看理想；哔哩哔哩漫画、腾讯动漫、书旗小说、京东读书、咪咕阅读、当当云阅读、百度贴吧、网易蜗牛读书、三联中读
   - 工具/设计：中国移动云盘、有道云笔记、为知笔记、幕布、ProcessOn、语雀、Xmind、亿图图示、UC网盘；轻颜相机、无他相机、B612咔叽、黄油相机、美篇、美图设计室、创客贴、图怪兽、MAKA设计
   - 学习/母婴：多邻国、驾考宝典、考试宝、医考帮、公考雷达、中医智库、HelloTalk；宝宝树孕育、亲宝宝、小伴龙、儿歌多多、伴鱼绘本、宝宝巴士儿歌、贝瓦儿歌、凯叔讲故事、洪恩识字/拼音/英语、叫叫、KaDa阅读
   - 健康：咕咚、悦跑圈、华为运动健康、小米运动健康、微医、好大夫、医脉通、知源经络穴位、美柚、潮汐、Now冥想、小睡眠、蜗牛睡眠、糖豆、每日瑜伽、用药助手、好轻、悦动圈、丁香医生
   - AI/金融：星野、猫箱、天工、纳米AI、筑梦岛、捏Ta、通义万相、橙篇、讯飞文书；同花顺、东方财富、腾讯自选股、雪球、财联社、金十数据、华尔街见闻、益盟操盘手、九方智投
   - 电商/出行：开市客、孩子王、屈臣氏、多点、麦德龙、转转；首旅如家、华住会、亚朵、航旅纵横、去哪儿、马蜂窝、首汽约车、春秋航空、飞常准、T3出行
   - 社交/游戏：Soul、陌陌、探探、世纪佳缘、珍爱网、百合网、伊对、爱聊、他趣、积目、青藤之恋、牵手；网易UU加速器、迅游加速器、腾讯手游加速器、biubiu加速器、腾讯START云游戏、网易云游戏、网易UU主机加速器、迅游主机加速器、海马云电脑、酷狗唱唱、连尚读书、多看阅读、简书、Uki、央视影音、华数TV+
3. **自动核验能力同步扩大**：App Store 渠道方案从 366 个扩到 **988 个（211 个应用，占全库 76.8%）**；官网/活动等人工复核 295 个方案；非 CN 3 个。自动核验覆盖率的实际结果见第 3 节与 `live-data/live-state.json`。
4. **更完整的浏览/比价/组合**：16 个分类筛选与覆盖看板；新增运动健康、亲子启蒙、游戏加速、行情投顾等 7 个快捷组合（共 11 个）；搜索别名新增约 140 个新应用的简称/英文名/品牌词。
5. **覆盖透明**：新增 [docs/COVERAGE_AND_GAPS.md](docs/COVERAGE_AND_GAPS.md)，逐品类列出已收录、边界项、未纳入原因与下一轮候选，不把“基本囊括”说成“数学穷尽”。

> 边界项按你的决定**保留**：快手超粉团、抖音短剧月卡、直播吧、雷速体育、UC网盘（无独立 App，指向 UC 浏览器）、丁香医生（仅特定人群年卡）、央视影音/华数TV+（各 1 个方案）；低置信的电商出行批次保留 confidence 标注。详见覆盖文档。

| 模块 | 能力 |
|---|---|
| **今日** | 16 大品类 Hero；266 个应用 / 1,286 个方案；今日优惠（按应用去重展示 48 个；122 个方案带划线/优惠标签，其中 93 个有明确划线价）；搜索、到价提醒条、自动更新状态 |
| **应用详情** | 全部方案；个人/学生/家庭/TV/联合/新人/其他筛选；折合月均与年付更省；价格记录/优惠/调价记录；来源、核验日期、置信度；关注、改追方案、到价提醒 |
| **关注清单** | 关注到具体方案；价格快照与“较关注时”涨跌；目标价与已达目标价；年化总花费与月均；状态筛选 |
| **同类比价** | **16 个大品类**；标准/个人/学生/家庭/TV/联合等 7 种口径；月均价格榜；最低/平均/最高；关注前 6 个 |
| **组合算账** | 追剧/听歌阅读/网盘工具/AI创作/学习考证/购物会员/出行旅行/运动健康/亲子启蒙/游戏加速/行情投顾；年花费、月均、分类占比；一键加入关注 |
| **搜索** | 应用名、别名、开发者、标签、订阅类型、方案名；热词含 Soul、同花顺、开市客等；覆盖 266 应用 |
| **我的** | 关注/提醒；自动核验覆盖率与下次检查；16 品类覆盖看板；7 类订阅形态；数据说明；安装引导；备案/隐私/支持 |
| **实时更新** | App Store 渠道自动核验（默认 30 分钟）；SSE + 90 秒轮询 + ETag/304；离线暂停；失败 10 分钟重试；超时 3600 秒 |
| **离线与安装** | PWA（Manifest、图标、Service Worker、离线价格库）；Android APK；iOS Capacitor 工程；桌面独立窗口 |
| **数据透明** | 每应用/方案来源与核验日期；置信度；自动核验 vs 人工复核；覆盖与缺口文档；不提供购买/代充/支付 |

---

## 2. 数据：266 个应用 / 1,286 个方案 / 16 大品类

| 品类 | 应用 | 方案 | 代表应用 |
|---|---:|---:|---|
| AI 助手与创作 | 22 | 99 | 豆包、Kimi、千问、DeepSeek、腾讯元宝、即梦AI、可灵AI、海螺AI、星野、猫箱、天工、纳米AI、通义万相、讯飞听见/文书 |
| 视频与直播 | 24 | 135 | 爱奇艺、腾讯视频、B站、优酷、芒果TV、咪咕视频、搜狐、央视频、斗鱼、虎牙、西瓜、风行、1905、百视TV、南瓜、快手、抖音、央视影音 |
| 体育与赛事 | 8 | 44 | 爱奇艺体育、腾讯体育、央视体育VIP、中国体育、懂球帝、虎扑、直播吧、雷速体育 |
| 音乐与音频 | 20 | 119 | QQ音乐、网易云、酷狗、酷我、喜马拉雅、蜻蜓、汽水、番茄畅听、懒人听书、咪咕、猫耳FM、全民K歌、唱吧、云听、微信听书、波点、十点读书、小宇宙、看理想、酷狗唱唱 |
| 阅读与社区 | 24 | 120 | 微信读书、知乎、微博、得到、番茄小说、起点、晋江、七猫、QQ阅读、掌阅、豆瓣阅读、帆书、哔哩哔哩漫画、腾讯动漫、书旗、京东读书、咪咕阅读、贴吧、蜗牛读书、三联中读、连尚、多看、简书 |
| 网盘与办公 | 27 | 142 | 百度网盘、WPS、夸克、阿里云盘、115、天翼云盘、微云、坚果云、飞书、钉钉、腾讯会议、印象笔记、滴答清单、石墨、有道云笔记、为知、幕布、ProcessOn、语雀、Xmind、亿图、UC网盘、移动云盘 |
| 设计与剪辑 | 15 | 84 | 剪映、快影、Canva、稿定、醒图、美图秀秀、轻颜、无他、B612、黄油相机、美篇、美图设计室、创客贴、图怪兽、MAKA |
| 学习与考试 | 23 | 112 | 网易有道、百词斩、扇贝、流利说、粉笔、华图、中公、网易云课堂、MOOC、每日英语、欧路、作业帮、小猿搜题、小猿AI、混沌、可可英语、多邻国、驾考宝典、考试宝、医考帮、公考雷达、中医智库、HelloTalk |
| 健康与医疗 | 21 | 107 | Keep、薄荷健康、咕咚、悦跑圈、华为/小米运动健康、微医、好大夫、医脉通、知源经络穴位、美柚、潮汐、Now冥想、小睡眠、蜗牛睡眠、糖豆、每日瑜伽、用药助手、好轻、悦动圈、丁香医生 |
| 生活与美食 | 9 | 34 | 美团、饿了么、盒马、叮咚、肯德基、麦当劳、瑞幸、朴朴、小象超市 |
| 电商与购物 | 13 | 37 | 京东PLUS、淘宝88VIP、唯品会、拼多多、苏宁、网易严选、山姆、开市客、孩子王、屈臣氏、多点、麦德龙、转转 |
| 出行与旅行 | 16 | 41 | 携程、飞猪、同程、滴滴、高德、哈啰、首旅如家、华住会、亚朵、航旅纵横、去哪儿、马蜂窝、首汽约车、春秋航空、飞常准、T3出行 |
| 社交与婚恋 | 13 | 66 | Soul、陌陌、探探、世纪佳缘、珍爱网、百合网、伊对、爱聊、他趣、积目、青藤之恋、牵手、Uki |
| 游戏与加速 | 9 | 48 | 网易UU加速器、迅游、腾讯手游加速器、biubiu、腾讯START云游戏、网易云游戏、UU主机、迅游主机、海马云 |
| 母婴与亲子 | 13 | 59 | 宝宝树孕育、亲宝宝、小伴龙、儿歌多多、伴鱼绘本、宝宝巴士儿歌、贝瓦儿歌、凯叔讲故事、洪恩识字/拼音/英语、叫叫、KaDa阅读 |
| 金融与理财 | 9 | 39 | 同花顺、东方财富、腾讯自选股、雪球、财联社、金十数据、华尔街见闻、益盟操盘手、九方智投 |
| **合计** | **266** | **1,286** | — |

- **7 类订阅形态**：个人 1,120、学生 18、家庭 16、TV 30、联合 36、新人 17、其他 49。
- **免费应用**：文心、腾讯元宝、DeepSeek、讯飞星火（4 个）；其余 262 个应用有付费方案。
- **优惠**：122 个方案带划线/优惠标签（93 个有明确划线价）；首页「今日优惠」按应用去重展示 48 个。
- **置信度**：应用 high 153 / medium 105 / low 8；方案 high 873 / medium 370 / low 43。低置信与边界项均保留标注，未静默当作高置信。
- **来源**：现有 + V0.3 共 22 份调研文件（`research/`，含 8 组 `extra3-*`、2 组 `extra3-gaps-*`）；每个方案都有 `sourceUrl`、`lastChecked`、来源列表；详情页展示。
- **数据日期**：2026-12-15 ~ 2026-12-18；App Store 渠道随后由 live 服务自动核验；官网/活动价人工复核。
- **覆盖与缺口**：完整清单、边界项、未纳入原因与下一轮候选见 [docs/COVERAGE_AND_GAPS.md](docs/COVERAGE_AND_GAPS.md)。

---

## 3. 实时更新：App Store 渠道自动核验

> 实现与验收见 [docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md)；运行数据在 `live-data/`（`catalog.json`、`live-state.json`、`price-history.json`、`mapping.json`、`mapping.overrides.json`、`cache/`）。

### 3.1 架构

```
App Store 中国区官方网页 API（apps.apple.com/api/apps/v1/catalog/cn/apps/{id}）
        │  内购/订阅项目（名称、周期、价格、优惠）
        ▼
scripts/refresh-prices.mjs
  ├─ 仅匹配 App Store 渠道方案（sourceUrl/history 含 apps.apple.com/cn）
  ├─ 高置信匹配：override → 持久化映射 → 名称/档位/订阅族/价格/显式时长守卫
  ├─ 促销/COHORT 降权；多期年卡必须时长一致；歧义/unmatched 保留旧价
  ├─ 变化写入 plan.history 与 price-history.json；note 自动改写
  └─ 输出 live-data/catalog.json、live-state.json、mapping.json
        ▼
scripts/live-server.mjs（默认 0.0.0.0:4173）
  ├─ 托管 dist/ 与 /download/ APK
  ├─ /data/catalog.json（ETag/304）、/api/catalog、/api/health
  ├─ /api/events（SSE：catalog-updated / refresh-failed / hello）
  ├─ POST /api/refresh（仅本机回环或 token）
  └─ 启动/每 30 分钟自动刷新；失败 10 分钟重试；子进程超时 3600 秒
        ▼
客户端 AppStore（SSE + 90 秒 ETag 轮询 + 前台/联网恢复检查）
  └─ 版本变化才应用；关注/目标价/本机价格记录保持不变；离线自动暂停
```

### 3.2 覆盖与边界（如实说明）

- **自动核验对象**：仅 App Store 渠道方案（`sourceUrl`/history 指向 `apps.apple.com/cn/app/id…`）。V0.3 结构上限：**211 个应用 / 988 个可自动核验方案（76.8%）**；官网/活动价人工复核 **295 个方案**；非 CN 跳过 3 个。
- **V0.3 全量实测（2026-12-18）**：216 个 App Store 应用全部成功（0 失败）；**988 个可自动核验方案中 897 个命中（90.8%），91 个未匹配（保留旧价），全库自动覆盖 897/1,286（69.8%）**；295 个官网/活动价方案人工复核，3 个非 CN 跳过；全量耗时约 23.6 分钟。
  - 首轮发现 27 个价格变化；**3 个错配被拒绝并保留人工价**（中国体育羽毛球年包被匹配到 24 小时卡、小猿AI VIP 月卡被匹配到亲友卡、学练VIP 连续包年无对应自动续费年付商品）；**24 个调价采纳**（如微信读书月卡 30→6、QQ音乐听书 6→8、Keep AI 68→60、番茄小说 4 档、云听 VIP 18→28/50→78、快影会员 88→128、用药助手 PLUS 45→30/348→248 等）；离线复跑 `changed=0`，明细见 `live-data/price-history.json` 与 [docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md)。
  - 未匹配 91 个原因：low-confidence 49、ambiguous 18、cycle-mismatch 9、price-multiple 6、auto-renew-mismatch 5、promo-plan 2、manual-skip 1、no-confident-match 1；保留研究价并标记，不把未匹配说成自动核验。
  - 自动匹配采用时长守卫、周期识别、促销/COHORT 降权、人工 override（`live-data/mapping.overrides.json`）；错误多期/活动 SKU 匹配会被拒绝或人工修正，不用错价覆盖。
- **人工复核范围**：官网活动价、学生/联合/首月优惠、生活/电商/出行等大量无 App Store 内购的会员，仍以官方页面人工核验；App Store 接口不覆盖这些价格。
- **桌面默认**：桌面快捷方式启动 `scripts/live-server.mjs`；打开即自动刷新，之后每 30 分钟检查；失败 10 分钟重试。静态预览 `pnpm serve` 只提供打包时价格库。
- **手机/App Store 实时更新**：需把 live-server 部署到公网 HTTPS，并在构建 APK/iOS 时设置 `VITE_CATALOG_URL=https://你的域名/data/catalog.json`；客户端轮询走远程价格库，`/api/health`、`/api/events` 走同源 `/api/*`，无 `/api` 时自动回退轮询。**当前未部署公网服务**，手机端使用构建时快照。
- **系统推送**：尚未接入 APNs/FCM；到价提醒仅应用内生效。
- **隐私**：自动核验服务记录标准访问日志（IP/时间/UA/请求路径），用于安全与故障排查，保留不超过 30 天；详见 [隐私政策](docs/legal/privacy-policy.md)。

### 3.3 运行与验证

```bash
pnpm live                    # 实时服务 4173（自动刷新；--refresh-interval=15 可调）
pnpm refresh:prices          # 手动全量刷新（写入 live-data/）
node scripts/refresh-prices.mjs --offline                  # 用缓存重建
node scripts/refresh-prices.mjs --app=soul,uu --dry-run    # 只验证映射
pnpm qa:live                # 实时链路验收（4188；mock + 浏览器 + 真实抓取）
```

- 详细部署（Nginx/Caddy HTTPS、SSE 反代、`VITE_CATALOG_URL`、定时任务）见 [docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md)。
- 手机端要自动更新：部署公网 HTTPS 后重打 APK/iOS（当前未部署）。

---

## 4. 现在怎么用

### 4.1 电脑桌面

- 快捷方式：`C:\Users\mFct1\Desktop\会员雷达.lnk`；手机安装包在 `C:\Users\mFct1\Desktop\会员雷达-手机安装`。
- 双击快捷方式：后台启动本地实时服务，并用 Chrome/Edge App 模式打开独立窗口；首次几秒。
- 本机：`http://127.0.0.1:4173/`；局域网地址以 live-server 启动日志为准（如 `http://10.71.6.62:4173/`）。
- 静态预览：`pnpm serve`（4173）；App Store 安全包：`pnpm serve:appstore`（4180）。

### 4.2 Android 手机

- `release/huiyuan-radar-0.3.0-debug.apk`（9.26 MB，测试版，首选）与 `release/huiyuan-radar-0.3.0-release.apk`（5.67 MB，R8 精简）；也会复制到桌面手机安装文件夹。
- 包名 `com.huiyuan.radar`；minSdk 26 / targetSdk 37；versionName 0.3.0 / versionCode 3；天蓝图标与启动图；测试用 debug 签名。
- 内置 2026-12-18 构建时快照；手机端要自动实时更新需公网 HTTPS 服务 + `VITE_CATALOG_URL` 重打包（见第 3 节）。
- 重新打包：`pnpm android:build` / `pnpm android:release` / `pnpm android:verify`；工具链 `C:\Users\mFct1\OneDrive\Projects\.toolchains`。

### 4.3 iPhone / App Store

- iOS 工程 [ios/](ios/)：Bundle ID `com.huiyuan.radar`、显示名「会员雷达」、版本 **0.3.0 Build 3**、仅 iPhone、仅竖屏、iOS 16+；已同步安全包（无第三方图标/外链/SW）。
- 上架所需资质、APP 备案、审核风险与竞品判断：[上架行动清单](docs/APP_STORE_CN_ACTION_PLAN.md)、[上架调研](docs/appstore-cn-research.md)、[商店资料草稿](docs/APP_STORE_LISTING_DRAFT.md)、[竞品扫描](docs/COMPETITOR_SCAN.md)。
- 提交版默认安全模式；带营销标题的 6.9" 截图在 `app-store-assets/screenshots-captioned/`，三尺寸安全版在 `app-store-assets/screenshots-safe/`，普通预览版在 `app-store-assets/screenshots/`。
- Windows 无法编译/上传 iOS，需 Mac + Xcode 或 Xcode Cloud/Codemagic；详见 [docs/IOS_BUILD.md](docs/IOS_BUILD.md)。

### 4.4 开发预览

```bash
pnpm install
pnpm dev             # 5173
pnpm build           # 普通构建 dist/（PWA）
pnpm build:appstore  # 安全模式 dist-appstore/（无第三方图标/外链/SW）
pnpm merge:data      # 合并 research/*.json → src/data/catalog.json
pnpm live            # 实时服务 4173
pnpm serve           # 静态 4173
pnpm serve:appstore  # 安全包 4180
pnpm qa              # 产品验收（78 项）
pnpm qa:live         # 实时链路验收（4188）
pnpm qa:appstore     # App Store 技术自检（需 4180）
pnpm legal:build / store:assets / store:assets:safe / store:captioned
pnpm android:build / android:release / android:verify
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

- V0.3 新增调研文件：`research/extra3-{video-sports,music-reading,tools-design,study-parenting,health,ai-finance,shopping-travel,social-gaming}.json` 与 `extra3-gaps-{a,b}.json`；规则见 [research/extra3-BRIEF.md](research/extra3-BRIEF.md) 与 [research/SCHEMA.md](research/SCHEMA.md)。
- 新增应用：在对应 `research/extra3-*.json` 里写 `appStoreUrl`（带 ID）→ `pnpm merge:data` → `node scripts/fetch-app-icons.mjs`（自动按 `appStoreUrl` 抓图标并写 `src/data/app-meta.json`）→ 再 `pnpm merge:data` → `pnpm build`；别名加到 `src/data/editorial.ts` 的 `SEARCH_ALIASES`。
- `pnpm refresh:prices` 写 `live-data/`，不改人工基线；要固定最新自动核验结果到打包数据，可把 `live-data/catalog.json` 复制为 `src/data/catalog.json` 再 `pnpm build`。
- 远程更新：构建时 `VITE_CATALOG_URL=https://域名/data/catalog.json`；live-server 已支持 CORS/OPTIONS 与 `/api/events` SSE。
- **“实时”边界**：App Store 渠道自动；官网/活动价人工。不要用“全网最低/秒级实时”等绝对表述；页面显示“自动核验 + 人工复核/自动更新中（SSE/轮询）”。

### 5.2 关键文件

```
src/pages/          HomePage / AppDetailPage / WatchlistPage / ComparePage / SearchPage / MePage
src/components/     AppIcon / Brand / DealCard / ServiceRow / TargetPriceSheet / PriceChart / Sheet / TabBar ...
src/state/          AppStore：价格库、关注/提醒/价格快照、离线、自动同步（SSE/轮询/ETag）
src/lib/            catalog / live / selectors / format / types
src/data/           editorial（16 品类/别名/组合预设）、catalog.json、app-meta.json
research/           全部调研 JSON + notes + SCHEMA + extra3-BRIEF + extra3-wip（暂停时副本）
public/             PWA 图标、应用图标（266 个 webp）、法务页面、favicon
scripts/            merge/sync/icons/fetch/serve/live-server/refresh-prices/qa*/store-assets/android*/ios*
live-data/          运行数据：catalog.json、live-state.json、price-history.json、mapping.json、overrides、cache/
docs/               App Store、法务、实时更新、覆盖与缺口、WIP 记录
app-store-assets/   App 图标、普通/安全/带标题三套截图
android/ ios/       Capacitor 原生工程
```

---

## 6. 验收与质量

- **产品验收**：`pnpm qa`（Playwright + Chrome，390×844）**78/78 通过**；覆盖首页 266 应用/16 品类筛选、优惠、详情/关注/目标价、搜索别名（含 Soul/同花顺/开市客）、16 品类比价与体育榜、11 个组合预设（追剧套装 ¥842 等原有断言保持）、模拟价格库更新、PWA/离线、桌面侧栏。
- **实时链路验收 85/85 通过**：`pnpm qa:live`（4188 测试端口；详见 [docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md)）。覆盖 mock 调价/失败回退、ETag/304、SSE、轮询回退、token、定时刷新（含 `--no-startup-refresh` 回归）、真实抓取 5 应用。
- **App Store 技术自检 46/46 通过**：`pnpm qa:appstore`（需 4180 安全包服务）；覆盖安全包 266/1,286、无第三方图标/WebP/SW、无外链/购买文案、iOS 工程 0.3.0 Build 3/图标/Splash、三尺寸+带标题截图、法务页与 11 项人工待办。
- **构建产物**：普通 dist 约 3.7 MB；安全包 `dist-appstore` 约 2.3 MB；APK：debug 9.26 MB / release 5.67 MB（见 [release/README.md](release/README.md)）。
- 说明：QA 中关注数据为模拟种子；不是线上用户数据。

---

## 7. 国区 App Store 与下一步

**竞品结论（2026-12-15，仍适用）**：国区 App Store 暂未发现「国产应用会员价格 + 关注清单 + 到价提醒 + 组合算账」的直接竞品 App；邻近为 App Store 价格追踪（Pinlist/Follow）与个人订阅管理，网页/小程序有会员比比、熙狐订阅。详见 [docs/COMPETITOR_SCAN.md](docs/COMPETITOR_SCAN.md)、[docs/appstore-cn-research.md](docs/appstore-cn-research.md)。

**V0.3 已准备**：266/1,286 数据；16 品类；天蓝图标与三套截图；iOS 0.3.0 Build 3；安全包；法务页流程；实时服务（本地）；上架文案/审核备注/行动清单；覆盖与缺口文档。

**要真正提交仍需你拍板/提供**：
1. 主体：个人还是公司（全称/统一社会信用代码/省市）。
2. 支持邮箱。
3. 域名 + 境内服务器 + APP 备案（取得备案号填 `legal.config.json`）；公网部署实时服务（手机端自动更新）。
4. 名称/商标：「会员雷达」确认与检索。
5. 提交版：安全模式 + 免费无内购；Pro/推送需 IAP 与隐私标签更新。
6. iOS 构建：Mac + Xcode 或 Xcode Cloud/Codemagic。
7. 系统推送：APNs/FCM 是否下一阶段接入。

> 完整步骤/成本/时间线：[docs/APP_STORE_CN_ACTION_PLAN.md](docs/APP_STORE_CN_ACTION_PLAN.md)；文案：[docs/APP_STORE_LISTING_DRAFT.md](docs/APP_STORE_LISTING_DRAFT.md)；法务：`legal.config.json` 仍为占位（未填假信息）。

---

## 8. 已知限制与路线图

**V0.3 限制**
- “所有可订阅会员应用”是动态长尾集合；本版 266 个覆盖 16 品类主流+长尾，**不宣称数学穷尽**；未纳入原因见 [COVERAGE_AND_GAPS.md](docs/COVERAGE_AND_GAPS.md)。
- 低置信/活动价/多 SKU 项较多（app low 8、plan low 43；电商出行批次 5 个 low）；价格以官方结算页为准。
- 自动核验仅覆盖 App Store 渠道（结构上限 988/1,286）；官网/活动价 295 个方案人工复核；未匹配保留旧价。
- 实时服务目前仅本机；手机端自动更新需公网 HTTPS + 重建；系统推送未接入。
- 未真机验证 Android；iOS 未在 Mac 编译；App Store 未提交；法务主体/备案未填。
- 部分 App 为活动 SKU/同周期多 SKU/A/B 价（微医、多邻国、扇贝、探探、珍爱、青藤、百合、凯叔、儿歌多多、KaDa 等），已尽量在 note 标注。

**路线图**：公网部署 + 手机端远程实时更新 → 缺口补录（见覆盖文档第 7 节）→ 系统推送/本地提醒 → iOS/Android 上架与原生体验 → 更细的自动源（官网活动价适配器）→ 可持续人工复核机制。

---

## 9. 版权、商标与免责声明

- 界面、Logo（天蓝雷达 + ¥）、代码与文案为原创；参考了价格追踪/关注清单类产品思路，未复制 Pinlist/Follow 等素材或代码。
- 第三方应用名称、图标与商标来自公开 App Store 信息，版权归各自开发者；仅用于识别、比价与信息展示，不代表合作/授权/背书。商用上架前评估授权或使用安全模式（`VITE_SAFE_STORE=true`）。
- 字体 Manrope（OFL）；图标 Lucide（ISC）；PWA 图标与启动图原创；应用图标来自 App Store 公开信息。
- 价格来自公开渠道，仅供参考；会员价格、权益、活动规则以官方结算页为准；不提供购买/代充/支付，不构成购买建议。
- 法务源文件 [docs/legal/](docs/legal/)，填写 [legal.config.json](legal.config.json) 后 `pnpm legal:build` 生成 `public/legal/`；正式发布前替换主体/邮箱/备案号并请法务确认。
- 自动核验日志披露见 [隐私政策](docs/legal/privacy-policy.md)；提醒/口径见 [帮助与支持](docs/legal/support.md) 与 [用户协议](docs/legal/user-agreement.md)。

---

## 10. 版本记录

- **V0.3（2026-12-18）**：16 大品类；266 个应用 / 1,286 个方案（新增 157 / 702）；8 组主调研 + 2 组缺口补录；266 个应用图标；搜索别名/组合预设/覆盖看板；自动核验扩至 211 应用 / 988 方案；实时超时 3600 秒/失败重试；版本 0.3.0（Android versionCode 3 / iOS Build 3）；覆盖与缺口文档。
- **V0.2（2026-12-16）**：天蓝色视觉改版；109 个应用 / 584 个方案；实时更新链路（App Store 渠道）；iOS/Android 0.2.0；法务/上架资料。
- **V0.1（2026-12-15）**：63 个应用 / 342 个方案；PWA + Android APK + iOS 工程；关注/到价/比价/组合；App Store 安全模式与调研。

---

*V0.3 的底线不变：数据可溯源、价格不误导、自动能自动的、人工复核如实标注；下一步重点是把实时服务部署到公网、补齐缺口与完成 APP 备案/iOS 上架。*
