# 会员雷达 · 实时价格更新链路（LIVE_UPDATE）

> 把「人工快照 + 手动刷新」升级为可运行的实时更新链路：
> **App Store 渠道（中国区）价格自动核验 → live-data → live-server（动态价格库 / ETag / SSE / 定时刷新）→ 前端自动拉取**。
>
> 边界（务必如实理解）：**只有 App Store 渠道方案会自动核验；官网活动价、媒体价与联合会员等非 App Store 方案仍为人工复核，不会被自动覆盖。** 这不是“全库全自动实时”，而是「App Store 渠道自动核验 + 官网活动价人工复核」。

---

## 1. 范围与价格口径

| 项目 | 规则 |
| --- | --- |
| 自动核验对象 | `plan.sourceUrl` 或 `plan.history[].sourceUrl` 指向 `apps.apple.com/cn/app/id…` 的方案 |
| 不自动改写 | 官网 / 媒体 / 联合会员等非 App Store 方案（源 URL 非 `apps.apple.com`） |
| 非中国区跳过 | `/tw/`、`/sk/` 等 storefront 的方案不自动改写，记入 `live-state.skippedPlans` |
| 促销方案保守处理 | `kind: "promo"` 的方案只有在名称/档位高置信且现价一致时才核验，不做价格改写（避免把“首购/特惠”误当常规价） |
| 取价口径 | App Store 内购项的**常规价** `offers[0].price`；不取首购/首月/活动价 `offers[0].discounts[0]` |
| `listPrice` | 不根据 API 臆造划线价；仅在“现价达到/超过划线价”时清空（划线价失效），或原 `listPrice == price` 时跟随新价 |
| 自动核验标记 | 命中方案写入 `plan.lastChecked`（当天日期）与 `plan.autoCheckedAt`（ISO 时间）；`service.lastChecked` 仍表示人工核验日期，不改写 |
| 历史记录 | 仅当 `plan.price` 变化时向 `plan.history` 追加一条 `App Store 渠道自动核验：¥旧 → ¥新`；不变不追加 |
| `note` 自动更新 | 自动核验价与人工基线价不同时，`note` 改写为「App Store 当前渠道价 ¥X（可能为活动价，以购买页为准；日期 自动核验）。 人工核验备注：<原 note>」，避免旧 note 与新价矛盾；价格回到基线价时恢复基线 note；同一结果重复运行幂等 |
| 官方/人工方案 | 保持基线（`src/data/catalog.json`）原值、原 `lastChecked`、原 `history` |

> 覆盖率在 `live-state.json` 与 `catalog.meta.liveCoverage` 中如实记录：`appStoreEligiblePlans` / `plansMatched` / `plansChanged` / `plansUnmatched` / `plansFailed`，以及 `manualReviewPlans`（人工复核方案数）。

---

## 2. 架构

```text
中国区 App Store 网页 API
  GET https://apps.apple.com/api/apps/v1/catalog/cn/apps/{appStoreId}
      ?platform=web&views=categorizations%2Ctop-in-app-purchasables&l=zh-Hans-CN
  （第 1 页 data[0].views['top-in-app-purchasables']；后续页 { next, data }；分页 + 429/5xx 退避重试）
        │
        ▼
scripts/refresh-prices.mjs
  ├─ 逐 App 抓取内购项（可缓存 / --offline / --max-pages）
  ├─ 高置信匹配：override → 持久化映射 → 名称/档位/订阅族/价格 → 价格唯一 → 泛化名称+订阅族 → 学到的档位-订阅族
  ├─ 合并进价格库：更新 price/listPrice/lastChecked/autoCheckedAt/history；失败 App 保留旧数据
  └─ 输出到 live-data/
        ├─ catalog.json         合并后的价格库（前端实际消费）
        ├─ live-state.json      刷新状态 / 覆盖率 / updatedPlans / changedPlans / unmatchedPlans / failedApps / autoBaseline
        ├─ price-history.json   价格变化事件流水（仅变化时追加，最多保留 5000 条）
        ├─ mapping.json         planId → App Store offerName 的持久化映射（调价后仍可追踪）
        └─ cache/appstore/      原始 API 响应缓存（--offline 与排查用）
        │
        ▼
scripts/live-server.mjs
  ├─ 静态托管 dist/（SPA 回退、gzip、缓存头）与 /download/（release/ 下 APK）
  ├─ GET  /api/catalog、/data/catalog.json（动态返回 live-data 价格库；ETag / Last-Modified / 304；CORS）
  ├─ GET  /api/health（健康检查 + 刷新状态 + 覆盖率摘要 + APK 列表）
  ├─ GET  /api/events（SSE：hello / catalog-updated / refresh-failed / shutdown + 心跳）
  ├─ POST /api/refresh（默认同步等待结果；?async=1 异步；token 或仅本机回环可调用）
  └─ 启动种子 live-data + 后台定时刷新（默认 30 分钟；--no-refresh 可禁用；--refresh-interval 可调）
        │
        ▼
src/state/AppStore.tsx + src/lib/live.ts（客户端自动更新）
  ├─ 轮询 ./data/catalog.json（默认 90 秒；If-None-Match → 304 零解析；no-store）
  ├─ 探测 ./api/health：命中 live-server 才接入 SSE；SSE 失败自动退回轮询，恢复后自动切回
  ├─ 页面回到前台 / 网络恢复时检查
  ├─ 比较 meta.updatedAt + meta.liveVersion（及 ETag）→ 有变化才应用并写缓存
  └─ 关注清单、目标价、本机价格记录（localStorage）保持不变；新增 lastLiveSyncAt / liveMode / liveServer / liveSyncError
```

### 2.1 客户端自动更新细节

- 初始仍走原有 `fetchCatalog()`，即使离线也有本地缓存兜底；`lastLiveSyncAt` 记录最近一次成功同步时间。
- 轮询间隔默认 **90 秒**（60–120 秒区间）；测试可用 `window.__HUIYUAN_LIVE_POLL_MS__` 覆盖。
- 仅当页面可见时轮询；`visibilitychange` 回到前台时优先做一次实时同步（10 秒节流），长期未同步时仍走完整刷新兜底；`online` 事件仍触发完整刷新。
- live-server 下：`/api/health` 探测成功 → `EventSource('./api/events')`；SSE 推送 `catalog-updated` 时，若 ETag / `updatedAt`+`liveVersion` 未变则只刷新 `lastLiveSyncAt`，否则拉取新价格库并合并。
- SSE 断开/被拦截：`EventSource` 自动重连期间 `liveMode` 置为 `poll`，轮询继续工作；连接恢复（`open`）后自动切回 `sse`。
- 对比口径：`meta.updatedAt + meta.liveVersion`（`catalogRevision`），并参考响应 ETag；两者都相同则跳过状态更新。
- 合并逻辑复用原有「关注方案价格变化 / 新达到目标价」计算：只更新 `catalog`、`priceLog`、本地缓存与同步时间，**不修改** `watchlist`（含 `targetPrice`）、`alertTarget` 等状态。
- 验收/调试辅助：`<html data-live-mode="sse|poll" data-live-sync-at="…" data-live-interval="30">`（不涉及页面组件与样式）。
- **界面展示**：`HomePage` 价格库行在连接 live-server 时显示「自动更新中（SSE/轮询）」；`MePage` 显示「实时服务已连接（SSE 即时同步/轮询同步）」「下次自动检查时间」「客户端最近同步时间」与「更新方式与实时性」说明；纯静态数据源时显示「当前为静态数据源；连接实时服务或部署 live-server 后可自动核验」提示。
- **离线守卫**：`navigator.onLine === false` 时跳过探测/SSE/轮询/前台同步，避免离线 QA 产生控制台报错；`online` 恢复后重新探测并连接。

