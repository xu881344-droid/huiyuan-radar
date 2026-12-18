# V0.3 品类扩充 · 暂停现场与续做说明（2026-12-16 23:45）

> **最终状态（2026-12-18）：已完成并合并到 master（`9f5d5a6`）。** 最终 **266 应用 / 1,286 方案 / 16 大品类**（8 组主调研 136 个 + 2 组缺口补录 21 个）；App Store 自动核验 **897/988（90.8%）**、91 未匹配、**24 个调价采纳**（3 个错配拒绝/人工保留）；V0.3.0（Android versionCode 3 / iOS Build 3）、APK、三套截图、实时服务、覆盖与缺口文档均已交付。**下方是 2026-12-16 暂停时的现场记录，仅作历史留档；最新状态以 [README](../README.md)、[COVERAGE_AND_GAPS](./COVERAGE_AND_GAPS.md)、[LIVE_UPDATE](./LIVE_UPDATE.md) 为准。**

> 用户要求「先做到这吧」，本文件记录暂停时的准确状态，避免下次接续时误判。
> **当前可运行版本仍是稳定的 V0.2.0（109 应用 / 584 方案 / 7 类迁移前分类）**；V0.3 扩充的代码与数据在独立分支，尚未合并进 `master`。

## 1. 当前分支与安全状态

| 项 | 状态 |
|---|---|
| `master`（当前工作分支） | 稳定 V0.2.0：`fb0351a`（109 应用 / 584 方案；含实时刷新调度/超时修复） |
| `wip/v0.3-expansion` | 未完成扩充：`212b4dc`（16 品类改造、版本号 0.3.0、merge 配置、全部 8 组调研数据；**未合并、未构建**） |
| `research/extra3-wip/` | 本次全部调研原件（brief、8 个 JSON、8 份 notes）的只读副本，放在 master 便于查看 |
| 构建产物 | `dist/`、`dist-appstore/`、APK、iOS public、App Store 截图仍是 V0.2.0（18:39 快照 / 314/363） |
| 实时服务 | 重启电脑后未启动；双击桌面「会员雷达」或 `pnpm live` 可重启 V0.2 实时服务；`live-data/` 保留 22:04 数据 |
| 桌面/手机安装包 | 仍是 V0.2.0（0.2.0 APK；桌面快捷方式正常） |

> 也就是说：**用户现在打开应用，看到的还是稳定的 V0.2（109/584）**；没有半成品数据被合并进去。

## 2. 本次已完成的调研（8 组全部完成）

调研总览：**新增 136 个应用 / 612 个方案**；与现有 109 应用合并后为 **245 个应用 / 1,196 个方案 / 16 个品类**。
`scripts/validate-extra3.cjs`（在 WIP 分支）校验：**FATAL 0**；无 service/plan/App Store ID 重复；仅 7 条“仅 1 个方案”的提醒（抖音、雪球、麦德龙、首旅如家、亚朵、去哪儿、飞常准）。

| 批次文件（`research/extra3-wip/`） | 应用 | 方案 | 分类分布 | 备注 |
|---|---:|---:|---|---|
| `extra3-video-sports` | 16 | 78 | video 10 / sports 6 | 含快手超粉团、抖音短剧月卡、直播吧、雷速体育 4 个边界项；严格排除则 12/64 |
| `extra3-music-reading` | 18 | 91 | music 9 / reading 9 | 猫耳FM、全民K歌、唱吧、云听、微信听书、波点、十点读书、小宇宙、看理想；漫画/阅读 9 款 |
| `extra3-tools-design` | 18 | 85 | tools 9 / design 9 | 语雀、Xmind、ProcessOn、幕布、有道云笔记、UC网盘；轻颜/无他/B612/黄油/美篇/美图设计室/创客贴/图怪兽/MAKA |
| `extra3-study-parenting` | 17 | 80 | growth 4 / parenting 13 | K12 头部多为课程/学币，非会员；洪恩×3、凯叔、小猿AI 等 |
| `extra3-health` | 15 | 75 | health 15 | 咕咚、悦跑圈、华为/小米运动健康、美柚、潮汐、Now冥想、小睡眠、蜗牛睡眠、糖豆、每日瑜伽等 |
| `extra3-ai-finance` | 18 | 78 | ai 9 / finance 9 | 星野、猫箱、天工、纳米AI、通义万相、讯飞文书；同花顺、东方财富、雪球、财联社、华尔街见闻等 |
| `extra3-shopping-travel` | 16 | 33 | shopping 6 / travel 10 | 开市客、孩子王、屈臣氏、多点、麦德龙、转转；华住/首旅/亚朵/航旅纵横/首汽/T3 等；low 置信 5 个，需人工决定取舍 |
| `extra3-social-gaming` | 18 | 92 | social 12 / gaming 6 | Soul/陌陌/探探/世纪佳缘/珍爱/百合/伊对/爱聊/他趣/积目/青藤/牵手；UU/迅游/腾讯手游/biubiu/START/网易云游戏 |
| **合计** | **136** | **612** | — | 合并后 **245 应用 / 1,196 方案** |

