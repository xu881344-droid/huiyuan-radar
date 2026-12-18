# 安全策略 / Security Policy

## 报告安全问题

如果你发现安全问题（例如实时服务鉴权绕过、SSE/刷新接口被公网滥用、依赖漏洞、构建脚本风险），请**不要**直接在公开 Issue 里贴利用细节或敏感信息。

请通过以下方式私下联系：

- GitHub 仓库的 **Security → Report a vulnerability**（Private vulnerability reporting / Security Advisory）；或
- 如果仓库未开启私密报告，请开一个**不含利用细节**的 Issue，说明“有安全问题，需要私下沟通渠道”。

我们会尽快确认并回复。

## 范围

本项目是一个本地优先的开源工具，**不运营官方后端**；以下内容在范围内：

- `scripts/live-server.mjs`（`/api/refresh` 鉴权、SSE、静态文件服务、APK 下载）
- `scripts/refresh-prices.mjs`（匹配/覆盖逻辑、文件读写）
- 前端（XSS、存储/导入导出、PWA/Service Worker 缓存）
- 构建与发布脚本、GitHub Actions 工作流
- 依赖供应链与仓库中误提交的密钥

以下不在范围内（或属于已知限制）：

- 自托管者自身的服务器配置、Nginx/TLS、防火墙与弱口令；
- 价格数据本身的准确性/时效性（请走「价格纠错」Issue）；
- 由第三方 App Store 接口、云厂商或 GitHub 侧导致的问题；
- 社会工程、物理访问或用户自己泄露的 token。

## 已知设计

- 实时服务的 `POST /api/refresh` 默认仅允许本机回环地址调用；经反向代理/隧道（含 Cloudflare 等代理头）进入的请求不会被当作本机，未配置 token 时不会放行。
- 配置 `--token`/`REFRESH_TOKEN` 后，`/api/refresh` 始终要求有效 token。
- 本仓库不包含真实密钥、token、生产服务器地址或个人敏感信息；`live-data/`、APK、`dist/` 等生成物不入库。
- 如使用公共隧道暴露本机服务，请自行评估风险并设置 token；不要把个人电脑上的其他服务一并暴露。

感谢负责任的安全披露。
