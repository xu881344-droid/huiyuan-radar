# 会员雷达 · 国产应用会员价格与关注清单

> **看清每一个国产会员的真实价格。**
> App Store 式浏览体验 × Pinlist 式关注清单，只专注国产软件：AI、视频、音乐、阅读、网盘工具、学习健康与生活会员。
> V0.1 · 2026-12-15 · 63 个应用 / 342 个订阅方案 / 7 类订阅形态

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

---

## 1. 这一版做了什么

「会员雷达」解决的是：**国产应用的会员体系越来越复杂，价格散落在各个 App 里，买贵了、买错了、自动续费忘了，都很常见。**

这一版把 63 个国产应用、342 个订阅方案（连续包月 / 季 / 年、单次月卡 / 年卡、学生、家庭、TV、联合、新人专享等）收进一份清单，并围绕「关注」做了完整的追踪链路：

| 模块 | 能力 |
|---|---|
| **今日** | 今日优惠（有明确划线价的方案）、分类筛选、63 个应用全量列表、搜索入口、到价提醒条、更新状态 |
| **应用详情** | 全部订阅方案；按个人/学生/家庭/TV/联合/新人/其他筛选；折合月均与年付更省提示；价格记录与优惠/调价记录；官方来源与核验日期；关注、改追方案、到价提醒 |
| **关注清单** | 关注到具体方案；关注后价格快照与「较关注时」涨跌；目标价与已达目标价；按状态筛选；年化总花费与月均；快速取消关注 |
| **同类比价** | 7 个分类；标准/个人/学生/家庭/TV/联合/新人口径；按最划算方案折算月均并排名；最低/平均/最高月均；关注前 6 个 |
| **组合算账** | 快捷组合（追剧/听歌阅读/网盘工具/AI 创作）；添加/移除/切换方案；年花费、月均、分类占比；一键加入关注清单 |
| **搜索** | 应用名、别名（B站、88VIP、绿钻、黑胶、奇异果…）、开发者、标签、订阅类型（学生/家庭/含TV）、方案名；最近搜索与热门搜索 |
| **我的** | 关注与提醒概览；到价提醒列表；数据覆盖看板（63 应用 / 342 方案 / 7 分类 / 7 类型）；刷新价格库；数据说明；安装到手机桌面；备案/隐私/支持信息预留 |
| **离线与安装** | 可安装 PWA（Manifest、图标、独立窗口、Service Worker 预缓存、离线查看价格库）；Android APK；iOS Capacitor 工程 |
| **数据透明** | 每个应用详情列出参考来源、核验日期、价格说明；应用内《数据说明》写清口径、更新方式与提醒限制；低置信内容在方案/来源中保留说明 |

> 当前版本是**人工核验的价格快照**（2026-12-15）。打开应用、回到前台或手动刷新时会重新拉取价格库；关注后本地会自动记录价格快照。**不是全自动实时抓取，也没有系统级推送**——这两项需要服务端接入，已列入下一阶段。应用内《数据说明》、方案 `note` 与官方来源均已如实标注，避免误导。

> **App Store 提交准备（2026-12-16 更新）**：已生成安全品牌模式构建（无第三方图标、无外链、无购买 CTA、无 Service Worker）、iOS 工程与素材、法务页面生成器、上架截图与行动清单；技术自检 45/45 通过。真正上架仍需你提供主体/邮箱/域名/APP 备案并完成 Apple Developer 注册与 Mac 构建。详见 [上架行动清单](docs/APP_STORE_CN_ACTION_PLAN.md)。

---

## 2. 数据：全，但可解释

### 2.1 覆盖