---

## 3. 文件清单

| 文件 | 说明 |
| --- | --- |
| `scripts/refresh-prices.mjs` | 一次性/定时刷新脚本；抓取、匹配、合并、写 live-data；可被 live-server 或 CI 调用 |
| `scripts/live-server.mjs` | 实时服务：静态托管 + 动态价格库 + ETag/304 + SSE + `/api/refresh` + 定时刷新 + `/download/` |
| `scripts/qa-live.mjs` | 实时链路验收（mock API CLI、live-server 4188、SSE、浏览器自动更新、轮询回退、token、定时刷新、可选真实抓取） |
| `src/lib/live.ts` | 客户端实时工具：ETag 轮询、SSE 连接、live-server 探测、远程 `VITE_CATALOG_URL` 支持 |
| `src/state/AppStore.tsx` | 客户端自动同步状态机 + 合并逻辑 + `lastLiveSyncAt` / `liveMode` / `liveServer` / `liveSyncError` |
| `src/lib/types.ts` | 仅新增可选字段：`Plan.autoCheckedAt`、`CatalogMeta.liveVersion/liveUpdatedAt/priceChangedAt/liveCoverage` |
| `src/pages/HomePage.tsx`、`src/pages/MePage.tsx` | 项目负责人补充的实时状态 UI（自动更新中 / 实时服务已连接 / 下次自动检查 / 最近同步 / 更新方式说明）；本链路未改页面结构与样式 |
| `package.json` | 新增 `live` / `refresh:prices` / `qa:live` 脚本；保留 Capacitor 依赖（`@capacitor/core|android|ios` 9.2.0、`@capacitor/cli` 9.2.0） |
| `live-data/` | 运行数据（`catalog.json`、`live-state.json`、`price-history.json`、`mapping.json`、`mapping.overrides.json`、`cache/`、`.gitignore`） |
| `docs/LIVE_UPDATE.md` | 本文档 |

未改动：`scripts/serve.mjs`、主题/图标、`research/`、`src/data/catalog.json`（基线）、`src/styles.css`、README、其他 docs。页面组件仅由项目负责人为 Home/Me 增加实时状态展示，本链路不修改页面结构与样式。

---

## 4. 匹配策略（宁可少更新，绝不用错价）

逐 App 抓取全部（最多 `--max-pages` 页，默认 12）内购项后，对每个 App Store 渠道方案按以下优先级匹配：

1. **人工 override**（`live-data/mapping.overrides.json`）→ 2. **持久化映射**（`mapping.json` 的 `offerName`）。
   - 持久化映射让“首次高置信命中后调价”也能继续追踪（名称完全变化也不怕）；映射商品消失则回退重匹配，仍失败则删除旧映射并记 `unmatched`。
   - 人工 override 优先级最高，格式：`{ "planId": "offerName" }` 或 `{ "planId": { "offerName": "…" } }`。
3. **Stage A（名称/档位/订阅族/价格相似度）**：硬过滤 + 打分：
   - 硬过滤：`autoRenew`（连续包月/季/年 ↔ 带 `recurringSubscriptionPeriod`；一次性卡 ↔ 无周期）、`cycle`（月/季/年）、是否为会员类商品（排除金币/B币/积分/模板等消耗型内购）。
   - 档位修饰词保护：商品带方案未声明的档位词（如方案“会员”遇到“SVIP/全屏/超级”等）直接不匹配；方案多出的档位词（如爱奇艺“黄金 VIP”而商品只叫“连续包月”）只降权，留给价格/订阅族匹配。
   - 命名归一化：全角/空格/渠道括号（`（App Store）`）、周期词、`×` 等；促销/首购/试用词在分组时忽略，在 canonical 选择时降权（例如爱奇艺“新春优选：连续包年”不会抢占正式商品）。
   - 分数 = 名称 + 档位 + 订阅族 + 价格（+30）；阈值 55（promo 为 80），且需领先次优 ≥ 10；有歧义记 `ambiguous`，要求证据分 ≥ 20。
4. **Stage B（价格唯一）**：同一周期/续费类型下，现价只命中**一个商品组**且无其他方案争抢；命中记 `price-unique`。促销方案不参与。
5. **Stage B2（泛化名称 + 订阅族归属）**：针对商品名只有“连续包月/连续包季”的应用（如芒果TV）：要求方案无档位修饰词、同价位候选全为泛化名称、订阅族名含 App/服务名、唯一分组。命中记 `price-generic-family`。
6. **Stage C（学到的档位→订阅族/rank）**：同一 App 内，已命中方案若同档位全部指向同一订阅族（含 rank），则用该关系唯一匹配剩余同档位方案（如爱奇艺“黄金VIP/白金VIP”）。命中记 `tier-family-learned`。

### 4.1 防错配守卫（在真实全量抓取后补充）

- **显式时长守卫**：解析 `4年/2年/1年/两年/三年/四年/半年/12个月/6个月/3个月/365天/90天/30天` 等，方案与商品的时长不一致时直接拒绝（`duration-mismatch`）。已修复：icourse163「4年」不再匹配「1年」、daily-english「2年」不再匹配「1年」、eudic「2年」不再匹配「1年」。
- **周期识别补全**：`单年/单季/单月/单周/半年/2年/3年/4年/两年/三年` 等均参与周期识别；仅“非自动续费方案 + 非自动续费商品 + 完全无周期线索”才允许暂按一次性商品参与匹配，`3天/7天/15天/1周/半年/2个月` 等会归为 `other/week` 并拒绝月/季/年方案。已修复：aliyun 单月卡不再匹配到「单年」、le-video 月卡不再被学到的订阅族带到 ¥13 特价 SKU。
- **价格不一致需强证据**：名称得分/档位/订阅族/价格合计 ≥ 85，或方案的“独有词”（去掉“会员/套餐/年卡/月卡/订阅/内购项”等泛化词）确实出现在商品名/订阅族中；否则记 `low-confidence` 并保留旧价。已修复：zhangyue 年卡不再被泛化的「1年会员」带走。
- **促销/活动 SKU 降权**：商品名含活动词（首次/首月/首季/新春优选/限时/特惠/试用…）或 offerName 含 `promo/promotion/cohort/discount/trial/first/saleonly/bf…` 时降权，并在同价多 SKU 的 canonical 选择中优先常规 offer；已修复：migu 天籁VIP 年卡优先「天籁VIP 12个月」¥158（常规 offer `cn.migu.music.2025.svip.12month`）而不是 `…promotion.c` ¥118；aliyun 单年卡不再命中 `SVIP_8TB_M3_COHORT` ¥138，保持 ¥198。
- **Stage C 仅在名称/档位/人工 override 命中时学习**：价格唯一命中的商品（可能本身是特价/活动 SKU）不再用于跨周期推断订阅族；避免把「乐视视频会员#7 ¥13」的订阅族套到同档位月卡。
- **人工 override 最高优先**：`live-data/mapping.overrides.json` 中列出的 `planId → offerName` 直接采用（记为 `manual-override`），即使启发式硬过滤不认可；用于已核对的易错映射与“名称与 API 不一致”的 SKU（如掌阅「包月套餐4」、阿里云盘常规单月/单年）。
- **自动 note 改写**：见 §1；只有自动价与基线价不同时才改写，价格回基线即恢复，重复运行幂等。