**16 品类（WIP 代码已准备，未合并）**：`ai` AI、`video` 视频、`sports` 体育、`music` 音乐、`reading` 阅读、`tools` 工具、`design` 设计、`growth` 学习、`health` 健康、`life` 生活、`shopping` 电商、`travel` 出行、`social` 社交、`gaming` 游戏、`parenting` 母婴、`finance` 金融。

合并后预估分类分布（已含旧应用迁移）：AI 22、视频 22、体育 8、音乐 19、阅读 21、工具 27、设计 15、学习 16、健康 17、生活 9、电商 13、出行 16、社交 12、游戏 6、母婴 13、金融 9。

## 3. WIP 分支已改内容（未验证/未构建）

- 16 品类：`src/lib/types.ts`、`src/data/editorial.ts`（分类图标/颜色/搜索词/新组合预设）、`src/lib/selectors.ts`、`src/pages/ComparePage.tsx`、`HomePage.tsx`、`MePage.tsx`。
- 旧应用迁移映射：爱奇艺体育/腾讯体育→sports；剪映/快影/Canva/醒图/美图/稿定→design；Keep/薄荷→health；京东PLUS/淘宝88VIP/唯品会/拼多多/苏宁/网易严选/山姆→shopping；携程/飞猪/同程/滴滴/高德/哈啰→travel。
- 调研合并：`scripts/merge-research.mjs` 已加入 extra3 文件、新分类顺序、迁移映射、按品类排序。
- 图标自动发现：`scripts/fetch-app-icons.mjs` 自动从 `catalog` 的 `appStoreUrl` 读取新 App 的 App Store ID 抓图标（尚未运行）。
- 版本号预置 0.3.0 / Build 3 / versionCode 3（`package.json`、iOS pbxproj、android-build/verify、qa-appstore≥200、MePage、package-desktop）。
- 实时服务：超时提升到 3600 秒；自动刷新参数固定 `--max-pages=8 --delay=500 --app-delay=100`；失败 10 分钟重试；文档已更新（这些也在 WIP 分支；master 的 V0.2 仍是 1800 秒/旧参数）。
- 调研简报、校验脚本：`research/extra3-BRIEF.md`、`scripts/validate-extra3.cjs`。

## 4. 合并前需要拍板/处理的质量项

1. **边界应用取舍**：快手超粉团、抖音短剧月卡、直播吧、雷速体育（video-sports）；UC网盘（无独立 App，指向 UC浏览器）；丁香医生（仅 3 张特定人群年卡）；美篇（归 design 还是 social）；洪恩×3 / 凯叔归 parenting 还是 growth。
2. **低置信批次**：`extra3-shopping-travel` 只有 2 high / 9 medium / 5 low，且 15/16 个 App 无 App Store 内购，只能人工复核；建议合并时保留 confidence 标注，或仅收 high/medium 并补第二轮（途牛、锦江荟、一嗨、大润发 M 等）。
3. **可补录缺口**（已核验有会员但停止前未写入）：微医超级会员（15/42/80/150 元）、好大夫“小牛会员”（约 19.9 元/月，需再核验）、开言英语/多邻国/驾考宝典/233网校/高顿/东奥（growth 第二轮）、海马云电脑/Uki/网易UU主机加速器、酷狗唱唱/连尚/多看、央视影音（¥18/月）。
4. **多 SKU 价款**：珍爱/青藤/百合/探探/同花顺/凯叔/儿歌多多/KaDa 等存在同周期多 SKU 或活动价，页面展示时不要简单取最低价；合并后用 `offerName` 映射跑自动核验时需复核。
5. 图标：新应用约 136 个图标尚未抓取；`app-meta.json` 尚未更新；App Store 安全包会清第三方图标，不受影响。
6. 搜索别名：新应用的中文简称（UU、START、Soul、陌陌、探探、珍爱、开市客、华住、亚朵、航旅、小猿、洪恩、凯叔、叫叫、KaDa、同花顺、东方财富、财联社等）尚未加入 `SEARCH_ALIASES` / HOT_SEARCHES。

## 5. 续做步骤（下次说「继续」时）

```powershell
cd C:\Users\mFct1\OneDrive\Projects\huiyuan-radar
git checkout wip/v0.3-expansion
# 1) 处理第 4 节取舍/低置信项后：
node scripts/validate-extra3.cjs
node scripts/merge-research.mjs        # 先合并一次，得到 catalog（新 app 暂无图标）
node scripts/fetch-app-icons.mjs       # 自动按 appStoreUrl 抓新图标 + 更新 app-meta
node scripts/merge-research.mjs        # 再合并，写入 icon
# 2) 搜索别名 / 组合预设 / 数量断言 / QA / 构建
pnpm exec tsc --noEmit && pnpm build && pnpm qa
pnpm build:appstore && pnpm ios:appstore && pnpm store:assets:safe && pnpm store:captioned && pnpm qa:appstore
# 3) 实时链路：重跑全量（预计 15–25 分钟，超时 3600s），再决定是否固化进基线
# 4) Android/桌面/版本 0.3.0、README/App Store 文档/覆盖与未纳入清单、备份
```

> 完整现场也可直接查看 `wip/v0.3-expansion` 分支 diff；`research/extra3-wip/` 为本次调研原件副本，master 上不会参与构建/合并。