| 分类 | 应用数 | 代表应用 |
|---|---:|---|
| AI 助手与创作 | 11 | 豆包、Kimi、千问、智谱清言、即梦AI、可灵AI、海螺AI、文心、腾讯元宝、DeepSeek、讯飞星火 |
| 视频与体育 | 9 | 爱奇艺、腾讯视频、哔哩哔哩、优酷、芒果TV、咪咕视频、爱奇艺体育、腾讯体育、搜狐视频 |
| 音乐与音频 | 6 | QQ音乐、网易云音乐、酷狗音乐、喜马拉雅、酷我音乐、蜻蜓FM |
| 阅读与社区 | 8 | 微信读书、知乎、微博、得到、番茄小说、起点读书、晋江文学城、帆书 |
| 网盘与工具 | 12 | 百度网盘、WPS Office、夸克、阿里云盘、剪映、迅雷、百度文库、腾讯文档、扫描全能王、Canva可画、醒图、美图秀秀 |
| 学习与健康 | 6 | 网易有道词典、百词斩、扇贝单词、流利说英语、Keep、薄荷健康 |
| 生活与出行 | 11 | 京东PLUS、淘宝88VIP、美团神会员、饿了么超级吃货卡、携程超级会员、唯品会、拼多多、盒马、叮咚买菜、同程旅行、飞猪 |

**7 类订阅形态**（共 342 个方案）：

| 类型 | 方案数 | 例子 |
|---|---:|---|
| 个人订阅 | 272 | 连续包月/季/年、单次月卡/季卡/年卡、多档位（黄金/白金/星钻、黑胶/SVIP 等） |
| 学生优惠 | 11 | 爱奇艺学生、腾讯视频学生、豆包学生、网易云学生、京东 PLUS 学生、Keep 学生等 |
| 家庭共享 | 7 | 腾讯视频家庭卡、爱奇艺亲情卡、网易云家庭、QQ音乐情侣、盒马 X 钻石副卡等 |
| TV / 大屏 | 21 | 爱奇艺白金、腾讯超级影视 SVIP、优酷 SVIP、芒果全屏、B站超级大会员、咪咕钻石等 |
| 联合会员 | 16 | B站+知乎、腾讯体育+视频、淘宝 88VIP、携程超级会员、同程黑鲸联名等 |
| 新人专享 | 8 | 美团神会员限时、拼多多省钱月卡新用户、流利说首购等 |
| 其他方案 | 7 | 备份套餐、AI 创作单月/积分相关周期方案等 |

**当前优惠**：29 个有明确原价/划线价（`listPrice > price`）的标准优惠，按应用热度优先展示；学生/家庭/联合等优惠排在后面，可在对应筛选中查看。AI 免费应用（文心、腾讯元宝、DeepSeek、讯飞星火）保留为「免费」卡片，不参与付费榜。

### 2.2 数据来源与口径

- 来源：各应用**官方会员/价格页面**、**中国区 App Store 官方内购/订阅说明**、官方活动页；不足时用**公开报道/用户晒单**交叉核对，并在来源与 `confidence` 标注。
- 每个应用详情页都有：`官方价格页`、`App Store` 入口（合规构建可隐藏）、参考来源列表、最后核验日期、开发者/分类/方案数。
- 价格口径：`price` 为当前公开售价；`listPrice` 为官方划线价/原价（仅在有明确官方依据时写入）；首月价、新人价、活动价写入 `note` 或 `badge`，**不当作常规价**；连续包月/包年与单次月卡/年卡分列。
- 价格会随活动、渠道、账号资格、设备类型、学生认证变化；**最终以官方结算页为准**。完整数据见 [public/data/catalog.json](public/data/catalog.json)，调研原始记录与来源见 [research/](research/)。

> 局限说明：热度排序与「优惠」由方案数据计算；部分低置信活动价（如拼多多、美团、飞猪、唯品会等）来自公开报道/晒单，已在 `confidence` 与备注中标明。53 个方案目前只有当前价、没有历史点；有历史点的 20 个方案在详情页展示价格曲线，其余展示「首次记录 + 关注后记录」。低置信方案在详情页 `note`/来源中保留说明。

---

## 3. 现在怎么用