未匹配时保留旧价格，记录 `reason` 与最多 3 个候选商品（`unmatchedPlans[].candidates`）供人工复核；常见原因：`ambiguous`、`price-multiple`、`low-confidence`、`auto-renew-mismatch`、`cycle-mismatch`、`promo-plan`、`no-confident-match`。

> 设计取舍：首次运行若基线价格已过期，Stage B 可能因价格不一致而无法命中（记 `unmatched`，旧价保留）；一旦名称/档位或映射命中并持久化，后续调价可稳定追踪。这是“宁可少更新”的代价。

---

## 5. 基线继承与幂等

- 基线选择：`--seed` 显式指定；否则在 `dist/data/catalog.json` 与 `src/data/catalog.json` 中选 `meta.updatedAt` 较新的一个（相同优先 dist）。
- 默认模式下会读取已有 `live-data/` 做**叠加**：
  - 基线是结构与人工内容的唯一权威；新增 App/方案会自动纳入。
  - 已自动核验的方案，仅当其基线内容（`price/listPrice/lastChecked/history`）与上次自动核验时记录的一致性快照（`live-state.autoBaseline`）完全一致时才继承自动价；人工改动过基线 → 丢弃旧自动价并按基线重新核验。
  - `--reset`：忽略 live-data 已有自动结果，完全从基线重建。
- 每次成功刷新：`meta.updatedAt` 更新为本次核验时间，`meta.liveVersion` 单调递增，`meta.liveUpdatedAt` 更新；有价格变化时写 `meta.priceChangedAt`。
- 全部目标 App 失败：不写 `catalog.json` / `price-history.json` / `mapping.json`，仅写 `live-state.json` 记录失败；保留旧价格库与 `lastRefreshAt`。
- 部分失败：成功 App 更新、失败 App 保留旧价；`partial: true`，退出码 0（`--strict` 时为 3）。
- 无变化重跑：`changedPlans=[]`、不追加 `plan.history`、不追加 `price-history` 事件；仅刷新 `lastChecked/autoCheckedAt` 与 meta 版本。

---

## 6. live-data 文件

- `catalog.json`：与基线同结构（`meta` + `services[]`），新增 `meta.liveVersion/liveUpdatedAt/priceChangedAt/liveCoverage`。
- `live-state.json` 关键字段：
  - `lastAttemptAt` / `lastRefreshAt` / `nextRefreshAt` / `durationMs` / `ok` / `partial` / `dryRun` / `lastError`
  - `dataVersion: { updatedAt, liveVersion, liveUpdatedAt, priceChangedAt }`
  - `seed: { baseline, baselineKind, baselineUpdatedAt, overlay, reset, carriedPlans, baselineResetPlans, droppedLivePlans }`
  - `coverage`：`servicesTotal/plansTotal`、`appStoreServices`、`manualOnlyServices`、`appStoreChannelPlans`、`appStoreEligiblePlans`、`skippedNonCnPlans`、`manualReviewPlans`、`targetedApps`、`targetedPlans`、`appsChecked/Succeeded/Failed`、`servicesMatched/Updated/Changed/Unmatched/Failed`、`plansMatched/Updated/Changed/Unchanged/Failed/Unmatched/Skipped`、`appStorePlanCoverage`（本次目标范围内）、`overallPlanCoverage`（全库方案占比）
  - `apps[]`：每个 App 的抓取/匹配/变化/未匹配/耗时/警告
  - `updatedPlans[]`：所有命中并写回的方案（含 `oldPrice/newPrice/matchedBy/stage/offerName/itemName`）
  - `changedPlans[]`：价格/划线价发生变化的子集
  - `unmatchedPlans[]`：未匹配方案 + 原因 + 候选商品
  - `failedApps[]`：抓取失败的 App（`error`、`planIds`）；`fetchWarnings[]`：分页中途失败等警告
  - `skippedPlans[]`：非 CN storefront 等跳过项；`removedMappings[]`：本次删除的旧映射
  - `autoBaseline`：用于下一次基线继承判断的快照
  - `history: { eventsThisRun, lastChangeAt }`
- `price-history.json`：`{ schemaVersion, updatedAt, events[] }`，事件含 `at/date/serviceId/planId/planName/oldPrice/newPrice/oldListPrice/newListPrice/appStoreId/offerName/itemName`。
- `mapping.json`：`{ schemaVersion, updatedAt, mappings: { [planId]: { appStoreId, appName, offerName, itemName, family, familyKey, familyRank, period, cycle, autoRenew, tierIdentity, matchedBy, matchedAt, verifiedAt, lastSeenPrice, appStoreUrl } } }`。
- `cache/appstore/<appId>.json`：`{ appId, apiBase, fetchedAt, app, pages, items, warning }`；`--offline` 只读缓存。

---

## 7. 服务端 API

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET/HEAD | `/api/health` | 健康检查：服务名/版本/运行时长、catalog（来源、ETag、updatedAt、liveVersion、liveCoverage）、refresh（autoRefresh、intervalMinutes、inFlight、lastRefreshAt、nextRefreshAt、lastError、tokenRequired）、liveState 摘要、SSE 客户端数、APK 列表 |
| GET/HEAD | `/api/catalog` | 动态返回 `live-data/catalog.json`（无则回退 `dist/data/catalog.json`）；ETag/Last-Modified/304 |
| GET/HEAD | `/data/catalog.json` | 同上，供前端 `fetch('./data/catalog.json')` 直接拿实时数据；带 `X-Live-Catalog: 1` 等头 |
| GET | `/api/events` | SSE。连接即发 `hello` 与当前 `catalog-updated`；之后刷新成功推 `catalog-updated`、失败推 `refresh-failed`；20 秒心跳注释行；`shutdown` 通知退出 |
| POST | `/api/refresh` | 手动触发。默认同步等待并返回结果（`ok/code/durationMs/state/changedPlans/coverage/catalog/stderr`）；`?async=1` 立即 202，结果经 SSE/健康检查观察；请求体可选 `{ app: "iqiyi" | ["iqiyi","bilibili"], limit, dryRun, reset, offline, verbose }` |
| GET/HEAD | `/download/<file>` | 下载 `release/` 下 APK（`Content-Disposition: attachment`） |
| GET/HEAD | 其余 | `dist/` 静态资源 + SPA 回退；缺失带扩展名资源 404；未知 `/api/*` 返回 404 JSON |

