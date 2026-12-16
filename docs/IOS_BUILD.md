# iOS 构建与上架操作说明（国区 App Store）

> 现状：仓库已生成 Capacitor iOS 工程（`ios/`），已替换自有天蓝色 App 图标与启动图，版本 0.2.0（Build 2）、Bundle ID `com.huiyuan.radar`、仅 iPhone、仅竖屏、最低 iOS 16.0；**已同步 App Store 安全包**（无第三方图标、无外链、无 Service Worker）。
> **Windows 无法编译/上传 iOS 应用**；以下步骤需在 macOS + Xcode，或使用 Xcode Cloud / Codemagic / GitHub Actions macOS Runner 完成。
> 本文只讲工程构建与上传；资质、APP 备案、待办与竞品见 [APP_STORE_CN_ACTION_PLAN.md](./APP_STORE_CN_ACTION_PLAN.md)、[appstore-cn-research.md](./appstore-cn-research.md) 与 [APP_STORE_LISTING_DRAFT.md](./APP_STORE_LISTING_DRAFT.md)。

## 0. 为什么要 Mac / CI

- iOS 应用只能由 Xcode 工具链编译并签名（`.ipa`），再通过 Xcode Organizer 或 App Store Connect 上传。
- Windows 上可完成 Web 代码、Capacitor 工程、图标与截图、App Store 元数据；但 `xcodebuild` / 签名 / 上传不可用。
- 可选路径：
  1. **有 Mac**：最直接，本地 Xcode Archive（推荐）。
  2. **Xcode Cloud**：Apple 官方 CI，需把代码放到 GitHub/GitLab/Bitbucket，绑定 App Store Connect；无需自购 Mac。
  3. **Codemagic / GitHub Actions macOS runner**：配合 fastlane/`xcodebuild` 自动打包上传；需配置签名证书与 App Store Connect API Key。

## 1. 当前工程状态

| 项 | 值 |
|---|---|
| 工程目录 | `ios/App/App.xcodeproj`（Swift Package Manager 管理 Capacitor） |
| Bundle ID | `com.huiyuan.radar` |
| 显示名称 | 会员雷达 |
| 版本 | 0.2.0（Build 2） |
| 最低系统 | iOS 16.0 |
| 设备 | iPhone（`TARGETED_DEVICE_FAMILY = 1`） |
| 方向 | 仅竖屏 |
| 图标 | `ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png`（1024×1024，来自同一套视觉） |
| 启动图 | `ios/App/App/Assets.xcassets/Splash.imageset/splash-2732x2732*.png`（深绿雷达与图标） |
| 出口合规 | `Info.plist` 已设置 `ITSAppUsesNonExemptEncryption = false`（仅系统标准 HTTPS） |
| Web 资源 | `ios/App/App/public/`（当前 = 安全包 `dist-appstore`；由 `pnpm ios:appstore` 同步） |

> **重要**：不要直接在 Mac 上运行 `npx cap sync ios`，它默认会把普通 `dist`（含官方图标/外链）覆盖进 iOS 工程。提交安全版请用 `pnpm ios:appstore:sync`（或 `CAP_WEB_DIR=dist-appstore npx cap sync ios`）。
>
> 注：在 Windows 上执行 `npx cap add ios` 时，Capacitor 的 SPM 符号链接步骤因权限失败（`EPERM ... symlinks`）；iOS 工程与 public 资源已生成，Windows 上 `pnpm ios:appstore`（cap copy）可用；`CapApp-SPM` 的依赖符号链接需在 macOS 上运行 `pnpm ios:appstore:sync` 补齐。若在 Mac 上首次同步报错，先删除 `ios/App/CapApp-SPM/symlinks` 后重试。

## 2. 在 Mac 上构建（推荐路径）

前置：macOS（建议最新正式版）、Xcode（最新正式版）、Node.js 20+、pnpm；已加入 Apple Developer Program；App Store Connect 已创建 App 记录（Bundle ID `com.huiyuan.radar`）。

```bash
# 0) 先填写 legal.config.json（运营主体/邮箱/ICP/隐私与支持 URL），再生成正式法务页
#    （未填写时 App 页脚不显示备案号/政策链接，法务页会带“待填写”警告）
pnpm install
pnpm legal:build

# 1) 构建 App Store 安全包（无第三方图标/外链，注入备案号与政策链接）
#    若手机端需要自动最新价格：先 $env:VITE_CATALOG_URL='https://你的域名/data/catalog.json'
#    服务端部署见 docs/LIVE_UPDATE.md；未设置时使用包内基线（仍可离线/手动刷新）
pnpm build:appstore

# 2) 同步安全包到 iOS 并解析 Capacitor SPM 依赖
pnpm ios:appstore:sync

# 3) 打开 Xcode
npx cap open ios
```

> 如仅更新了 Web 内容，可重复 `pnpm build:appstore` → `pnpm ios:appstore:sync`；不要用普通 `pnpm build` 覆盖 iOS 资源。
> 如你决定保留官方图标与外链（不推荐），则改用 `pnpm build` → `npx cap sync ios`，并把商店截图换成普通版；需自评 5.2.1/3.1.1 风险。

在 Xcode 中：