### 3.1 电脑桌面（已放置）

桌面快捷方式：`C:\Users\mFct1\Desktop\会员雷达.lnk`

- 双击会后台启动本地服务，然后用 Chrome / Edge 的 App 模式打开独立窗口（类似桌面应用）。
- 首次启动等几秒；若窗口没出现，再双击一次。
- 手机安装包与说明在桌面文件夹 `会员雷达-手机安装`（见下）。
- 本地服务脚本：`node scripts/serve.mjs`；本机地址 `http://127.0.0.1:4173/`；同时监听局域网地址（如 `http://10.71.6.62:4173/`，需手机与电脑同一 Wi-Fi，IP 可能变化）。
- 局域网内可直接下载 APK：`http://<电脑IP>:4173/download/huiyuan-radar-0.1.0-release.apk`（或 debug 版；以 release 目录实际文件名为准）。

### 3.2 Android 手机

- 直接安装：桌面 `会员雷达-手机安装\会员雷达-v0.1.0-Android测试版.apk`，或项目 [release/](release/) 下的 APK。
- 当前提供两版：
  - `release/huiyuan-radar-0.1.0-release.apk`（约 3.46 MB，R8 优化，**测试用 debug keystore 签名**）
  - `release/huiyuan-radar-0.1.0-debug.apk`（约 7.07 MB，调试签名）
- 两版均已替换为自有雷达 ¥ 启动图标与启动页；包名 `com.huiyuan.radar`；minSdk 26 / targetSdk 37；版本 0.1.0（versionCode 1）。
- **这是测试包，不是商店发布包**：正式上架 Android 商店需换成你自己的发布 keystore，并完成对应商店/备案/软著要求。当前未做真机安装测试（本机无 Android 设备/模拟器），已做签名、zipalign、清单与资源静态校验。
- 重新打包：`pnpm android:build` / `pnpm android:release` / `pnpm android:verify`（需要本机 `.toolchains` 中的便携 JDK/Android SDK 环境；脚本详情见 `scripts/android-*.mjs`）。

### 3.3 iPhone / iPad

- 当前可直接作为 **PWA** 使用：手机浏览器打开局域网地址 → Safari「分享 → 添加到主屏幕」。需要 HTTPS 部署才能完整启用 Service Worker/安装体验；局域网 HTTP 仅适合临时体验。
- 仓库已生成 **Capacitor iOS 工程** [ios/](ios/)：Bundle ID `com.huiyuan.radar`、显示名「会员雷达」、版本 0.1.0、仅 iPhone、最低 iOS 16.0、仅竖屏；已替换自有 App 图标与启动图。**iOS 工程内已同步 App Store 安全包**（`dist-appstore`，无第三方图标/无外链/无 Service Worker）。
- **Windows 无法编译/上传 iOS 应用**。需要 Mac + Xcode，或 Xcode Cloud / Codemagic / GitHub Actions macOS Runner；详细步骤见 [docs/IOS_BUILD.md](docs/IOS_BUILD.md)。
- App Store 提交素材：`app-store-assets/AppIcon-1024.png`、`screenshots-captioned/`（6.9" 带营销标题，安全版）、`screenshots-safe/`（6.9/6.7/6.5 原始 UI）、`screenshots/`（普通版，仅内部预览）。
- 法务页面：填写 `legal.config.json` → `pnpm legal:build` → 部署 `public/legal/`；填写后的备案号/隐私/支持链接会自动显示在 App「我的」页脚。
- 上架所需资质、审核风险、竞品判断与待办见 [上架行动清单](docs/APP_STORE_CN_ACTION_PLAN.md)、[上架与竞品调研](docs/appstore-cn-research.md)、[商店资料草稿](docs/APP_STORE_LISTING_DRAFT.md)、[竞品扫描](docs/COMPETITOR_SCAN.md)。

### 3.4 开发预览