通用行为：`405` + `Allow`；未知 `/api/*` → 404 JSON；`OPTIONS` → 204（CORS 预检）；`Access-Control-Allow-Origin: *`，暴露 `ETag/Last-Modified/X-Catalog-*`（便于远程 APK/iOS 通过 `VITE_CATALOG_URL` 访问）；ETag 支持 `If-None-Match`（含 `W/`、多值、`*` 宽松比较）与 `If-Modified-Since`；`/data/catalog.json` 响应 `Cache-Control: no-cache, no-store, must-revalidate`。

SSE `catalog-updated` 负载示例：

```json
{
  "type": "catalog-updated",
  "at": "2026-12-16T10:30:34.742Z",
  "trigger": "manual",
  "catalog": { "source": "live-data", "etag": "\"…\"", "updatedAt": "…", "version": "0.1.0", "liveVersion": 3, "priceChangedAt": "…", "services": 109, "plans": 584 },
  "stats": { "lastRefreshAt": "…", "durationMs": 32100, "partial": false, "plansMatched": 236, "plansChanged": 1, "plansUnmatched": 60, "plansFailed": 0, "appsFailed": 0, "changedPlanIds": ["canva-cn-pro-auto-month"], "coverage": { } }
}
```

鉴权：设置了 `--token`/`REFRESH_TOKEN` 时，`POST /api/refresh` 必须带 `Authorization: Bearer <token>`、`X-Refresh-Token` 或 `?token=`（建议用 Header；未配置 token 时仅允许本机回环地址调用，局域网/远程返回 403）。GET 接口均为公开数据，不鉴权。

---

## 8. 运行方式

### 8.1 一次性刷新

```powershell
pnpm refresh:prices                                  # 全量：抓取所有 CN App Store 渠道 App 并写入 live-data
pnpm refresh:prices --app=iqiyi,bilibili --verbose   # 只刷新指定 service id / App Store 数字 ID
pnpm refresh:prices --dry-run                        # 只抓取与匹配，不写任何文件
pnpm refresh:prices --offline                        # 不联网，用 live-data/cache 重算（快速、可复现）
pnpm refresh:prices --reset                          # 忽略 live-data 既有自动结果，从基线重建
pnpm refresh:prices --max-pages=12 --delay=700       # 翻页/限速参数（默认 12 页/700ms）
```

> pnpm 传参若被拦截，可直接 `node scripts/refresh-prices.mjs ...`（等价）。退出码：`0` 成功（含部分失败）；`1` 全失败/参数错误；`2` 无目标；`--strict` 且存在失败 App 时为 `3`。
>
> 完整参数见 `node scripts/refresh-prices.mjs --help`。真实 App Store API 会限流（429），脚本内置指数退避重试（默认 4 次，尊重 `Retry-After`）与逐 App 间隔。

### 8.2 启动实时服务

```powershell
pnpm live                          # 默认 0.0.0.0:4173，托管 dist/，后台每 30 分钟刷新 + 启动刷新一次
node scripts/live-server.mjs --port=4188 --host=127.0.0.1 --no-refresh   # 测试端口；不自动刷新
node scripts/live-server.mjs --refresh-interval=15 --token=secret       # 15 分钟；手动刷新需要 token
node scripts/live-server.mjs --auto-app=iqiyi,bilibili                  # 自动刷新只跑指定 App（部署时可分批）
node scripts/live-server.mjs --no-startup-refresh                       # 只定时，启动时不立即刷新
```

- 启动时若 `live-data/catalog.json` 不存在：自动从 `dist/data/catalog.json`（或 `src/data/catalog.json`）种子复制，随后首次自动刷新会补上 App Store 实时核验；种子阶段 `live-state` 会注明“非实时结果，等待首次自动刷新”。
- 自动刷新默认开启：启动后约 0.6 秒触发一次，之后每次完成后再排下一次（避免重叠）；`--no-refresh` 或 `REFRESH_DISABLED=1` 关闭自动刷新（仍可手动 POST）。`?async=1`/自动刷新进行中再 POST 返回 409。
- 优雅退出：SIGINT/SIGTERM 停止定时器、通知 SSE 客户端 `shutdown`、终止进行中的刷新子进程、关闭连接后退出。
- **端口约定**：生产默认 `4173`（与现有 `serve.mjs` 一致）；`qa:live` 使用 `4188` 及临时空闲端口，不触碰 `4173`。

### 8.3 现有 `serve.mjs` 兼容

`scripts/serve.mjs` 未改动：纯静态托管仍可用，只是不会动态返回 live-data / 不提供 SSE / 不自动刷新。若只用它，可把 `live-data/catalog.json` 拷到 `dist/data/` 后重新部署；前端仍会每 90 秒轮询静态 `catalog.json`，但不会自动生成新价格。

### 8.4 手动验证（curl / PowerShell）

```powershell
curl.exe -s http://127.0.0.1:4188/api/health
curl.exe -sI http://127.0.0.1:4188/data/catalog.json                    # 记录 ETag
curl.exe -s -o NUL -w "%{http_code}" -H "If-None-Match: \"<etag>\"" http://127.0.0.1:4188/data/catalog.json   # 304
curl.exe -s -X POST -H "Content-Type: application/json" -d '{"app":"bilibili"}' http://127.0.0.1:4188/api/refresh
curl.exe -N http://127.0.0.1:4188/api/events                            # 观察 SSE
```

---

## 9. 部署（本机 / 公网 / 手机 APK·iOS）

### 9.1 本机或局域网

1. `pnpm build` 生成 `dist/`；
2. `pnpm live`（或 `node scripts/live-server.mjs`），默认监听 `0.0.0.0:4173`，手机同局域网访问 `http://<电脑IP>:4173/`；
3. 需要手动刷新时：默认仅本机回环可无 token 调用；跨机调用请加 `--token=…`；
4. 停止服务请用 Ctrl+C（会触发优雅退出，清理 SSE 与子进程）。

### 9.2 公网 / 远程（供手机 APK、iOS 连接）

1. 服务器上部署本仓库构建产物 + `live-data/`，用 `scripts/live-server.mjs` 托管（不要只放静态文件，否则无自动刷新/SSE）：
   ```bash
   pnpm install --frozen-lockfile && pnpm build
   REFRESH_TOKEN=<强随机串> node scripts/live-server.mjs --port=4173 --host=127.0.0.1
   ```
   建议放在 HTTPS 反向代理（Nginx/Caddy）后面；对 `/api/events` 关闭响应缓冲与压缩（`proxy_buffering off; proxy_cache off;`），并放宽读超时（SSE 长连接）。`/api/refresh` 建议配 token 并限制来源；也可用 `--auto-app` 分批或降低频率。
2. **手机/远程部署构建时设置 `VITE_CATALOG_URL`**：
   ```powershell
   $env:VITE_CATALOG_URL='https://你的域名/data/catalog.json'; pnpm build
   ```
   然后按现有 Capacitor 流程打包/同步（`android/`、`ios/` 与 `capacitor.config.ts` 未改动；`CAP_WEB_DIR` 用法见原文档）。
   - 客户端轮询会直接请求该远程 `catalog.json`（带 ETag/304）；
   - `/api/health` 与 `/api/events` 使用该 URL 的 **origin**（`https://你的域名/api/health`、`/api/events`）——live-server 已返回 CORS 头，允许跨域（含 `Authorization` 预检）；
   - 若远程站点只部署了静态 `catalog.json`、没有 `/api`：探测 `/api/health` 会失败 → 客户端**自动回退为纯轮询远程 catalog**，不会报错中断；此时没有 SSE 与手动刷新接口。
   - 必须使用 **HTTPS**（Android/iOS 默认禁止明文 HTTP；PWA/Service Worker 也要求 HTTPS），且证书需被系统信任。
