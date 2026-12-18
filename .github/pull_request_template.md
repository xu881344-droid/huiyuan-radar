## 这个 PR 做了什么

<!-- 简要说明改动内容与原因 -->

## 类型

- [ ] 价格/方案数据纠正
- [ ] 新增应用/方案
- [ ] Bug 修复
- [ ] 界面/功能改进
- [ ] 文档/构建/CI
- [ ] 其他

## 数据改动检查（涉及 research/ 或 catalog.json 时填写）

- [ ] 价格来自官方公开页面或中国区 App Store 内购 API，并附来源 URL 与 `lastChecked`
- [ ] 没有编造原价、首月价、历史价；活动价已在 note/priceNote 标注
- [ ] 没有与现有 266 个应用重复；App ID / 方案 ID 唯一
- [ ] 方案为公开、周期性的付费会员/订阅（非一次性购买、课程包、游戏内购、企业版）
- [ ] 已运行 `pnpm merge:data`（如涉及研究 JSON），并确认 `pnpm build` 通过
- [ ] 已运行相关 QA（`pnpm qa` / `pnpm qa:live` / `pnpm qa:appstore`，如适用）

## 验证

<!-- 写明本地运行的命令、结果或截图 -->

## 备注

<!-- 影响范围、已知限制、是否更新 README/CHANGELOG 等 -->