```bash
pnpm install
pnpm dev             # http://127.0.0.1:5173
pnpm build           # 普通生产构建到 dist/（PWA，官方图标 + 外链）
pnpm build:appstore  # 安全模式构建到 dist-appstore/（无第三方图标/外链/Service Worker）
pnpm serve           # 自建静态服务（4173；支持 gzip、/download/APK、局域网）
pnpm serve:appstore  # 安全包静态服务（4180）
pnpm preview         # Vite 静态预览（4173）
pnpm qa              # 71 项产品验收 + 截图（需先启动 serve）
pnpm qa:appstore     # 45 项 App Store 技术自检 + 人工待办清单（需 4180 服务）
pnpm legal:build     # docs/legal/*.md → public/legal/*.html（读取 legal.config.json）
pnpm store:assets    # 普通版三尺寸 App Store 截图
pnpm store:assets:safe  # 安全版三尺寸 App Store 截图（需 4180 服务）
pnpm store:captioned # 6.9" 带营销标题 App Store 截图
pnpm ios:appstore    # 将安全包拷贝进 iOS 工程（Windows 可用）
pnpm ios:appstore:sync  # macOS 上 cap sync ios 并解析 SPM 依赖
```

---

## 4. 数据更新与二次开发

### 4.1 价格库流水线

```
research/*.json  ──merge-research.mjs──▶  src/data/catalog.json
                                              │
                                    sync-data.mjs（压缩）
                                              ▼
                                     public/data/catalog.json
                                              │  fetch(no-store) + PWA NetworkFirst
                                              ▼
                                         应用运行时
```

- 调研数据规范：[research/SCHEMA.md](research/SCHEMA.md)。每个服务/方案必须有来源 URL、核验日期、置信度；方案区分个人/学生/家庭/TV/联合/新人/其他。
- 更新数据：修改 `research/*.json` → `pnpm merge:data` → `pnpm build` → 重新同步 APK/iOS。
- 合并脚本：`scripts/merge-research.mjs`（去重、补图标/商店链接、清洗价格与类型、排序、写 meta 统计）。
- 远程更新（不重新打包）：部署时设置 `VITE_CATALOG_URL=https://你的域名/data/catalog.json` 后构建；应用会 `fetch(no-store)` 并在 PWA 中 NetworkFirst 缓存。APK/iOS 仍会内嵌构建时快照作为离线兜底。
- **真正的“实时”**：建议下一步加服务端定时任务（官方页面/内购价格校验 → 生成 catalog → CDN），并接入 APNs/FCM 推送；当前前端已支持刷新、版本号展示、价格快照记录与到价状态，可直接对接。

### 4.2 构建与合规开关

| 变量 / 文件 | 作用 | 说明 |
|---|---|---|
| `legal.config.json` | 法务与备案配置 | 填 `operator` / `email` / `icp` / `privacyUrl` / `supportUrl`；`pnpm legal:build` 生成法务页，同时自动注入 App 页脚（备案号链接工信部备案系统） |
| `VITE_CATALOG_URL` | 远程价格库地址 | 默认同源 `./data/catalog.json` |
| `.env.appstore` → `VITE_SAFE_STORE=true` | 安全品牌模式 | `pnpm build:appstore` 使用；第三方图标换为自有单字图形，移除第三方图标文件与字段，详情页隐藏外链/来源跳转（来源仍以文字展示），禁用 PWA/Service Worker |
| `VITE_SAFE_ICONS=true` | 仅替换图标 | 保留外链，只用单字图标（如需自定义普通构建） |
| `VITE_ICP_NUMBER` / `VITE_PRIVACY_URL` / `VITE_SUPPORT_URL` | 旧 env 方式（已不优先） | 现在统一由 `legal.config.json` 注入；如需脚本覆盖，改配置后重新构建即可 |