3. 建议只运行**一个** live-server 实例写同一 `live-data/`（多实例并发写虽然用原子替换，但状态/映射可能互相覆盖）。
4. 运行数据可用 `live-data/.gitignore` 忽略；首次部署可不带 `live-data/`，由服务启动种子 + 首次刷新生成。

### 9.3 定时任务（可选替代内置定时）

如不想让 live-server 自己抓取，可 `--no-refresh`，另用系统计划任务/CI 定时执行 `node scripts/refresh-prices.mjs`；刷新写盘后 live-server 下次请求会自动读取新文件（ETag 变化），但**不会自动广播 SSE**（除非由 live-server 触发的刷新）。直播更新更推荐内置定时刷新。

---

## 10. 验收与实测记录

> 环境：Windows + Node v24.20.0；测试端口 4188（不触碰 4173）；真实抓取使用中国区 App Store 网页 API；基线为当时最新 `src/data/catalog.json`。

### 10.1 构建与既有 QA

| 命令 | 结果 |
| --- | --- |
| `pnpm build` | V0.2：109 应用 / 584 方案；V0.3：**266 应用 / 1,286 方案**；`tsc -b` 通过；Vite 构建 `dist/` 成功 |
| `pnpm qa`（针对 4173 现有服务） | V0.2：71/71；**V0.3：78/78 通过**（新增 16 品类筛选、Soul/同花顺/开市客搜索、体育比价断言；含离线 PWA 流程） |
| `pnpm exec tsc -b --pretty false` | 通过（无输出） |

### 10.2 `pnpm qa:live`（mock API + live-server + 浏览器）

`scripts/qa-live.mjs` 使用本地 mock App Store API（随机端口，不联网、不碰 `live-data/`、不改 `src/data`），在 4188 启动 live-server 验收：

- **A 刷新/映射**：5 个样本 App（爱奇艺/哔哩哔哩/QQ音乐/剪映/Keep，27 个 App Store 方案）首次运行全部命中且 `changed=0`；promo 变体不抢占映射；官网/人工方案与非 CN 方案不改写；模拟 3 个调价 → `changedPlans` 精确 3 条、`history` 仅追加一次、`price-history` 3 条、映射保持同一 `offerName`；无变化重跑不追加；全部失败退出 1 且 catalog/history 字节不变；部分失败 `partial=true` 且成功 App 更新；`--dry-run` 零写入。
- **B live-server**：`/api/health`、`/api/catalog`、`/data/catalog.json` 的 ETag/Last-Modified/304/HEAD、CORS/OPTIONS 预检、静态托管、`/download/`、404/405；SSE 连接即 `hello`+`catalog-updated`，POST `/api/refresh` 后推送新 ETag 与 `stats`；调价写回 catalog/history/price-history；无变化刷新不追加；刷新失败返回 500 且旧价格库不变、SSE 推 `refresh-failed`。
- **C 浏览器端自动拉取**（Playwright + 本机 Chrome，`serviceWorkers: 'block'`，轮询测试钩子 1.2s）：
  - SSE：关注页从 ¥12 自动更新到 ¥10 → 显示“已达目标价 / 较关注时省 ¥5”；`localStorage` 关注条目保留 `planId` 与 `targetPrice`（11）；本机价格记录追加 12→10；`data-live-mode=sse`，`data-live-sync-at` 更新；无控制台错误。
  - 轮询回退：阻断 `/api/events` 后 `data-live-mode=poll`；服务端调价至 ¥8 后由轮询自动拉取并更新（目标价 9 达成、省 ¥7），关注/目标价仍保留。
- **D 鉴权/定时刷新**：配置 token 后无/错 token 401、正确 token 200；`/api/health` 无需 token；自动刷新（`--refresh-interval=0.03 --auto-app=bilibili,iqiyi`）启动后完成首次刷新（`liveVersion=1`、`appsChecked=2`、`plansMatched=7`、`nextRefreshAt` 已排程），随后按间隔触发第二次刷新（`liveVersion` 递增、`lastRefreshAt` 更新）。
- **E 真实抓取**：默认跑 5 个真实 App（爱奇艺/哔哩哔哩/QQ音乐/剪映/Keep，可用 `--no-online` 跳过）；若网络/429 不可用则记 `SKIP` 而非失败。本次实测：5/5 App 成功、25/27 方案命中、2 个真实变化（QQ音乐听书 6→8、Keep AI 月卡 68→60）、2 个未匹配（剪映即梦联合、Keep AI 年卡，8 页截断），均保留旧价。

**本次 `qa:live` 实测：85/85 通过**（mock + 4188 live-server + 浏览器 SSE/轮询 + token + 定时刷新 + 真实抓取）。

> 回归补充（2026-12-16 晚）：修复了 `--no-startup-refresh` 启动时**只跳过启动刷新、却漏排下一次定时刷新**的边界问题（该模式此前会一直停在旧的 `nextRefreshAt`）；新增 D2 两项验收：①不立即刷新但已排程下一次；②到点后自动刷新。桌面快捷方式冷启动已实测可立即补跑并继续每 30 分钟刷新。

> 超时/重试（2026-12-16 深夜）：真实自动刷新在 22:34 首次触发时，因默认 600 秒超时过紧（81 个应用在线全量约 9–12 分钟，受 429 退避影响；本轮恰遇限流超过 10 分钟）被误杀，live-data 保持旧值、`lastError=刷新超时（600s）`。已改为：**默认超时 3600 秒**（应用扩至 200+ 后全量约 15–25 分钟；`--refresh-timeout=<秒>` 可覆盖；live-server 自动刷新固定每 App 最多 8 页/延迟 500ms/App 间隔 100ms），**失败/超时后 10 分钟重试**（成功恢复 30 分钟间隔），并已重启服务触发新一轮刷新验证。`/api/health` 的 `refresh.lastStartedAt/lastFinishedAt/lastError/lastResult` 可核对每次自动刷新。

运行命令：

```powershell
node scripts/qa-live.mjs                # 全量（含真实抓取，约 1–2 分钟）
node scripts/qa-live.mjs --no-online    # 只跑 mock/服务端/浏览器/定时刷新
node scripts/qa-live.mjs --no-browser   # 无 Chrome 环境
node scripts/qa-live.mjs --port=4188    # 主测试端口（默认即 4188）
```

### 10.3 真实抓取与全量刷新覆盖（实测）

基线：**109 应用 / 584 方案**；其中 App Store 渠道方案 **366** 个（81 个 App，CN 可自动核验 **363** 个，非 CN 跳过 **3** 个），官网/媒体等人工复核方案 **218** 个。

全量真实刷新命令：

```powershell
node scripts/refresh-prices.mjs --max-pages=8 --delay=500 --app-delay=100
```

