# 会员雷达 · Android APK 交付说明（V0.2）

> 打包时间：2026-12-16 18:42（+08:00） · Capacitor 9.2.0 · AGP 9.4.1 · Gradle 9.8.2 · JDK 21  
> 工作目录：`C:\Users\mFct1\OneDrive\Projects\huiyuan-radar`  
> 基于 2026-12-16 18:39 的普通构建：天蓝色主题；109 个应用 / 584 个方案；App Store 渠道已自动核验（314/363 命中，13 个调价，49 个未匹配保留人工复核）；含法务页面占位（默认未配置主体，App 页脚不显示备案号/政策链接）。

## 1. 交付产物

| 文件 | 大小 | SHA-256 | 签名 | 用途 |
| --- | --- | --- | --- | --- |
| `release/huiyuan-radar-0.2.0-debug.apk` | 8,720,416 B（8.32 MiB） | `fd092e4b1d8d04821f921d5a9b2e0a6514aa91adef47ee9ef040e583c927d22b` | debug 签名（v2） | **首选测试安装包**；未开启 R8，最接近 PWA 行为 |
| `release/huiyuan-radar-0.2.0-release.apk` | 4,987,818 B（4.76 MiB） | `25a5bcb11285bd1b93cdd9835e38b3d3b3e2f5169ab2f9b8629d6b02db8d2129` | debug 签名（v2 + v3） | 体积更小（R8 压缩 + 资源优化），同样可侧载 |

- 两个 APK 使用**同一个 debug keystore** 签名（`C:\Users\mFct1\.android\debug.keystore`），可互相覆盖安装；`applicationId` 相同（`com.huiyuan.radar`），versionName `0.2.0` / versionCode `2`，**同一台手机只装其一**。
- 这是**测试签名包**，不是应用商店发布包；正式上架 Android 商店需换成发布 keystore，并完成对应商店/备案/软著要求。
- `SHA256SUMS.txt` 记录当前 APK 与关键文件的校验值。校验：`Get-FileHash release\huiyuan-radar-0.2.0-debug.apk -Algorithm SHA256`。
- 本机无 ADB 设备，未做真机安装/运行；已通过静态可安装性校验（签名有效 + zipalign + 清单/资源完整 + 与 dist 逐字节一致），日志见 `release/logs/verify.log`。
- 桌面投放：`pnpm desktop:package` 把 APK 复制到 `桌面\会员雷达-手机安装\` 并生成使用说明；旧版 0.1.0 APK 已从 release 与桌面文件夹清理。

安装：把 APK 传到手机 → 文件管理器点击安装（允许“安装未知应用”）；或 `adb install -r release\huiyuan-radar-0.2.0-debug.apk`。

## 2. 应用与版本

| 项 | 值 |
| --- | --- |
| appId / applicationId | `com.huiyuan.radar` |
| appName / 桌面名称 | 会员雷达 |
| versionName / versionCode | `0.2.0` / `2` |
| 启动 Activity | `com.huiyuan.radar.MainActivity` |
| minSdk / targetSdk / compileSdk | 26（Android 8.0）/ 37 / 37 |
| 技术栈 | Capacitor 9.2.0（`@capacitor/core`、`@capacitor/android`、`@capacitor/cli`） |
| 主题色 | 背景 `#EEF7FF`；图标天蓝渐变 `#6FCBFF → #1E8FE0 → #0A3E66`；启动页天蓝 |
| 权限 | `INTERNET`（Capacitor 默认；数据/图标/法务页内嵌，基础使用不依赖网络） |
| 包内 Web 入口 | `assets/public/index.html`（相对路径 `./assets/`） |
| 入口 JS / CSS | `index-DCfnFOKt.js`（393,940 B）/ `index-B8tDwNCN.css`（69,378 B） |
| 入口 JS SHA-256 | `2b0ff0be1ebf3eed2d970727093e8577db1e03ae3330f693010e5bcabc09e78e` |
| 入口 CSS SHA-256 | `04d6b65c13a2b148f239697b75f6d013b9bd276b7056234a0e46a6bc7cce58c0` |
| `dist/index.html` SHA-256 | `6735efb8f223ce6430424923462234f7dcdc3b3f63eb02fc3f6b09f673d6d623` |
| 内嵌价格库 | `assets/public/data/catalog.json`，706,392 B，**109 个应用 / 584 个方案** |
| 价格库快照 | `meta.updatedAt = 2026-12-16T10:39:38.569Z`（北京时间 18:39:38），`meta.version = 0.2.0`；`liveVersion=1`；`liveCoverage`: 363 可核验 / 314 命中 / 13 变更 / 49 未匹配 / 218 人工复核 |
| 价格库 SHA-256 | `3e25b86f302e0b1c7ae11780bada1640298b790d8a6ce23aa2c6e35924e45527` |

