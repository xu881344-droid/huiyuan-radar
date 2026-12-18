# 会员雷达 · Android APK 交付说明（V0.3）

> 打包时间：2026-12-18 18:25（+08:00） · Capacitor 9.2.0 · AGP 9.4.1 · Gradle 9.8.2 · JDK 21  
> 工作目录：`C:\Users\mFct1\OneDrive\Projects\huiyuan-radar`  
> 基于 2026-12-18 18:20 的普通构建：天蓝主题；**266 个应用 / 1,286 个方案 / 16 大品类**；App Store 渠道自动核验（897/988 命中、24 个调价采纳、91 未匹配保留人工复核）；含法务页占位（默认未配置主体，页脚不显示备案号/政策链接）。

## 1. 交付产物

| 文件 | 大小 | SHA-256 | 签名 | 用途 |
| --- | --- | --- | --- | --- |
| `release/huiyuan-radar-0.3.0-debug.apk` | 9,705,855 B（9.26 MiB） | `3df18de31cdb5f985017f14fd84f7a218a88cb33ce34144acf1618134e2f2c1d` | debug 签名（v2） | **首选测试安装包**；未开启 R8，最接近 PWA 行为 |
| `release/huiyuan-radar-0.3.0-release.apk` | 5,947,285 B（5.67 MiB） | `b317a69cfdbc70243789f7d33dfde5756b3126a2595c78698dbc3a02252448da` | debug 签名（v2 + v3） | 体积更小（R8 压缩 + 资源优化），同样可侧载 |

- 两个 APK 使用**同一个 debug keystore** 签名（`C:\Users\mFct1\.android\debug.keystore`），可互相覆盖安装；`applicationId` 相同（`com.huiyuan.radar`），versionName `0.3.0` / versionCode `3`，**同一台手机只装其一**。
- 这是**测试签名包**，不是应用商店发布包；正式上架 Android 商店需换成发布 keystore，并完成对应商店/备案/软著要求。
- `SHA256SUMS.txt` 记录当前 APK 与关键文件的校验值。
- 本机无 ADB 设备，未做真机安装/运行；已通过静态可安装性校验（签名有效 + zipalign + 清单/资源完整 + 与 dist 逐字节一致），日志见 `release/logs/verify.log`。
- 桌面投放：`pnpm desktop:package` 已把 APK 复制到 `桌面\会员雷达-手机安装\` 并生成使用说明；旧版 0.2.0 APK 已从 release 与桌面文件夹清理。

安装：把 APK 传到手机 → 文件管理器点击安装（允许“安装未知应用”）；或 `adb install -r release\huiyuan-radar-0.3.0-debug.apk`。

## 2. 应用与版本

| 项 | 值 |
| --- | --- |
| appId / applicationId | `com.huiyuan.radar` |
| appName / 桌面名称 | 会员雷达 |
| versionName / versionCode | `0.3.0` / `3` |
| 启动 Activity | `com.huiyuan.radar.MainActivity` |
| minSdk / targetSdk / compileSdk | 26（Android 8.0）/ 37 / 37 |
| 技术栈 | Capacitor 9.2.0（`@capacitor/core`、`@capacitor/android`、`@capacitor/cli`） |
| 主题色 | 背景 `#EEF7FF`；图标天蓝渐变 `#6FCBFF → #1E8FE0 → #0A3E66`；启动页天蓝 |
| 权限 | `INTERNET`（Capacitor 默认；数据/图标/法务页内嵌，基础使用不依赖网络） |
| 包内 Web 入口 | `assets/public/index.html`（相对路径 `./assets/`） |
| 入口 JS / CSS | `index-DU5oGeu3.js`（405,206 B）/ `index-B8tDwNCN.css`（69,378 B） |
| 入口 JS SHA-256 | `6dc2354b1527ee6fa678e2f06a3572508fd543f680a2e3e5515babe2480d127b` |
| 入口 CSS SHA-256 | `04d6b65c13a2b148f239697b75f6d013b9bd276b7056234a0e46a6bc7cce58c0` |
| `dist/index.html` SHA-256 | `cffd3f8cab10e57209bf735ad6e982aeda654b5dc538761debc7aaa439b5263f` |
| 内嵌价格库 | `assets/public/data/catalog.json`，1,559,973 B，**266 个应用 / 1,286 个方案 / 16 大品类** |
| 价格库快照 | 2026-12-18 18:20（北京时间）；`meta.version = 0.3.0`；`liveVersion=2`；`liveCoverage`: 988 可核验 / 897 命中（90.8%）/ 24 调价采纳 / 91 未匹配 / 295 人工复核；全库覆盖 69.8% |
| 价格库 SHA-256 | `a596726b2a195cc1a6263db40c2b708ece50110df4e0587a063d686672a9da0b` |