**18:39 离线重建（即 APK / App Store 截图的构建基线）**：81 个 App Store App 全部成功（0 失败）；**363 个可自动核验方案中 314 个高置信命中（86.5%），49 个未匹配，0 个失败**；全库 584 个方案中自动核验覆盖 **53.8%**（其余 218 个官网/媒体/联合会员等保持人工复核；另有 3 个非 CN storefront 方案跳过）。

**22:04 在线自动核验（修复 `--no-startup-refresh` 排程后的真实自动运行；桌面服务当前数据）**：81/81 成功；**318/363 命中（87.6%），45 个未匹配，0 失败**；全库覆盖 **54.4%**；新增 2 个调价（快影会员 连续包年 88→128；扇贝大会员 年卡 248→348，App Store 当前为「双11」活动 SKU，已在 note 警示以购买页为准）；累计 15 个调价、`liveVersion=3`，下一轮已排程 22:34。APK/App Store 截图仍为 18:39 构建快照（314/363）。

**执行过程（如实记录）**：

1. **真实在线全量刷新**（`--max-pages=8 --delay=500 --app-delay=100`，耗时 528.9s）：81 App 成功、301 命中、62 未匹配、17 变化、0 失败。
2. **人工审查发现 7 处错误匹配并修复**（显式时长守卫、周期识别补全、促销/COHORT 降权、Stage C 学习限制、7 条人工 override）：
   - icourse163「4年」299 → 曾误配「期末考试会员1年」159 → 现映射 `com.netease.edu.60.item.price.298.Consumable`（4年 ¥299），**保持 299**；
   - daily-english「2年」198 → 曾误配「一年VIP权限」128 → 现映射 `139.ting_en`（2年 ¥198），**保持 198**；
   - eudic「2年」298 → 曾误配「(1年)」168 → 现映射 `slot3.eusoft_eudic_en_ios`（2年 ¥298），**保持 298**；
   - zhangyue「年卡（包月套餐4）」198 → 曾误配「1年会员」60 → 现映射 `subscription4`（包月套餐4 ¥198），**保持 198**；
   - migu-music 天籁VIP 年卡 168 → 曾误配促销 `…promotion.c` 118 → 现映射 `cn.migu.music.2025.svip.12month`（常规 12 个月 ¥158），**168 → 158**；
   - aliyun-drive 8T超级会员 单月卡 30 → 曾误配「单年」138 → 现映射 `SVIP_8TB_M1`（超级会员单月 ¥30），**保持 30**；
   - aliyun-drive 8T超级会员 单年卡 198 → 曾误配 `SVIP_8TB_M3_COHORT` 138 → 现映射 `SVIP_8TB_M3`（超级会员单年 ¥198），**保持 198**；
   - 另修复：扇贝大会员年卡曾误配 `words_bigvip_365`（¥348）→ 现为 `words_bigvip`（扇贝大会员 ¥248），**保持 248**；乐视乐次元月卡曾因 Stage C 误配特价 SKU ¥13 → 现记未匹配、**保持 19**。
3. **用缓存离线重算并重建 live-data**（`node scripts/refresh-prices.mjs --offline --seed=src/data/catalog.json --interval=30`）：从基线 + `cache/appstore/` + `mapping.overrides.json` 重新生成 `catalog.json`/`live-state.json`/`price-history.json`/`mapping.json`；错误变更全部回滚，`history` 与 `price-history` 与最终价格一致（13 条事件，仅价格变化方案各追加 1 条），`liveVersion=1`、`priceChangedAt` 写入。

**构建基线 changed 列表（18:39，13 个；均经人工复核/可解释；22:04 在线运行另新增 2 个，见上）**：

| # | 方案 | 基线 → 当前 | 匹配到的 App Store 商品 / offerName |
| --- | --- | --- | --- |
| 1 | qingyan-svip-month 清言 SVIP 月卡 | 229 → 339 | 清言SVIP月卡（非首购常规 SKU）`cn.chatglm.sv1month339Yuan` |
| 2 | qqmusic-audiobook-auto-month 听书会员 连续包月 | 6 → 8 | 1个月听书会员 `com.tencent.QQMusic.audiovip.autorenew.1months` |
| 3 | kugou-audiobook-auto-month 听书VIP 连续包月 | 6 → 8 | 听书VIP-连续包月 `com.kugou.book.vip.auto.1month` |
| 4 | migu-music-migu-tianlai-vip-year 天籁VIP 年卡 | 168 → 158 | 天籁VIP（12个月，非促销）`cn.migu.music.2025.svip.12month` |
| 5 | weread-month-card 付费会员卡 月卡 | 30 → 6 | 30天付费会员卡 `com.tencent.weread.fmonth_60_v2`（lead 确认：API 真实标价，可能为渠道活动价；note 已自动改写） |
| 6 | weread-quarter-card 付费会员卡 季卡 | 60 → 18 | 90天付费会员卡 `com.tencent.weread.fseason_180_v2`（同上） |
| 7 | fanqie-novel-fanqie-adfree-year 免广告会员 年卡 | 318 → 218 | 番茄小说免广告会员218元/12个月 `com.dragon.read.vip.4218` |
| 8 | fanqie-novel-fanqie-super-month 超级会员 月卡 | 50 → 30 | 番茄小说超级会员1个月 `com.dragon.read.vip.030` |
| 9 | fanqie-novel-fanqie-super-quarter 超级会员 季卡 | 108 → 88 | 番茄小说超级会员88元/3个月 `com.dragon.read.vip.088` |
| 10 | fanqie-novel-fanqie-super-year 超级会员 年卡 | 388 → 318 | 番茄小说超级会员1年 `com.dragon.read.vip.0318` |
| 11 | canva-cn-pro-auto-month Canva可画高级版 连续包月 | 35 → 30 | Canva可画高级版 - 按月付费 `com.canva.canvaeditor.china.pro_solo.v2.monthly` |
| 12 | kuaiying-svip-auto-year 快影SVIP 连续包年 | 108 → 109 | 快影SVIP（年度）`ky.subs.svip01.y1.first89.v1` |
| 13 | keep-ai-auto-month Keep超级AI会员 连续包月 | 68 → 60 | 超级 AI 会员连包月 `com.gotokeep.monthly.AIprime` |

**未匹配（18:39 构建基线 49 个 / 22:04 最新 45 个，按原因）**：`low-confidence`、`ambiguous`、`price-multiple`、`cycle-mismatch`；`failed` 0。高频原因：商品名与方案档位/权益不一致（如石墨文档「会员」对应 API「超级会员」、百度网盘「普通会员」多 SKU、Keep AI 年卡 API 无对应年付商品）、多 SKU 同价/同名（如懒人听书、印象笔记、QQ阅读、百度文库 18 元档）、8 页截断（剪映即梦联合、Keep AI 年卡等）。全部保留基线价，清单见 `live-data/live-state.json` 的 `unmatchedPlans`。

**人工 override（`live-data/mapping.overrides.json`，最终 7 条，均已核对 offerName）**：icourse163-exam-4year、daily-english-vip-2year、eudic-ai-2year、zhangyue-year、migu-music-migu-tianlai-vip-year、aliyun-drive-aliyun-svip-month、aliyun-drive-aliyun-svip-year（见文件）。

真实抓取样本（≥5 个 App，已逐项核对映射与差异）：

