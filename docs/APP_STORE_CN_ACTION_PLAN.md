# 国区 App Store 上架行动清单（2026-12-18 · V0.3 更新）

> 目标：把「会员雷达」以**免费价格信息工具**上架中国区 App Store。  
> 依据：[上架与竞品调研](./appstore-cn-research.md)、[竞品扫描](./COMPETITOR_SCAN.md)、[上架资料草稿](./APP_STORE_LISTING_DRAFT.md)、[iOS 构建说明](./IOS_BUILD.md)。  
> 这份清单只列“现在该做什么、谁来做、做到什么程度”。

---

## 0. 先说结论

**推荐默认路径**（如果 3–6 个月内不确定做 Pro/推送）：  
**个人开发者账号 + 免费无内购 + 安全品牌模式 + APP 备案**，先把原生 App 占位、验证留存；后续需要 Pro/推送时再迁移到公司主体。

**如果 6–12 个月内确定做 Pro 订阅/推送/广告**：  
**直接有限公司 + 组织开发者账号 + 公司 APP 备案**，避免后续 App 转让、ICP 主体变更、个人备案商业化受限；成本多几千元、周期多 1–3 周，但省掉迁移。

**当前代码侧已为两条路径都留好空间**；真正卡住进度的是主体、账号、域名/备案和 Mac 构建环境。

---

## 1. 已完成（2026-12-18 · V0.3 更新）

- [x] 价格库：**266 个国产应用 / 1,286 个方案 / 16 个品类 / 7 类订阅**（V0.3 在 109 基础上新增 157 个应用、702 个方案）；详情页官方来源与核验日期。
- [x] **天蓝色视觉改版**：全站设计令牌、Hero/关注/比价/我的深色卡片、桌面侧栏、法律页面、App 图标、Splash、Android/iOS 图标、App Store 三套截图（普通/安全/带标题）。
- [x] **实时更新链路（本地版）**：`scripts/live-server.mjs` + `scripts/refresh-prices.mjs`；App Store 渠道价格定时自动核验（默认 30 分钟）、SSE/ETag/304、客户端 90 秒轮询+SSE、覆盖率与变更记录；官网活动价保持人工复核。V0.3 全量实测（2026-12-18）：**216 个 App Store 应用全部成功、0 失败；897/988 个可核验方案命中（90.8%）、91 未匹配、0 失败；首轮发现 27 个变化，3 个错配拒绝/人工保留，24 个调价采纳；全库自动覆盖 69.8%（897/1,286）；295 个官网/活动价方案人工复核；全量耗时约 23.6 分钟**。
- [x] 普通构建：PWA + Android APK（0.3.0，versionCode 3，debug/release 测试包，debug 签名）+ 桌面快捷方式（启动实时服务）。
- [x] **安全品牌模式**：`pnpm build:appstore` → `dist-appstore`；无第三方 App 图标、无 WebP、无外链按钮、无 Service Worker、无购买/开通文案。
- [x] **iOS 工程**：`ios/`（Bundle ID `com.huiyuan.radar`、仅 iPhone、iOS 16+、版本 0.3.0 Build 3、自有天蓝色 AppIcon 与 Splash）；已同步安全包 Web 资源（`pnpm ios:appstore`）。
- [x] **App Store 素材（天蓝版，基于 266/1,286 与实时服务连接状态）**：`app-store-assets/AppIcon-1024.png`；6 张 6.9" 带营销标题截图（`screenshots-captioned/`，首页显示“自动更新中（SSE）”、数据页显示实时服务/覆盖率/下次检查）；6.9"/6.7"/6.5" 安全版原始截图（`screenshots-safe/`，各 6 张）；普通预览版截图（`screenshots/`）。
- [x] **法务页面**：`docs/legal/*.md` → `pnpm legal:build` → `public/legal/privacy.html`、`terms.html`、`support.html`、`index.html`，带统一模板与“待填写”警告。
- [x] **备案/隐私占位**：`legal.config.json` 统一配置；填写后自动注入「我的」页脚（备案号链接工信部备案系统、隐私政策、支持页）。
- [x] 自动化自检：`pnpm qa`（**78/78**，新增 16 品类/新应用搜索/体育比价断言）+ `pnpm qa:live`（**85/85**：mock/ETag/SSE/浏览器自动更新/轮询回退/token/定时刷新/真实抓取）+ `pnpm qa:appstore`（**46/46**，11 项人工待办）。
- [x] 上架调研、竞品扫描、商店文案、审核备注、iOS 构建说明。