- 图标/启动页为自有天蓝「雷达 + ¥」图标；自适应图标背景天蓝；启动页含「会员雷达」品牌字样；Android 图标/启动图与源产物一致（15+11 项）。
- 内含普通版应用图标、外链与法务页面（`assets/public/legal/`），默认未填主体/备案号；填写 `legal.config.json` 后重新构建才会显示页脚信息。**App Store 提交**请使用 `dist-appstore`/iOS 安全包（无第三方图标/外链），不是本 APK。

## 3. 实时更新与手机端说明

- 本 APK 内置 2026-12-16 18:39 的**已自动核验快照**（App Store 渠道 314/363 命中；含 13 个调价，如 QQ音乐听书 6→8、Keep 超级AI 68→60、智谱清言 SVIP 229→339、微信读书月卡 30→6 等；错误多期匹配已修正）。
- **手机端自动实时更新**需要：把 `scripts/live-server.mjs` 部署到公网 HTTPS，并在构建 APK 时设置 `VITE_CATALOG_URL=https://你的域名/data/catalog.json`，然后重新打包。当前 APK 未设置远程 URL，因此默认使用内置快照（离线可用）；部署步骤见项目 `README.md` 与 `docs/LIVE_UPDATE.md`。
- 桌面端（`会员雷达` 快捷方式）启动本地 live 服务，默认每 30 分钟自动核验 App Store 渠道价格，客户端通过 SSE/轮询自动同步，无需重装。
- 系统级推送（APNs/FCM）尚未接入；到价提醒仅在应用内生效。

## 4. 校验记录

- `aapt2 dump badging`：包名、版本（0.2.0 / 2）、SDK、应用名、启动 Activity 匹配。
- 图标/启动页资源与天蓝源产物一致；Web 资源与当前 `dist/` 逐字节一致（入口 JS `index-DCfnFOKt.js`、CSS `index-B8tDwNCN.css`、价格库 109/584）。
- `apksigner verify`：签名有效（debug v2 / release v2+v3，Android Debug key）。
- `zipalign -c 4`：通过。
- 完整日志：`release/logs/verify.log`、`build-debug.log`、`build-release.log`。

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
> `versionCode` 在 `scripts/android-build.mjs` 中维护（当前 2）；每次正式升级递增，`scripts/android-verify.mjs` 同步校验。

## 6. 已知限制

1. 未真机验证；R8 release 若出现运行时问题，请改用 debug APK（两者同签名，可互相覆盖）。
2. 手机端默认使用内置快照；远程实时更新需公网部署 + `VITE_CATALOG_URL` 重打包（当前未配置）。
3. 仅 debug 签名，不可上架；正式发布需发布 keystore。
4. WebView 内 PWA Service Worker 可能缓存旧资源；覆盖安装后若数据/页面未更新，清除应用数据或重装。
5. 自动核验只覆盖 App Store 渠道（314/363 命中）；49 个未匹配与 218 个官网/活动价方案保持人工复核；系统推送未接入。