| App | 方案数 | 匹配 | 关键映射/差异 |
| --- | --- | --- | --- |
| 爱奇艺（393765873） | 5 | 5/5 | 黄金/白金 VIP 通过“价格唯一 + 档位→订阅族(rank)”映射到 API 的“连续包月/包季/包年”，价格与基线一致 |
| 哔哩哔哩（736536022） | 2 | 2/2 | “连续包月大会员/连续包季大会员”同名多 SKU 归并，canonical 选非促销 SKU，价格一致 |
| QQ音乐（414603431） | 6 | 6/6 | 豪华绿钻/超级会员/情侣会员命中；**听书会员 连续包月 ¥6 → ¥8** |
| 剪映（1458072671） | 8 | 7/8（8 页截断） | 会员/SVIP 月年卡、单月卡、醒图联合命中；“剪映SVIP×即梦联合会员”8 页内未找到，记未匹配（保留旧价） |
| Keep（952694580） | 6 | 5/6（8 页截断） | 会员月/季/年、直播畅练年卡命中；**AI 月卡 ¥68 → ¥60**；AI 年卡 8 页内无对应商品，记未匹配（保留旧价） |
| 微信读书（952059546） | 3 | 3/3 | 连续包月 19 命中；**月卡 30 → 6、季卡 60 → 18**（API 的 30天/90天付费会员卡真实标价；可能为活动价，note 已自动改写） |
| 阿里云盘（1494661473） | 6 | 5/6（修正后） | 8T 超级会员单月 30、单年 198 经 override 保持；连续包月/包年、普通会员月卡命中；另一单年卡多 SKU 未匹配 |
| 中国大学MOOC（977883304） | 4 | 3/4（修正后） | 期末考试会员 4年 经 override 命中 `com.netease.edu.60.item.price.298.Consumable`，保持 299 |
| 每日英语听力（570118289） | 6 | 5/6（修正后） | 2年VIP权限 经 override 命中 `139.ting_en`，保持 198 |
| 欧路词典（367278030） | 4 | 3/4（修正后） | 欧路翻译AI超级会员(2年) 经 override 命中 `slot3.eusoft_eudic_en_ios`，保持 298 |
| 掌阅（463150061） | 6 | 6/6（修正后） | 年卡经 override 命中 `subscription4`（包月套餐4 ¥198），保持 198 |
| 芒果TV（629774477） | 3 | 2/3 | 月卡 22、季卡 63 通过泛化名称+订阅族归属命中；年卡 218 在 8 页内无对应（最近候选 ¥189），记未匹配 |

> 说明：8 页约为每个 App 前 80 个内购项；部分 App 内购项超过 80 个，尾部的联合会员/年卡可能位于后续页。默认 `--max-pages=12`；如发现某方案长期未匹配，可对该 App 单独 `--app=<serviceId> --max-pages=20 --verbose` 复核。真实 App Store API 会限流（429），本次全量运行中部分 App 因退避重试耗时较长；重试仍失败的 App 会记 `failedApps` 并保留旧价。

模拟变更验证（`qa:live` 的 A/B/C 三节）：已覆盖“变更 → 写回 catalog + 仅一次 history/price-history + SSE 推送 + 客户端自动更新且保留关注/目标价/本机记录”“无变化不追加”“失败回退旧数据”。`pnpm qa` 既有验收 **71/71 通过**（V0.2）/ **78/78 通过**（V0.3；含离线 PWA 流程，离线守卫下无控制台报错）。

### 10.4 V0.3 品类扩充后的全量核验（2026-12-18）

**基线**：266 应用 / 1,286 方案 / 16 大品类；App Store 渠道 211 个应用 / **988 个可核验方案**（占全库 76.8%）；官网/活动等人工复核 295 个方案；非 CN 跳过 3 个。

**全量在线运行**（`node scripts/refresh-prices.mjs --max-pages=8 --delay=500 --app-delay=100`）：216 个 App Store 应用全部成功（0 失败），耗时 **1,417.8 秒（约 23.6 分钟）**；**897/988 命中（90.8%）**，91 未匹配，0 失败；**全库自动覆盖 897/1,286（69.8%）**；`appStorePlanCoverage=0.9079`、`overallPlanCoverage=0.6975`。

**价格变化与修正**：首轮发现 27 个变化；3 个错配被拒绝并保留人工价：

| 方案 | 首轮错误匹配 | 处理 |
|---|---|---|
| 中国体育 / 羽毛球会员 年包 | 匹配到「羽毛球会员24小时」¥8 | `mapping.overrides.json` → `com.zbtv.ymqvip.year`（年包 ¥168） |
| 小猿AI / 小猿AI VIP 连续包月 | 匹配到「小猿AI VIP亲友卡连续包月」¥30 | override → `com.fenbi.leo.vip.months.1.subscription.9.25`（VIP 连续包月 ¥25） |
| 小猿AI / 学练VIP（天天练）连续包年 | 匹配到通用「VIP连续包年」¥228（无对应天天练年付自动续费商品） | `__manual__` 人工保留基线 ¥258；新增 `__manual__/skip/false` 跳过匹配支持（reason=`manual-skip`） |

其余 **24 个调价采纳**（写入 `price-history.json`）：清言 SVIP 月卡 229→339；风行会员连续包月 15→18；QQ音乐听书 6→8；酷狗听书 6→8；咪咕天籁VIP年卡 168→158；唱吧月卡 25→15；十点听书月卡 28→38；云听VIP月卡 18→28、季卡 50→78；微信读书月卡 30→6、季卡 60→18；番茄小说免广告年卡 318→218、超级月 50→30、季 108→88、年 388→318；书旗月卡 30→25；Canva 高级版连续包月 35→30；快影会员连续包年 88→128；快影SVIP 连续包年 108→109；扇贝大会员年卡 248→348（双11 活动 SKU，note 已提示）；小猿搜题家庭教师年卡 188→168；Keep AI 月卡 68→60；用药助手 PLUS 连续包月 45→30、连续包年 348→248（当前 App Store 仅见 30/248 SKU；note 已更新）。离线复跑 `changed=0`；`liveVersion=2`；首轮 24 个变化仍保留在 `price-history` 与各方案 history 中。

**未匹配 91 个**：low-confidence 49、ambiguous 18、cycle-mismatch 9、price-multiple 6、auto-renew-mismatch 5、promo-plan 2、manual-skip 1、no-confident-match 1；均保留基线价，明细见 `live-data/live-state.json`。

**构建与 QA**：`pnpm build` → 266/1,286；`pnpm qa` **78/78**；`pnpm qa:live` **85/85**；`pnpm qa:appstore` **46/46**（V0.3 安全包 266/1,286、iOS 0.3.0 Build 3、三套截图）；Android debug/release 0.3.0（versionCode 3）与桌面/备份见 `release/README.md` 与 README。

> 说明：V0.3 的 `appStoreChangedPlans` 在构建快照中记为 24（首轮采纳数）；`live-state.json` 的 `changedPlans` 在离线复跑后为 0（幂等）。后续在线自动刷新如无新变化，会把该计数恢复为 0。

---

## 11. 已知限制

