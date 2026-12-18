# 更新日志 / Changelog

本项目遵循 [语义化版本](https://semver.org/lang/zh-CN/)；数据快照日期与版本号分开记录。完整发布说明见 [Releases](https://github.com/xu881344-droid/huiyuan-radar/releases)。

## V0.3.0 — 2026-12-18

**16 大品类 / 266 个应用 / 1,286 个方案**

- 品类从 7 类扩为 16 类：AI、视频、体育、音乐、阅读、网盘办公、设计与剪辑、学习考试、健康医疗、生活美食、电商购物、出行旅行、社交婚恋、游戏加速、母婴亲子、金融理财；旧应用完成分类迁移。
- 新增 157 个应用 / 702 个方案（8 组主调研 + 2 组缺口补录）。
- App Store 渠道全量自动核验：216 个应用全部成功、0 失败；897/988 个可核验方案命中（90.8%）；91 个未匹配保留人工价；24 个调价采纳（3 个错配拒绝/人工保留）；全库自动覆盖 69.8%；295 个人工复核方案。
- 新增 11 个组合预设、约 160 个搜索别名、16 品类覆盖看板；266 个应用图标。
- 实时链路：默认 30 分钟自动核验、SSE + 90 秒轮询 + ETag/304、失败 10 分钟重试、单次超时 3600 秒；`--max-pages=8` 默认抓取。
- Android 0.3.0（versionCode 3）debug/release 测试包；iOS 工程 0.3.0 Build 3（未构建/未上架）。
- QA：78/78、qa:live 85/85、qa:appstore 46/46；Android 校验 0 失败。
- **GitHub 开源发布**：公开仓库、MIT License、GitHub Pages 静态演示、Releases（APK/Web 包）、重写公开 README、安全/贡献/Issue 模板、CI 与 Pages 自动部署工作流。
- **应用图标更新（2026-12-18 晚）**：更换为「王冠雷达」图标；`scripts/build-app-icons.mjs` 改为从 `app-store-assets/AppIcon-source.png` 生成 PWA/favicon/ICO/App Store 图标；Android、iOS、Splash、三套截图、APK 与 Web 包同步重建。
- **GitHub 原生自动更新**：新增 `Refresh prices & deploy Pages` 工作流（手动 + 每天北京时间 03:17），全量核验后提交 `catalog.json` 并部署 Pages；说明见 [docs/GITHUB_AUTOMATION.md](docs/GITHUB_AUTOMATION.md)。
- 新增覆盖与缺口文档：[docs/COVERAGE_AND_GAPS.md](docs/COVERAGE_AND_GAPS.md)、[docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md)、[docs/RELEASE_V0.3.0.md](docs/RELEASE_V0.3.0.md)。

## V0.2.0 — 2026-12-16

**7 大品类 / 109 个应用 / 584 个方案**

- 全站天蓝色视觉改版；新 App 图标、Splash、App Store 截图（普通/安全/带标题）。
- 新增本地实时链路：`scripts/live-server.mjs` + `scripts/refresh-prices.mjs`；App Store 渠道自动核验、SSE/轮询/ETag、覆盖与变更记录。
- 实时刷新超时/失败重试修复；QA 71/71、qa:live 85/85、qa:appstore 45/45。
- 法务页面模板、隐私/支持页占位、上架资料与 iOS 工程 0.2.0 Build 2。

## V0.1.0 — 2026-12-15

**7 大品类 / 63 个应用 / 342 个方案**

- 首个可用版本：今日、应用详情、关注清单、到价提醒、同类比价、组合算账、搜索。
- PWA 离线、本地关注/目标价、天蓝色初版、Android APK 0.1.0。
- 价格库为 2026-12-15 人工核验快照；QA 71/71。
