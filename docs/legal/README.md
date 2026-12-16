# 法务页面维护说明（内部）

这里的三份 Markdown 是公开法务页面的内容源；由 `scripts/build-legal.mjs` 渲染为 `public/legal/*.html`，供 App 内链接、部署支持页与 App Store Connect 填写 URL。

> 以下为内部操作说明，**不会出现在公开页面上**。正式发布前请让法务/合规人员确认；本文档不构成法律意见。

## 文件

| 源文件 | 生成页面 | 用途 |
|---|---|---|
| `privacy-policy.md` | `public/legal/privacy.html` | App Store 隐私政策 URL |
| `user-agreement.md` | `public/legal/terms.html` | 用户协议/EULA（也可用 Apple 标准 EULA） |
| `support.md` | `public/legal/support.html` | App Store 支持 URL |
| `../../legal.config.json` | 用于替换运营者、邮箱、备案号、日期 | 统一配置，不重复改三份 Markdown |

## 填写与生成

1. 编辑项目根目录 `legal.config.json`：

```json
{
  "operator": "你的公司/个人主体全称",
  "email": "support@your-domain.com",
  "icp": "京ICP备XXXXXXXX号-2A",
  "address": "（可选）联系地址",
  "jurisdiction": "运营者所在地（如 北京市）",
  "privacyUrl": "https://your-domain.com/legal/privacy.html",
  "supportUrl": "https://your-domain.com/legal/support.html",
  "effectiveDate": "2026-12-16",
  "retentionDays": 30,
  "responseDays": 15
}
```

2. 运行：

```bash
pnpm legal:build
```

3. 确认 `public/legal/*.html` 中不再有「【待填写】」提示，也没有顶部黄色警告条。
4. 部署到公网 HTTPS 域名后，把 `privacyUrl` / `supportUrl` 填入 App Store Connect；`icp` 同时会显示在 App 的「我的」页脚（链接到工信部备案系统）。
5. 重新构建普通包 / App Store 安全包 / APK / iOS 资源。

## 注意

- 页面中的生效日期取自 `effectiveDate`；修改政策内容时同步更新。
- 如果使用 `VITE_CATALOG_URL` 远程价格库、接入统计/崩溃 SDK、推送、账号或 Pro 订阅，必须同步更新隐私政策、App Store 隐私标签与 APP 备案信息，不能只改文案。
- APP 备案号、隐私政策 URL、支持 URL 未配置前，App 页脚不会显示对应信息；`legal.config.json` 为空时生成的 HTML 会带「待填写」警告，**不可直接用于提交**。
- 对外发布前请删除/确认支持邮箱可用，并确保 `privacyUrl`、`supportUrl` 公网可访问（不带登录、无 404、HTTPS）。