1. **只覆盖 App Store 渠道（CN）**：官网活动价、媒体价、联合会员价、学生价等非 App Store 来源均为人工复核；自动核验覆盖率不是全库覆盖率（见 `coverage.overallPlanCoverage`）。
2. **非 CN storefront 不自动改写**：`/tw/`、`/sk/` 等 3 个方案被跳过；如需自动核验应改用对应地区 API 或手动改 sourceUrl。
3. **促销/首购不自动改写**：`kind=promo`、首购/首月价不做价格更新；App Store 的 `discounts`（intro offer）不参与取价，因此“新用户首月价”类方案可能记 `unmatched` 或保持人工值。另一方面，App Store 商品的**常规价本身可能处于渠道活动期**（如微信读书 30 天卡当前 ¥6、90 天卡 ¥18，fanqie 部分 SKU 名称自带价格），自动价会如实记录当前渠道价并在 `note` 标注「可能为活动价，以购买页为准」；若活动结束/恢复，下一次核验会记录新的变化。
4. **API 限流与页面截断**：Apple 网页 API 会返回 429；脚本重试/退避后仍失败的 App 记 `failedApps` 并保留旧价；`--max-pages` 截断可能导致深页商品未匹配（如 10.3 中剪映即梦联合、Keep AI 年卡）；不同 App 内购数量差异大（几十到上百项）。
5. **匹配保守性**：名称泛化（只叫“连续包月”）、同价多档（如普通/白金同价）、促销变体等场景可能无法高置信匹配而保留旧价（18:39 构建基线 49/363，22:04 最新 45/363 未匹配）；首次运行若基线价已过期可能错过映射（随后通过名称/映射/持久化逐步收敛）。已加入显式时长守卫（4年/2年/1年/半年等）、周期识别补全（单月/单年/单季等）、价格不一致需强证据、促销/COHORT 降权、Stage C 学习限制；仍无法确定时用 `mapping.overrides.json` 人工指定 `offerName`，或在 `live-data/mapping.json` 中核对映射。实测中曾出现的 7 处错配均已回滚并通过 override/守卫修正（见 10.3），错误变更未保留在 `price-history.json`；App Store 当前无常规年卡、仅有活动 SKU 的方案（如扇贝双11 ¥348）会在 note 中提示活动价口径。
6. **取价语义**：取 API 返回的当前常规价（不取 intro/首购 `discounts`）；但 App Store 商品本身可能是渠道活动价或多价位 SKU（如微信读书 30 天 ¥6、90 天 ¥18；fanqie 部分 SKU 名称自带价格），此类当前价会被如实记录并在 `note` 标注「可能为活动价，以购买页为准」。App Store 实际结算价还可能因账号、首购资格、活动、地区、AB 实验不同；`listPrice` 仍主要来自人工基线（仅做失效/同步处理），不保证与 App Store 展示的“原价”完全一致。若业务只希望展示标准价，可将对应方案记入人工复核或用 `mapping.overrides.json` 指定常规 SKU。
7. **日期粒度**：`plan.lastChecked` 为本地日期（YYYY-MM-DD），`autoCheckedAt` 为 ISO 时间；`plan.history` 与 `price-history.json` 以价格变化为事件，不记录每日未变化的价格点；客户端本机价格记录仍按“关注方案价格变化”追加。
8. **`service.lastChecked` 不自动更新，但 Home/Me 已展示实时状态**：页面“本页价格核验于”仍为人工核验日期；自动核验时间在 `plan.autoCheckedAt` 与 `live-state`/`catalog.meta.liveCoverage` 中。项目负责人已在 `HomePage` 增加「自动更新中（SSE/轮询）」、在 `MePage` 增加实时服务连接状态、下次自动检查时间、客户端最近同步时间与「更新方式与实时性」说明（静态数据源时提示未连接实时服务）；`<html data-live-mode/data-live-sync-at/data-live-interval>` 仍保留供验收/排查，不再只是 data-live-*。
9. **实时同步依赖 live-server**：只有 live-server 提供动态 `/data/catalog.json`、SSE 与 `/api/refresh`；纯静态托管（`serve.mjs`/CDN）下仅能轮询静态文件，不会自动产生新价格。SSE 经反向代理时需关闭缓冲。
10. **远程/跨域**：远程构建需设置 `VITE_CATALOG_URL` 且服务端需 HTTPS + CORS（live-server 已提供 CORS/OPTIONS）；若只部署静态 catalog 而没有 `/api`，客户端自动回退轮询。`/api/refresh` 未配置 token 时仅本机可调用；GET 数据公开，不鉴权。
11. **运行数据目录**：`live-data/` 为运行数据，可由 `live-data/.gitignore` 忽略；多实例写同一目录可能互相覆盖状态/映射；`--reset` 会丢弃已有自动核验结果（从基线重建），生产慎用。
12. **客户端**：轮询 90 秒（测试钩子可缩短），SSE 下近实时；页面后台/离线时不同步（离线守卫避免报错）；`data-live-mode` 等仅用于验收；没有 Service Worker 与 live-server 协同缓存 live-data（SW 的 NetworkFirst 仍会经过，live-server 的 `no-store` 与 ETag 生效，QA 中浏览器测试屏蔽 SW）。
13. **Node 24 要求**：脚本使用全局 `fetch`、`AbortSignal.timeout`、`import.meta.dirname` 等；不新增第三方依赖。

---

## 12. 维护指南

- **新增/修改 App 或方案**：更新研究数据并合并到 `src/data/catalog.json` → `pnpm build` → 下次刷新自动纳入（新增 App 无需改代码；默认叠加逻辑会把新方案加入工作价格库）。若某方案已自动核验而人工改了基线价，旧自动价会被丢弃并重新核验。
- **查看未匹配清单**：
  ```powershell
  node scripts/refresh-prices.mjs --verbose
  ```
  或看 `live-data/live-state.json` 的 `unmatchedPlans`（含原因与候选商品）。
- **人工指定映射**（仅对 App Store 渠道方案生效）：创建/编辑 `live-data/mapping.overrides.json`（当前已包含 7 条已核对映射，见 10.3；`note` 键会被忽略）：
  ```json
  {
    "jianying-jimeng-bundle-month": "jianying.svip.jimeng.monthly",
    "aliyun-drive-aliyun-svip-month": "SVIP_8TB_M1"
  }
  ```
  重跑刷新即可；`matchedBy` 会显示 `manual-override`，并写入持久化映射。override 高于自动匹配（即使启发式硬过滤不认可也以人工指定为准），但仅当该 `offerName` 出现在对应 App 的当前 API 结果中才生效。
- **排查某 App**：`node scripts/refresh-prices.mjs --app=<serviceId> --verbose --max-pages=20`；原始响应在 `live-data/cache/appstore/<appId>.json`；`--offline` 可在不联网时重放。
- **回滚自动价格**：`node scripts/refresh-prices.mjs --reset` 从基线重建（或删除 `live-data/catalog.json`、`mapping.json`、`live-state.json` 后重跑）。基线 `src/data/catalog.json` 永远不被本链路修改。
- **关闭/降低自动刷新**：`--no-refresh`、`REFRESH_DISABLED=1`、`--refresh-interval=60`、`--auto-app=…`、`--no-startup-refresh`。
