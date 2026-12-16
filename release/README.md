# 会员雷达 · Android APK 交付说明

> 打包时间：2026-12-16 13:14（+08:00） · Capacitor 9.2.0 · AGP 9.4.1 · Gradle 9.8.2 · JDK 21
> 工作目录：`C:\Users\mFct1\OneDrive\Harness\guohuo-membership`
> 本轮基于 2026-12-16 13:10 的普通构建（含法务页面与备案链接占位代码；默认未配置主体信息，App 页脚不显示备案号/政策链接）。

## 1. 交付产物

| 文件 | 大小 | SHA-256 | 签名 | 用途 |
| --- | --- | --- | --- | --- |
| `release/huiyuan-radar-0.1.0-debug.apk` | 7,414,977 B（7.07 MiB） | `93f3fcf056ad41a64a91a2e534f252106089353695f9f1525063f063cee7e0f9` | debug 签名（v2） | **首选测试安装包**；未开启 R8，最接近 PWA 行为 |
| `release/huiyuan-radar-0.1.0-release.apk` | 3,640,255 B（3.47 MiB） | `34db922c944e01fccc19dbbd35a0a997e145b0771ae9aebf44936845ff441b6c` | debug 签名（v2 + v3） | 体积更小（R8 压缩 + 资源优化），同样可侧载 |

- 两个 APK 使用**同一个 debug keystore**签名（`C:\Users\mFct1\.android\debug.keystore`），因此互相覆盖安装不会签名冲突；`applicationId`、`versionCode` 相同（`com.huiyuan.radar` / 1），**同一台手机只装其一**。
- 这是**测试签名包**，不是应用商店发布包；正式上架 Android 商店需换成你自己的发布 keystore，并完成对应商店/备案/软著要求。
- `SHA256SUMS.txt` 记录当前 APK 与关键文件的校验值。校验：`Get-FileHash release\huiyuan-radar-0.1.0-debug.apk -Algorithm SHA256`。
- 本机 `adb devices` 无连接设备，未做真机安装/运行测试；已通过静态可安装性校验（签名有效 + zipalign + 清单/资源完整 + 与 dist 逐字节一致）。
- 桌面投放：`pnpm desktop:package` 会把 APK 复制到 `桌面\会员雷达-手机安装\` 并生成使用说明。

安装：把 APK 传到手机 → 文件管理器点击安装（允许“安装未知应用”）；或 `adb install -r release\huiyuan-radar-0.1.0-debug.apk`。

## 2. 应用与版本

| 项 | 值 |
| --- | --- |
| appId / applicationId | `com.huiyuan.radar` |
| appName / 桌面名称 | 会员雷达 |
| versionName / versionCode | `0.1.0` / `1` |
| 启动 Activity | `com.huiyuan.radar.MainActivity` |
| minSdk / targetSdk / compileSdk | 26（Android 8.0）/ 37 / 37 |
| 技术栈 | Capacitor 9.2.0（`@capacitor/core`、`@capacitor/android`、`@capacitor/cli`） |
| 主题色 | 背景 `#F4F4F0`；图标/启动页深绿 `#0D1310` |
| 权限 | `INTERNET`（Capacitor 模板默认；资源全部离线内嵌，正常使用不发起远程请求） |
| 包内 Web 入口 | `assets/public/index.html`（相对路径 `./assets/`） |
| 入口 JS / CSS | `index-DZgoPmFY.js` / `index-CVUxo6Z8.css` |
| 入口 JS SHA-256 | `d73985f1ddb94c720ba71bbc36f0db814166ae02a4417d4b386ca2654e2232c9` |
| 入口 CSS SHA-256 | `e4f95699570987006620183df096edd51baa2f78b55b0613823e4147e3549cc2` |
| `dist/index.html` SHA-256 | `2d30503956d7a96e7b654c51d750705e7fef0768881cd53aebfd362f0df53343` |
| 内嵌价格库 | `assets/public/data/catalog.json`，400,649 B，63 个应用 / 342 个方案 |
| 价格库快照 | `meta.updatedAt = 2026-12-15T15:06:55.435Z`（北京时间 23:06:55），`meta.version = 0.1.0` |
| 价格库 SHA-256 | `39170dcf7b267e640cd7e33f2c4be3fe3c35b4659d82bde3ce6ac3896fd39c14` |

- 图标/启动页为自有雷达 ¥ 图标（非 Capacitor 默认素材）；自适应图标背景 `#0D1310`；启动页含「会员雷达」品牌字样；细节见 `release/logs/verify.log`。
- 内含与普通构建一致的法务页面（`assets/public/legal/`），默认未填主体/备案号；填写 `legal.config.json` 后重新构建才会显示对应页脚信息。

## 3. 校验记录

- `aapt2 dump badging`：包名、版本、SDK、应用名、启动 Activity 匹配。
- 图标/启动页资源与源产物一致；Web 资源与 `dist/` 逐字节一致（入口 JS 为 `index-DZgoPmFY.js`）。
- `apksigner verify`：签名有效（debug v2 / release v2+v3，Android Debug key）。
- `zipalign -c 4`：通过。
- 完整日志：`release/logs/verify.log`、`build-debug.log`、`build-release.log`。

## 4. 重新打包

```powershell
cd C:\Users\mFct1\OneDrive\Harness\guohuo-membership
pnpm run android:build            # debug（默认会先重新构建普通 dist）
pnpm run android:release          # debug + release（测试签名）
node scripts/android-build.mjs --skip-web --release --skip-assets   # 复用现有 dist，快速重打
pnpm run android:verify           # 校验 release/*.apk
```

> 若改动了 `src/`，先 `pnpm build` 再重打；若改动了 `legal.config.json` / 法务页，先 `pnpm legal:build` 再 `pnpm build` 再重打。
> **App Store 安全包**（无第三方图标/外链）是单独构建 `dist-appstore`，用于 iOS/App Store；Android 当前交付为重打包的普通版（官方图标/外链），如 Android 商店也需要安全版请另行构建。

## 5. 已知限制

1. 未真机验证；R8 release 若出现运行时问题，请改用 debug APK（两者同签名，可互相覆盖）。
2. 价格库为打包快照；数据更新需重新构建覆盖安装（或后续接远程 `VITE_CATALOG_URL`）。
3. 仅 debug 签名，不可上架；`versionCode` 固定为 1，正式升级需递增。
4. WebView 内 PWA Service Worker 可能缓存旧资源；覆盖安装后若数据/页面未更新，清除应用数据或重装。