## 2. 还缺什么（按阻塞程度排序）

| 优先级 | 事项 | 谁 | 说明 |
|---|---|---|---|
| P0 | 确定主体：个人 vs 公司 | 你 | 决定 Seller 名称、APP 备案主体、Apple 账号类型、后续商业化空间 |
| P0 | 域名 + 境内服务器/云账号 | 你 | APP 备案通常需要；用于价格库/法务页；低配云服务器/轻量应用即可 |
| P0 | APP 备案（工信部） | 你（可代办） | 周期最长（官方 20 个工作日；按 4–8 周整体预留）；取得备案号后回填 |
| P0 | Apple Developer Program | 你 | US$99/年（中国区常见 ¥688/年，以结算页为准）；组织需 D-U-N-S |
| P0 | iOS 构建/上传 | 你/我协助 | 需 Mac + Xcode 或 Xcode Cloud/Codemagic；Windows 无法产出 IPA |
| P1 | 法务信息：运营主体、邮箱、ICP、隐私/支持 URL | 你提供 → 我生成 | 填 `legal.config.json` → `pnpm legal:build`；页面上线后回填 URL |
| P1 | 名称/商标：会员雷达 | 你决策/检索 | App Store 未见同名；CNIPA 检索 + App Store Connect 占名；建议第 9/35/42 类 |
| P1 | 提交版策略确认 | 你确认 | 默认推荐安全模式；如坚持官方图标/外链需改回普通包并重做截图 |
| P1 | 价格更新服务部署 | 用户/我们 | 本地实时服务已完成；上线需部署到公网 HTTPS（域名 + 境内服务器）并让 App 使用远程价格库；系统推送后续接入 |
| P2 | 定价/商业化 | 你 | 建议 V1 免费无内购；Pro 走 IAP（中国区标准佣金 25%；SBP/首年后续订 12%） |
| P2 | 真机测试 | 你/我 | Android 测试包尚未真机验证；iOS 需在 Mac/真机验证 |

## 3. 推荐执行时间线（含备案）

| 周 | 事项 | 产出 |
|---|---|---|
| W1 | 定主体/名称；注册 Apple Developer；买域名+境内云；提交网站 ICP 与 APP 备案；填 `legal.config.json`；部署法务页 | 备案受理号；开发者账号；可访问的隐私/支持 URL |
| W1–W2 | 我在收到主体/邮箱/ICP 后：生成正式法务页 → 重新构建安全包 → 同步 iOS；补商标检索/备选名 | 可提交的安全包 iOS 工程 + 完整法务页 + 截图 |
| W2–W3 | Mac/Xcode 或 Xcode Cloud：Archive、TestFlight 内测；按《上架资料草稿》填 App Store Connect；修 TestFlight 问题 | TestFlight 可安装构建 |
| W3–W4 | 提交审核（首次外部测试/正式审核可能 1–2 周）；同步准备隐私标签、年龄分级、出口合规、审核备注 | 审核提交 |
| W5–W8 | 审核通过 → 发布（建议分阶段发布）；开始数据日更与 ASO 迭代 | 国区上架 |

> 纯离线（严格单机、无任何联网/外链）路径理论上可能免 APP 备案，2026-07 有开发者申诉后当天恢复国区的个案；但本产品有外链与未来推送，**不建议把“纯离线申诉”作为主方案**。详见调研文档 A3。

## 4. 需要你提供的 7 个信息（给我即可继续）