> 安全包已构建并同步进 iOS：`dist-appstore/`（约 1.1 MB，无 WebP、无 `sw.js`、无 `manifest.webmanifest`）。**不要在 Mac 上直接 `npx cap sync ios`**，否则会用普通 `dist` 覆盖安全包；请使用 `pnpm ios:appstore:sync` 或设置 `CAP_WEB_DIR=dist-appstore`。
> 普通预览/Android APK 仍使用官方图标与外链，便于识别与日常使用；提交 App Store 默认建议用安全包，除非你明确选择保留官方图标/外链并自行承担 5.2.1/3.1.1 风险。

### 4.3 关键文件

```
src/pages/          HomePage / AppDetailPage / WatchlistPage / ComparePage / SearchPage / MePage
src/components/     AppIcon / DealCard / ServiceRow / TargetPriceSheet / PriceChart / Sheet / TabBar / Chips ...
src/state/          AppStore：价格库加载、localStorage、关注/提醒/价格快照、刷新、离线/安装
src/lib/            selectors / catalog / format / types
src/data/           editorial（分类/订阅类型/预设/别名）、catalog.json、app-meta.json
public/icons/       PWA 图标、应用图标（webp）、Windows ico
public/legal/       由 docs/legal/*.md 生成的法务/支持页面（部署用）
research/           调研原始 JSON、SCHEMA、notes
scripts/            merge/sync/icons/serve/qa/store-assets/captioned/legal/android-*/ios-*
docs/               App Store 调研、行动清单、商店资料、法务草稿、iOS 构建
app-store-assets/   App 图标、普通/安全/带标题三套截图
android/ ios/       Capacitor 原生工程
legal.config.json   运营主体/邮箱/备案号/法务 URL 配置（提交前填写）
.env.appstore       安全模式构建开关
```

---

## 5. 验收与质量

- **自动化验收 71/71 通过**：`pnpm qa`（Playwright + 本机 Chrome，390×844 手机视口）。覆盖：
  - 首页/优惠/63 个应用/无横向溢出；
  - 已关注详情、默认选中关注方案、低至价格口径、订阅类型筛选、改追方案；
  - 关注清单：4 个关注、已达目标价、关注后降价、目标价弹层预填；
  - 搜索「学生」匹配方案、B站别名、跳转详情与搜索历史；
  - 同类比价（AI 7 个付费应用、视频 9 个）与组合算账（追剧套装 ¥842/年；切换月付后年化 ¥904；添加/移除/清空）；
  - **模拟价格库更新**：B站年卡 148 → 128，提示“新达到目标价”，关注清单显示“较关注时省 ¥40”与“已达目标价”；
  - **PWA**：Manifest（standalone/3 图标/iOS touch icon/theme-color）、Service Worker 激活、离线重载后仍可打开并显示 63 个应用、离线提示条；离线无控制台错误；
  - 桌面侧栏、侧栏标题换行。
- **App Store 技术自检 45/45 通过**：`pnpm qa:appstore`（需先启动 `pnpm serve:appstore`）。覆盖安全包（无第三方图标/WebP/SW、价格库 63/342、无外链按钮、无购买文案、无第三方图标请求）、iOS 工程（安全包同步一致、1024 无透明图标、2732 启动图、仅 iPhone/竖屏/iOS 16+/0.1.0/加密豁免）、三尺寸截图与带标题截图、法务页与 `legal.config.json` 待办清单。另有 11 项人工待办（主体、邮箱、ICP、Apple 账号、Mac 构建等），见 `pnpm qa:appstore` 输出。
- 产物权重：普通 dist 约 1.5 MB（含 63 个 WebP 图标约 320 KB、法务页）；安全包 dist-appstore 约 1.1 MB；APK release 约 3.46 MB。
- 说明：QA 中的关注数据为模拟种子数据（4 个关注、1 个已达目标价、关注时价格 168 → 当前 148），用于验证降价/目标价逻辑与截图；不是线上用户数据。

---

## 6. 国区 App Store：结论与下一步

