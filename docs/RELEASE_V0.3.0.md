# 会员雷达 V0.3.0 发布说明

> 发布日期：2026-12-18 · 数据快照：2026-12-18  
> 代码许可证：[MIT](../LICENSE)（第三方应用名称/图标/商标/数据不在 MIT 授权范围）

## 下载

| 文件 | 大小 | 说明 |
|---|---|---|
| `huiyuan-radar-0.3.0-debug.apk` | 10.41 MB | Android 测试包（首选）；未开 R8，最接近 PWA 行为 |
| `huiyuan-radar-0.3.0-release.apk` | 6.48 MB | Android R8 精简版；体积更小 |
| `huiyuan-radar-0.3.0-web.zip` | 2.47 MB | 静态 Web 包（`dist/`）；解压到任意静态服务器/对象存储即可使用 |
| `SHA256SUMS.txt` | — | 关键文件 SHA-256 校验值 |

- 两个 APK 均为 **debug 签名测试包**，不可上架应用商店；同包名 `com.huiyuan.radar`，同一台手机只装一个。
- Android 8.0+（minSdk 26）/ targetSdk 37；versionName `0.3.0` / versionCode `3`。
- 在线静态演示：<https://xu881344-droid.github.io/huiyuan-radar/>（无后端，不会自动更新价格）。
- 实时自动更新：自托管 `pnpm live`；详见 [LIVE_UPDATE.md](./LIVE_UPDATE.md)。

## 本版内容

- **应用图标更新（2026-12-18 晚，图标更新版）**：应用图标更换为「王冠雷达」图标；源图 `app-store-assets/AppIcon-source.png`（已裁去黑边并补底为 1024×1024 不透明全幅）；`scripts/build-app-icons.mjs` 改为从源图生成 PWA/favicon/ICO/App Store 图标；Android、iOS、Splash、三套截图、APK 与 Web 包同步重建（APK/Web 包哈希见 `SHA256SUMS.txt`）。
- **16 大品类**：AI、视频、体育、音乐、阅读、网盘办公、设计与剪辑、学习考试、健康医疗、生活美食、电商购物、出行旅行、社交婚恋、游戏加速、母婴亲子、金融理财。
- **266 个应用 / 1,286 个订阅方案 / 7 类订阅形态**；较 V0.2 新增 157 个应用 / 702 个方案。
- **App Store 渠道自动核验**：216 个 App Store 应用全部成功、0 失败；897/988 个可核验方案命中（90.8%）；91 个未匹配保留人工价；24 个调价采纳（3 个错配被拒绝/人工保留）；全库自动覆盖 69.8%；295 个官网/活动价方案人工复核。
- 天蓝色主题；266 个应用图标；搜索别名约 160 个；11 个组合预设；16 品类覆盖看板。
- 实时服务：每 30 分钟自动核验；SSE + 90 秒轮询 + ETag/304；失败 10 分钟重试；子进程超时 3600 秒。
- QA：`pnpm qa` 78/78；`pnpm qa:live` 85/85；`pnpm qa:appstore` 46/46；Android 校验 0 失败。
- 覆盖与未纳入原因：[COVERAGE_AND_GAPS.md](./COVERAGE_AND_GAPS.md)。

## 已知限制

- 自动核验只覆盖 App Store 渠道；官网活动价、学生/联合/首月优惠、大量生活/电商/出行会员仍为人工复核。
- 91 个未匹配方案保留研究价；低置信：应用 8 个 / 方案 43 个，均保留标注。
- 手机 APK 内置 2026-12-18 构建快照；手机端自动更新需自建公网 HTTPS 实时服务并设置 `VITE_CATALOG_URL` 重打包。
- 系统推送（APNs/FCM）未接入；到价提醒仅应用内生效。
- iOS 工程在仓库 `ios/`，未提供预编译 IPA、未提交 App Store。
- 价格以官方结算页为准；本项目不提供购买/代充/支付，不构成购买建议或投资建议。

## 校验

`SHA256SUMS.txt` 包含 APK、Web 包与关键构建文件校验值。校验：

```powershell
Get-FileHash release\huiyuan-radar-0.3.0-debug.apk -Algorithm SHA256
```

## 免责声明

应用名称、图标、商标与截图来自公开 App Store 信息，版权归各自权利人所有，仅用于识别、比价与信息展示；本项目与各应用开发者、Apple、Google 及应用商店无关联、合作或授权关系。如权利人认为使用不当，请通过 GitHub Issues 联系处理。