1. 主体：个人（姓名/所在省市）还是公司（公司全称/统一社会信用代码/省市）？
2. 支持邮箱（用于隐私政策/支持页/App Store）？
3. 是否已有域名？域名是什么？是否已有境内云服务器/接入商？
4. APP 备案：是否已启动/已取得备案号？
5. Apple Developer：是否已注册？个人还是组织？是否已有 Mac/愿意用 Xcode Cloud/CI？
6. 名称：确认用「会员雷达」还是换备选名？（可先做商标近似检索）
7. 提交版：确认用**安全模式**（自有单字图标、无外链）？首版**免费无内购**？

## 5. 拿到信息后的操作（我执行）

```bash
# 1) 填写项目根目录 legal.config.json（主体/邮箱/ICP/URL/日期/期限）
# 2) 生成正式法务页并检查无【待填写】
pnpm legal:build
# 3) 构建安全包（无第三方图标/外链；注入备案号与政策链接）
pnpm build:appstore
# 4) 同步到 iOS（Windows 可执行 cap copy；Mac 上再 cap sync 解析 SPM）
pnpm ios:appstore
# 5) 重新生成安全版/带标题截图（需先启动 4180 服务）
pnpm serve:appstore
pnpm store:assets:safe
pnpm store:captioned
# 6) 自检
pnpm qa:appstore
```

Mac 上（或 CI）：

```bash
pnpm install
pnpm build:appstore
pnpm ios:appstore:sync   # 等价于 CAP_WEB_DIR=dist-appstore npx cap sync ios，避免被普通 dist 覆盖
npx cap open ios
# Xcode: Signing Team / Bundle ID 校验 → Product > Archive → Distribute App → App Store Connect
```

App Store Connect 填写与审核备注：直接复制 [APP_STORE_LISTING_DRAFT.md](./APP_STORE_LISTING_DRAFT.md) 的第 2–8 节；隐私标签建议 `Data Not Collected`，年龄分级 4+，出口合规按标准 HTTPS 豁免申报。

## 6. 提交前最后 10 项检查

- [ ] `legal.config.json` 已填且 `pnpm legal:build` 后无警告/占位符
- [ ] `privacyUrl` / `supportUrl` 为公网 HTTPS，可打开、无登录、无 404
- [ ] APP 备案号与 App Store Connect 填写完全一致；App 内页脚可见且链接到 beian.miit.gov.cn
- [ ] 提交包为安全模式（无第三方图标、无外链、无购买 CTA）；截图使用安全版/带标题安全版
- [ ] 商店文案、截图、审核备注不含“秒级实时/最低价/全网最低/系统推送”等绝对化或不实表述；自动核验需标明仅覆盖 App Store 渠道、官网活动价人工复核
- [ ] 无账号/无内购/无广告/不提供代充，审核备注已说明；数据本地存储；无数据收集
- [ ] 商标/名称已检索或已占名；图标/截图无第三方 IP
- [ ] 隐私政策与服务器日志、法务配置一致；App 备案主体与 Apple 账号主体一致
- [ ] 实时服务已部署公网 HTTPS（如需手机端自动更新）：`scripts/live-server.mjs` 常驻 + 定时刷新；App 构建设置 `VITE_CATALOG_URL`；隐私政策已披露访问日志
- [ ] TestFlight 已验证：启动图、图标、首页、详情、关注/提醒、比价、组合、离线/无网表现
- [ ] 价格数据快照日期与商店文案一致；上架前完成一次人工复核

## 7. 关键来源

- Apple 开发者注册/费用/D-U-N-S：<https://developer.apple.com/cn/support/enrollment/>
- App Store Connect「App 信息与合规信息」（ICP 备案号要求）：<https://developer.apple.com/cn/help/app-store-connect/reference/app-information/app-and-compliance-information>
- App Review Guidelines：<https://developer.apple.com/app-store/review/guidelines/>
- 工信部 APP 备案通知（工信部信管〔2023〕105 号）：<https://www.miit.gov.cn/zwgk/zcwj/wjfb/tz/art/2023/art_920db564162e4312916a01bed6540ad8.html>
- 工信部备案系统：<https://beian.miit.gov.cn/>
- Xcode Cloud：<https://developer.apple.com/xcode-cloud/>
