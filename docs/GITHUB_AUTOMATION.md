# GitHub 自动化：CI、Pages 与定时价格刷新

本项目把“零服务器”方案做进了 GitHub：

| 工作流 | 文件 | 触发 | 作用 |
|---|---|---|---|
| **CI** | `.github/workflows/ci.yml` | push / PR / 手动 | `pnpm install --frozen-lockfile` → `tsc --noEmit` → `pnpm build` |
| **Deploy GitHub Pages** | `.github/workflows/deploy-pages.yml` | push `master` / 手动 | 构建 `dist/` 并部署到 GitHub Pages（静态演示） |
| **Refresh prices & deploy Pages** | `.github/workflows/refresh-prices.yml` | 每天 UTC 19:17（北京时间 03:17）/ 手动 | 全量核验 App Store 价格 → 更新并提交 `catalog.json` → 构建并部署 Pages |

## 定时刷新怎么工作

`Refresh prices & deploy Pages` 的步骤：

1. `node scripts/refresh-prices.mjs --max-pages=16 --delay=500 --app-delay=100 --interval=1440 --strict`
   - 只更新 App Store 渠道方案；官网/活动价保持人工复核；
   - `--max-pages=16` 用于覆盖深页 SKU（如 Keep、剪映、PP视频 的联合/年卡）；
   - `--strict`：只要有任何 App 抓取失败就以退出码 3 结束，**不提交、不部署**，保留上一版 Pages；避免部分失败的数据被发布。
2. `cp live-data/catalog.json src/data/catalog.json`，`pnpm build`；
3. 有变化时以 `github-actions[bot]` 提交 `src/data/catalog.json` 与 `public/data/catalog.json` 到 `master`；
4. 上传 `dist/` 并部署到 GitHub Pages（同一工作流内完成；因为 `GITHUB_TOKEN` 的 push 不会再次触发其他工作流）。

> 全量核验 216 个 App Store 应用通常需要 **25–40 分钟**（受 App Store 429 退避与共享 IP 影响）；工作流超时设为 90 分钟。

## 手动触发

```bash
gh workflow run refresh-prices.yml -f max_pages=16
gh run list --workflow=refresh-prices.yml --limit 5
gh run watch <run-id> --exit-status
```

或在 GitHub 网页：**Actions → Refresh prices & deploy Pages → Run workflow**。

## 修改时间 / 频率

编辑 `.github/workflows/refresh-prices.yml` 的 `schedule.cron`（UTC）：

```yaml
schedule:
  # 每天 UTC 19:17 = 北京时间 03:17
  - cron: "17 19 * * *"
```

- 每 12 小时：`17 3,15 * * *`（北京时间 11:17 / 23:17）
- 每 6 小时：`17 1,7,13,19 * * *`（北京时间 09:17 / 15:17 / 21:17 / 03:17）
- 工作日：`17 19 * * 1-5`

注意：全量刷新约 25–40 分钟；频率过高会加重 App Store 限流风险，也会产生大量自动提交。

## 风险与边界

- **共享 IP 限流**：GitHub Actions runner 的出口 IP 与大量项目共享，App Store API 可能 429；失败时工作流停止、保留旧数据；可在后续改用自托管 runner / 代理 / 增加重试；本仓库不保证每次成功。
- **自动提交**：每次成功运行可能产生一个数据提交（即使只有 `lastChecked`/`liveCoverage`/`price-history` 变化）；这是“零服务器自动更新”的代价。若希望人工审核，可改为只上传 artifact 或开 PR。
- **不覆盖人工价**：官网活动价、未匹配的 91 个方案不会自动改写；`--strict` + 时长/周期守卫 + override 机制仍在。
- **只更新 App Store 渠道**：与本地 `live-data` 实时服务同一套匹配逻辑；自动价仍可能对应活动 SKU，`note` 会提示。
- **Pages 静态**：Pages 没有 `/api/health`、SSE 或手动刷新接口；它只是每次自动部署后的新静态快照。需要 SSE/手动刷新时，自托管 `pnpm live`。
- **APK**：当前 Release APK 使用构建时快照；若要让手机跟随 Pages 自动更新，需用 `VITE_CATALOG_URL=https://<你的 Pages 地址>/data/catalog.json` 重新构建 APK（客户端会轮询该静态文件；无 SSE）。这是后续可选步骤。

## 权限与安全

- 工作流使用最小权限：CI `contents: read`；部署 `contents: read` + `pages: write` + `id-token: write`；刷新 `contents: write` + `pages: write` + `id-token: write`。
- 不需要任何自建密钥/服务器；所有提交由 `GITHUB_TOKEN` 完成，不会触发其他工作流。
- 仓库中不保存价格服务 token、服务器地址或用户数据。
- 本地实时服务的 `/api/refresh` 鉴权与公网代理防护见 [LIVE_UPDATE.md](./LIVE_UPDATE.md) 与 [SECURITY.md](../SECURITY.md)。

## 排查

- Actions 页面查看失败步骤日志；`Refresh App Store prices` 失败常见原因是 429/网络超时，重跑即可。
- 想先验证链路但不想提交：临时把工作流中的 `Commit updated catalog` 与部署步骤禁用，或在本地运行 `pnpm refresh:prices` + `pnpm build` 查看结果。
- Pages 没有更新：检查 `Deploy to GitHub Pages` 步骤输出 URL、仓库 Settings → Pages 是否为 **GitHub Actions** 构建类型。
- 工作流推送后 CI/Deploy 未触发属于预期（`GITHUB_TOKEN` 不递归触发）；刷新工作流自己完成了部署。
