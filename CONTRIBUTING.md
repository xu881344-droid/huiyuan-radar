# 参与贡献 / Contributing

感谢你愿意帮会员雷达变得更好！这是一个**本地优先、无追踪、开源**的会员价格工具，欢迎以下类型的贡献：

- **价格纠错**：官方价格变化、方案下架/新增、权益描述有误；
- **新增应用/方案**：有公开、周期性付费会员/订阅且尚未收录的应用；
- **Bug 修复 / 界面与交互改进**；
- **文档、构建、CI、部署、测试**；
- **英文/其他语言翻译**。

## 先读这些

- [README.md](README.md)（项目介绍、运行方式、口径）
- [docs/COVERAGE_AND_GAPS.md](docs/COVERAGE_AND_GAPS.md)（覆盖范围、未纳入清单、边界项）
- [research/SCHEMA.md](research/SCHEMA.md) 与 [research/extra3-BRIEF.md](research/extra3-BRIEF.md)（数据规范）
- [docs/LIVE_UPDATE.md](docs/LIVE_UPDATE.md)（实时核验机制、部署与已知限制）

## 数据规则（重要）

1. **来源可核验**：价格必须来自官方公开页面或中国区 App Store 内购/订阅接口；附 `sourceUrl`、`lastChecked` 与置信度。
2. **不编造**：不编造原价、划线价、首月价、历史价；活动价/首月价/渠道价写入 `note`/`priceNote`，不要当成常规价。
3. **收录口径**：只收公开、周期性的付费会员/订阅（连续包月/季/年、月/季/年卡、学生/家庭/TV/联合等）。不收录一次性购买、课程包、积分/代币、游戏内购/战令、企业版、银行积分、纯免费等级。
4. **不重复**：先检查 `src/data/catalog.json` 与 `research/*.json`；App Store ID、应用 ID、方案 ID 全部唯一。
5. **宁缺毋滥**：拿不到公开价就标记为低置信或跳过，不要为了凑数硬写。
6. **边界项与低置信项**：保留时需在 note/notes 说明理由；欢迎补充更好的官方证据。

## 本地开发

```bash
pnpm install
pnpm dev          # 5173
pnpm build        # dist/
pnpm qa           # 78 项产品验收（需启动 4173 静态/实时服务）
pnpm qa:live      # 85 项实时链路验收（自带 mock/测试端口）
pnpm qa:appstore  # 46 项 App Store 安全包自检（需 4180 安全包服务）
```

- 数据流水线：`research/*.json` → `pnpm merge:data` → `scripts/sync-data.mjs` → `public/data/catalog.json`；新增应用后运行 `node scripts/fetch-app-icons.mjs`。
- 提交前至少运行 `pnpm exec tsc --noEmit` 与 `pnpm build`；涉及数据时再运行 `pnpm qa`。
- 更完整的实时链路测试与截图脚本见 `scripts/` 与 `docs/LIVE_UPDATE.md`。

## 提交 Issue / PR

- **价格纠错 / 新增应用**：建议使用仓库的 Issue 表单，附来源 URL、价格、周期、核验日期与截图（如可）。
- **PR**：请保持改动聚焦；说明改了什么、如何验证；涉及数据时逐项核对 PR 模板里的检查项。
- **不要提交**：`live-data/`、`dist/`、`dist-appstore/`、APK/zip、`node_modules/`、`.toolchains/`、本地缓存、密钥/token、个人隐私信息。
- **不要贴敏感信息**：token、密码、服务器 IP、个人邮箱/手机号、未公开的账号信息。

## 第三方素材

- 应用名称、图标、商标、截图与价格信息归各自权利人所有；提交时仅用于识别、比价与信息展示。
- `app-store-assets/screenshots*/` 中的安全版截图使用单字图标；请勿把第三方 Logo 素材用于暗示合作/授权。
- 如果权利人认为使用不当，请通过 Issue 联系，我们会调整或移除。

## 许可

提交 PR 即表示你同意以 [MIT License](LICENSE) 授权你的代码/文档贡献；第三方应用名称、图标、商标、截图与价格数据不在 MIT 授权范围内，权利归各自所有者。

## 沟通

- 使用 GitHub Issues / PR 评论；请保持友善、就事论事。
- 安全问题请按 [SECURITY.md](SECURITY.md) 私下报告，不要公开贴可用细节。