- 图标/启动页为自有天蓝「雷达 + ¥」图标；266 个应用图标（含新增 157 个）为公开 App Store 信息，仅用于识别；Android 图标/启动图与源产物一致。
- 内含普通版应用图标、外链与法务页面（`assets/public/legal/`），默认未填主体/备案号；填写 `legal.config.json` 后重新构建才会显示页脚信息。**App Store 提交**请使用 `dist-appstore`/iOS 安全包（无第三方图标/外链），不是本 APK。

## 3. 实时更新与手机端说明

- 本 APK 内置 2026-12-18 18:20 的**已自动核验快照**：App Store 渠道 897/988 命中（90.8%），91 个未匹配保留人工价；首轮 27 个变化中 3 个错配被拒绝、24 个采纳（如微信读书月卡 30→6、QQ音乐听书 6→8、Keep AI 68→60、番茄小说 4 档、云听 VIP 18→28/50→78、快影会员 88→128 等）。
- **手机端自动实时更新**需要：把 `scripts/live-server.mjs` 部署到公网 HTTPS，并在构建 APK 时设置 `VITE_CATALOG_URL=https://你的域名/data/catalog.json`，然后重新打包。当前 APK 未设置远程 URL，因此默认使用内置快照（离线可用）；部署步骤见项目 `README.md` 与 `docs/LIVE_UPDATE.md`。
- 桌面端（`会员雷达` 快捷方式）启动本地 live 服务，默认每 30 分钟自动核验 App Store 渠道价格，客户端通过 SSE/轮询自动同步；全量约 24 分钟（216 个 App Store 应用）；失败 10 分钟重试。
- 系统级推送（APNs/FCM）尚未接入；到价提醒仅在应用内生效。

## 4. 校验记录

- `aapt2 dump badging`：包名、版本（0.3.0 / 3）、SDK、应用名、启动 Activity 匹配。
- 图标/启动页资源与天蓝源产物一致；Web 资源与当前 `dist/` 逐字节一致（入口 JS `index-DU5oGeu3.js`、CSS `index-B8tDwNCN.css`、价格库 266/1,286）。
- `apksigner verify`：签名有效（debug v2 / release v2+v3，Android Debug key）。
- `zipalign -c 4`：通过。
- 完整日志：`release/logs/verify.log`、`build-debug.log`、`build-release.log`。
- 备注：Android 构建中间目录在 OneDrive 下偶发 ReparsePoint/删除失败；已通过“重写 dist 为本地普通文件 + 清理 `android/app/build` 与 `android/build`”解决，重建后校验通过。后续重建如遇同类错误可按此处理。

## 5. 重新打包

```powershell
cd C:\Users\mFct1\OneDrive\Projects\huiyuan-radar
pnpm run android:build            # debug（默认会先重新构建普通 dist）
pnpm run android:release          # debug + release（测试签名）
node scripts/android-build.mjs --skip-web --release --skip-assets   # 复用现有 dist，快速重打
pnpm run android:verify           # 校验 release/*.apk
```

> 若改动 `src/`/数据：先 `pnpm build` 再重打；若改动 `legal.config.json`/法务页：先 `pnpm legal:build` 再 `pnpm build` 再重打。  
> 若要让手机端连接公网实时价格库：先设置 `$env:VITE_CATALOG_URL='https://你的域名/data/catalog.json'`，再 `pnpm build` 后重打。  
> `versionCode` 在 `scripts/android-build.mjs` 中维护（当前 3）；每次正式升级递增，`scripts/android-verify.mjs` 同步校验。

## 6. 已知限制

1. 未真机验证；R8 release 若出现运行时问题，请改用 debug APK（两者同签名，可互相覆盖）。
2. 手机端默认使用内置快照；远程实时更新需公网部署 + `VITE_CATALOG_URL` 重打包（当前未配置）。
3. 仅 debug 签名，不可上架；正式发布需发布 keystore。
4. WebView 内 PWA Service Worker 可能缓存旧资源；覆盖安装后若数据/页面未更新，清除应用数据或重装。
5. 自动核验只覆盖 App Store 渠道（897/988 命中；91 未匹配与 295 个官网/活动价方案保持人工复核）；系统推送未接入；边界项/低置信清单见 `docs/COVERAGE_AND_GAPS.md`。