**竞品结论（2026-12-15）**：国区 App Store 暂未发现「国产应用会员价格 + 关注清单 + 到价提醒 + 组合算账」的直接竞品 App。邻近的原生 App 是 App Store 价格/内购追踪（关注清单 Pinlist、Follow、AppTide、AppSight、PutApp）与个人订阅管理（Pandora 等）；综合导购（什么值得买、慢慢买、省钱快报）覆盖会员促销内容但不做结构化订阅目录。**但网页/小程序赛道已有接近玩家**：会员比比（vip.quova.me，2026-11 上线，约 67 个方案，月价/续费/联合卡计算/到期日历）与熙狐订阅（isunfox.cn + 微信小程序，约 24 服务/42 报价，带购买闭环与联盟佣金）——原生 App 位置仍空着，但窗口期有限。详细数据与链接见 [docs/COMPETITOR_SCAN.md](docs/COMPETITOR_SCAN.md) 与 [docs/appstore-cn-research.md](docs/appstore-cn-research.md)。

**要上国区 App Store，至少需要：**

1. **Apple Developer Program**（个人或公司；$99/年，中国区常见 ¥688/年；公司需 D-U-N-S；中国区可用 Apple Developer App 注册）。
2. **macOS/Xcode 或云 Mac** 构建、签名、上传；本仓库 iOS 工程与安全包已就绪，但 Windows 无法产出 IPA。
3. **APP 备案（工信部）**：中国区上架需提供 ICP 备案号；涉及域名/服务器/接入商与主体材料；取得后填入 `legal.config.json`，App 会显示备案号并链接 [beian.miit.gov.cn](https://beian.miit.gov.cn/)；App Store Connect 填同一号码。周期最长（官方 20 个工作日，整体按 4–8 周预留）。
4. **隐私政策/支持页/用户协议**（公网 HTTPS）与 App Store Connect 隐私标签；本仓库已提供法务页面生成器与配置（`legal.config.json` → `pnpm legal:build`），当前建议「Data Not Collected」，但需与服务器日志实际情况一致。
5. **合规处理**：第三方图标/名称（5.2.1）、外链购买（3.1.1/3.1.3）、Capacitor 套壳（4.2）、不实“实时/最低价”宣传（2.3.1）。提交版已准备**安全模式**：自有单字图标、无第三方图标文件、无外链/购买按钮、无 Service Worker；普通预览包仍保留官方图标。
6. **价格更新机制**：上架前保持人工复核；建议尽快补服务端定时校验与系统推送，避免“快照”与宣传不一致。
7. **名称/商标**：2026-12-15 国区 App Store 未见同名「会员雷达」；仍需 App Store Connect 占名与 CNIPA 商标检索（建议第 9/35/42 类）。
8. **素材**：App 图标 1024、6.9" 带标题截图、三尺寸安全版截图、商店文案、审核备注、法务页均已备好。
9. **若未来做 Pro 订阅/推送**：iOS 内数字权益必须走 IAP（中国区标准佣金 25%；SBP/首年后续订 12%）；中国区外链支付不适用；需更新隐私标签、订阅条款与审核说明。

完整依据、成本、时间线与待决策事项：[上架行动清单](docs/APP_STORE_CN_ACTION_PLAN.md)、[上架与竞品调研](docs/appstore-cn-research.md)、[竞品扫描](docs/COMPETITOR_SCAN.md)、[商店资料草稿](docs/APP_STORE_LISTING_DRAFT.md)、[iOS 构建说明](docs/IOS_BUILD.md)。

**要真正提交，现在需要你拍板/提供：**

- 用**个人**还是**公司**主体？公司是否已有营业执照/对公账户？（若 6–12 个月内确定做 Pro/推送，建议公司；只做免费 MVP 可个人。）
- 支持邮箱、运营主体名称、是否已有域名 + 境内服务器 + APP 备案？
- App 名称是否用「会员雷达」？是否需要备选名/商标检索？
- 提交版是否确认用**安全模式**（自有单字图标、无外链）？首版是否**免费无内购**？（建议均为“是”。）
- 是否有 Mac / 愿用 Xcode Cloud / Codemagic 构建？谁来做备案与审核提交？
- 是否启动下一阶段：服务端定时更新 + 推送、Pro 订阅？

> 我已按“个人免费 MVP + 安全模式 + 免费无内购”作为默认推荐继续准备；你只要给出主体/邮箱/域名/备案信息，就能把法务页与安全包一键生成好。
- 隐私政策/支持页的主体名称、邮箱、地址。

---

## 7. 已知限制与路线图

**V0.1 限制**

- 价格是人工核验快照，非全自动实时；部分活动价/低置信方案需持续复核。
- 到价提醒仅应用内生效（打开/回到前台/刷新时检查）；无系统推送；无后台任务。
- 无账号与云同步；关注/目标价只在本机；清除数据即丢失。
- 历史价格点覆盖有限（20 个方案有多个点；其余为首次记录 + 关注后本地记录）。
- Android 未做真机测试；release 为测试签名；iOS 未编译（需 Mac）。
- 第三方图标/名称与官方外链的 App Store 合规风险需在提交前决策。
- App Store 国区未提交（需主体、账号、备案、Mac 构建、审核）。

**路线图**

1. **服务端**：价格库定时校验/手工后台、官方页面变更监测、历史快照、CDN；远程 `catalog.json`。
2. **推送**：APNs/FCM + 到价/降价/续费提醒；本地续费日历；通知偏好与免打扰。
3. **数据深度**：更多应用（教育、出行、健康、运营商等）、渠道/端（官网 vs App Store 内购 vs 电商旗舰店）、地区/账号差异、可信度与来源管理后台。
4. **原生体验**：iOS/Android 本地通知、小组件（关注方案与目标价）、分享卡片、桌面快捷方式（Android 动态图标）、iPad 适配。
5. **变现（可选）**：Pro 订阅（无限关注/推送/历史曲线/组合导出）走 IAP；或联盟返佣（需显著标注，避免“导购”与客观性冲突）；广告不建议早期引入。
6. **社区与运营**：价格纠错/爆料（需审核与防刷）、大促专题、订阅攻略内容；与“不卖会员、不代充”的定位保持边界。
7. **品牌与合规**：商标注册、图标授权、隐私合规审计、APP 备案与年度更新、备案号展示。

---

## 8. 版权、商标与免责声明

- 本项目的界面设计、Logo（雷达 + ¥）、代码与文案为原创；未复制 Pinlist / Follow 等产品的界面素材或代码；产品参考了「关注清单」类价格追踪的产品思路，特此说明。
- 第三方应用名称、图标与商标来自公开 App Store 信息，版权归各自开发者所有，仅用于识别、比价与信息展示，不代表合作、授权或背书。商用/上架前请评估授权或切换 `VITE_SAFE_STORE=true`。
- 字体：Manrope（SIL Open Font License）；图标：Lucide（ISC）。第三方应用图标来自中国区 App Store 公开信息；PWA 图标与启动图为本项目原创。
- 价格信息来自公开渠道，仅供参考；会员价格、权益、设备限制与活动规则以官方结算页为准。本应用不提供购买、代充、代下单或支付服务，不构成购买建议。
- 法务页面：内容源 [docs/legal/](docs/legal/)，内部维护说明 [docs/legal/README.md](docs/legal/README.md)；填写 [legal.config.json](legal.config.json) 后 `pnpm legal:build` 生成 [public/legal/](public/legal/)（隐私政策、用户协议、帮助与支持）；正式发布前请替换主体/邮箱/备案号并让法务确认。

---

*当前版本为可体验的 V0.1，功能与数据已尽量做全，同时保持包体轻量（无大字体包、图标按需缓存、数据异步加载）。下一步先听你的建议，再决定补强数据实时性、iOS 上架还是产品商业化。*