1. 选择 `App` target → **Signing & Capabilities**：选择 Team（你的开发者账号），确认 Bundle Identifier 为 `com.huiyuan.radar`；如提示修改，保持与 App Store Connect 一致。
2. **General**：确认 Version `0.2.0`、Build `2`、Display Name「会员雷达」、Deployment Target `16.0`、Devices 仅 iPhone。
3. 选择模拟器或真机 Run 一次，检查：
   - 启动图/图标为会员雷达；
   - 首页、详情、关注、比价、组合、我的、数据说明与安装引导正常；
   - 本地数据在重启后保留；
   - 到价提醒在应用内生效（当前无系统推送）。
4. 若需要真机调试，连接 iPhone 并在设备上信任开发者证书。

## 3. 归档与上传

1. Xcode 顶部设备选择 **Any iOS Device (arm64)**。
2. 菜单 **Product → Archive**；等待归档完成。
3. Organizer 中选择归档 → **Distribute App → App Store Connect → Upload**；按向导签名并上传（自动管理签名最省事）。
4. 登录 [App Store Connect](https://appstoreconnect.apple.com/) → 你的 App → **TestFlight**：等待构建处理完成（通常 5–30 分钟，Apple 会做自动检查）。
5. 先通过 **Internal Testing** 自测；再添加 External Testers（首次外部测试需要 Beta App Review，通常 1–2 天）。
6. 在 **App Store** 标签填写元数据、截图（提交推荐 `app-store-assets/screenshots-captioned/` 的 6 张 6.9" 带标题安全版；需要 6.7"/6.5" 时用 `screenshots-safe/iphone-6.7|6.5/`）、隐私标签、年龄分级、价格、出口合规、审核备注；选择构建版本；提交审核。文案直接复制 [APP_STORE_LISTING_DRAFT.md](./APP_STORE_LISTING_DRAFT.md)。
7. 审核通过后选择手动发布或自动发布；建议先设置分阶段发布（Phased Release）。

## 4. 使用 Xcode Cloud（无 Mac 可选）

1. 将仓库推到 GitHub / GitLab / Bitbucket（私有仓库需授权 Xcode Cloud）。
2. App Store Connect → Xcode Cloud → 创建 Workflow；选择 App、分支、Scheme `App`。
3. 添加 **Archive** 后置动作，分发到 App Store Connect / TestFlight。
4. 在 Workflow 中配置环境变量（如需远程价格库）与签名（Xcode Cloud 可自动管理签名）。
5. 构建完成后在 TestFlight 安装测试，再提交 App Store 审核。

> Xcode Cloud 需要 Apple Developer Program 账户，并可能产生额外计算时长费用；具体额度与价格以 Apple 当前方案为准。

## 5. Codemagic / GitHub Actions（备选）

- 使用 macOS Runner + `xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release archive`（或 `xcodebuild -project ios/App/App.xcodeproj -scheme App`，以同步后 Xcode 工程为准）。
- 使用 App Store Connect API Key 上传（`xcrun altool` / Transporter / fastlane pilot）。
- 签名：导出发布证书 `.p12` 与 Provisioning Profile，或使用自动签名 + App Store Connect API Key（`-allowProvisioningUpdates`）。
- 安全提示：证书、API Key 必须放在 CI Secrets，不要提交到仓库；`.gitignore` 已忽略构建产物与本地环境文件。

## 6. 上架前合规检查（与 iOS 构建并行）

- [ ] APP 备案完成，取得备案号：填入 `legal.config.json` → `pnpm legal:build` → `pnpm build:appstore` → `pnpm ios:appstore:sync`；App Store Connect 填同一号码；App 内页脚可见并链接 beian.miit.gov.cn。
- [ ] 隐私政策、支持页、用户协议：填好 `legal.config.json` 的 `operator`/`email`/`privacyUrl`/`supportUrl` 并部署 `public/legal/` 到公网 HTTPS；确认无「待填写」警告。
- [ ] 提交版采用安全包（无第三方图标、无外链、无购买 CTA）；截图用 `screenshots-captioned/` 与 `screenshots-safe/`；确认 `ios/App/App/public` 无 `icons/apps` 与 `.webp`。
- [ ] 确认 App 名称、商标与素材无侵权风险。
- [ ] 价格库更新机制与「非实时」表述一致；审核备注写清数据来源与更新方式。
- [ ] 如有 Pro 订阅/推送等新功能，先完成 IAP 配置、隐私标签更新与审核说明。
- [ ] 检查 Xcode 归档中的隐私清单（Capacitor 依赖已带 `PrivacyInfo.xcprivacy`；如新增第三方 SDK，逐一核对）。
- [ ] 准备 App Review 联系人、演示说明；无账号/无内购时在备注中明确说明，减少审核往返。
- [ ] 提交前跑 `pnpm qa` 与 `pnpm qa:appstore`，确认技术检查全过、人工 TODO 清零。

## 7. 更新 Web 内容后重新打包

```bash
pnpm legal:build          # 法务配置有更新时
pnpm build:appstore       # 安全包
pnpm ios:appstore:sync    # macOS：cap sync ios，并保持 CAP_WEB_DIR=dist-appstore
# 仅更新 Web、不更新原生依赖时也可用：pnpm ios:appstore（即 cap copy ios）
```

Android 侧同理：更新普通构建后 `node scripts/android-build.mjs --skip-web` 重打；注意 Android 发布版需要用你自己的发布 keystore 签名，不要使用 debug 签名上架。当前 Android 测试 APK 使用**普通构建**（官方图标/外链）；如 Android 商店也需要合规安全版，请告知。
