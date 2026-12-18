# 会员价格调研数据规范（V1）

> 目标：为「会员雷达」提供**可溯源、可核验**的国产应用会员/订阅价格快照。
> 调研日期：2026-12-15（Asia/Shanghai）。所有价格以人民币（CNY）计。
> 原则：**宁缺毋滥**。没有来源的价格不要写；无法确认就标记 `confidence: "low"` 或省略该方案。
> 不要编造历史价格、优惠活动或“原价”。优惠/划线价必须有官方页面或官方 App Store 内购列表佐证。

## 输出文件

- AI 助手与 AI 创作：`guohuo-membership/research/ai.json`
- 视频 / 音乐音频 / 阅读社区：`guohuo-membership/research/media-reading.json`
- 网盘工具 / 生活电商：`guohuo-membership/research/tools-life.json`

每个文件的结构：

```json
{
  "meta": {
    "researchedAt": "2026-12-15",
    "categories": ["ai"],
    "notes": "调研说明、已知缺口"
  },
  "services": [ Service, ... ]
}
```

## Service

```json
{
  "id": "iqiyi",
  "name": "爱奇艺",
  "englishName": "iQIYI",
  "developer": "北京爱奇艺科技有限公司",
  "category": "video",
  "subcategory": "长视频",
  "tagline": "热剧独播与综艺",
  "description": "爱奇艺会员提供热播剧集、综艺、电影与动漫内容，以及免广告、高清画质等权益。",
  "officialUrl": "https://www.iqiyi.com/vip",
  "officialPriceUrl": "https://www.iqiyi.com/vip",
  "appStoreUrl": "https://apps.apple.com/cn/app/id393765873",
  "tags": ["独播剧", "综艺", "4K"],
  "highlights": ["会员免广告", "热剧抢先看", "多端通用（以方案说明为准）"],
  "isFree": false,
  "freeNote": null,
  "priceNote": "不含 TV 端；TV 端需白金/星钻或电视版会员。价格以官方结算页为准。",
  "plans": [ Plan, ... ],
  "sources": [
    { "url": "https://...", "title": "官方会员页", "type": "official", "accessedAt": "2026-12-15" }
  ],
  "changes": [
    {
      "date": "2026-12-10",
      "type": "promo",
      "summary": "连续包年活动价 ¥148（原价 ¥168）",
      "fromPrice": 168,
      "toPrice": 148,
      "planName": "大会员 连续包年",
      "sourceUrl": "https://...",
      "confidence": "high"
    }
  ],
  "lastChecked": "2026-12-15",
  "confidence": "high"
}
```

### 字段说明

- `id`：必须是约定好的 slug（见各任务清单），不要改。
- `category`（2026-12-16 起 16 类，第三轮扩充见 `research/extra3-BRIEF.md`）：`ai`（AI 助手与创作）| `video`（视频与直播）| `sports`（体育与赛事）| `music`（音乐与音频）| `reading`（阅读与社区）| `tools`（网盘与办公）| `design`（设计与剪辑）| `growth`（学习与考试）| `health`（健康与医疗）| `life`（生活与美食）| `shopping`（电商与购物）| `travel`（出行与旅行）| `social`（社交与婚恋）| `gaming`（游戏与加速）| `parenting`（母婴与亲子）| `finance`（金融与理财）。
- `isFree`：如果该应用基础功能免费、**没有公开的会员订阅**，填 `true`，`plans` 填 `[]`，在 `freeNote` 写清楚（如“基础功能免费，暂无公开会员套餐，具体以 App 内为准”）。如果既有免费也有付费方案，`isFree: false`。
- `officialUrl`：官网或会员页；`appStoreUrl`：中国区 App Store 页面（可留 null）。
- `tags`：最多 3 个短标签。
- `highlights`：最多 3 条，必须来自官方介绍/权益说明，不要自创。
- `sources`：至少 1 条，含 url、title、type（`official` / `appstore` / `news` / `other`）、accessedAt。所有 `plans[].sourceUrl` 必须是这里的 URL 之一（或直接可访问的官方价格页）。
- `changes`：只记录**已核实的**价格变动或限时优惠，可为空数组 `[]`。没有就留空，不要编造。
- `confidence`：`high`（今天在官方价格页/官方 App Store 内购列表直接看到）| `medium`（官方页面可访问但价格来自结算页/官方活动海报/权威媒体，日期接近）| `low`（存在不确定性，需在 notes 说明）。
- `lastChecked`：实际查看来源的日期，统一 `2026-12-15`（如来源日期更早，请同时在 sources/notes 说明）。

## Plan

```json
{
  "id": "iqiyi-gold-auto-month",
  "name": "黄金VIP 连续包月",
  "tier": "黄金VIP",
  "cycle": "month",
  "price": 25,
  "listPrice": 30,
  "autoRenew": true,
  "devices": "手机 / 平板 / 电脑",
  "kind": "personal",
  "audience": "个人",
  "requires": null,
  "familyMembers": null,
  "note": "到期自动续费；不含 TV 端。",
  "badge": null,
  "recommended": false,
  "sourceUrl": "https://www.iqiyi.com/vip",
  "lastChecked": "2026-12-15",
  "confidence": "high",
  "history": [
    { "date": "2026-12-15", "price": 25, "note": "当前售价", "sourceUrl": "https://www.iqiyi.com/vip" }
  ]
}
```

### 字段说明

- `id`：`{serviceId}-{简短英文 slug}`，全局唯一。
- `name`：完整方案名，必须写清楚计费方式（如“连续包月”“月卡”“连续包年”“年卡”“学生月卡”“TV 版年卡”）。
- `tier`：档位名（如黄金VIP、白金VIP、大会员、黑胶VIP、SVIP、超级会员）；没有就填 `null` 或 `"标准"`。
- `cycle`：`month` | `quarter` | `year`。**只收录周期性订阅**；一次性积分包/单次购买不要放进 plans，可写入 `priceNote`。
- `price`：当前实际售价（CNY，数字）。有活动价时填活动价，并在 `badge`/`note` 说明；同时把非活动标准价填入 `listPrice`。如果没有可靠原价，`listPrice` 填 `null`。
- `autoRenew`：是否连续订阅/自动续费。连续包月/包季/包年填 `true`；月卡/季卡/年卡填 `false`。
- `devices`：可用设备/权益范围，例如“手机 / 平板 / 电脑”“手机 / 平板 / 电脑 / TV”“仅手机”。不确定就写“以官方说明为准”。
- `kind`：订阅类型，必需，取值之一：
  - `personal` 个人常规订阅（连续包月/包季/包年、月卡/季卡/年卡等）
  - `student` 学生/校园优惠（需学生认证）
  - `family` 家庭/亲情/多人共享
  - `tv` TV/大屏端专享或含 TV 端的大屏方案
  - `bundle` 联合会员/权益包（如视频+音乐、电商+视频等）
  - `promo` 独立售卖的新人/首月/限时特惠 SKU（仅当它是独立可购买的方案时）
  - `other` 其他（如企业版、单次体验卡等）
- `audience`：适用人群简述，如“个人”“学生（需认证）”“家庭共享（最多 5 人）”“TV 用户”“新用户”；没有就写“个人”。
- `requires`：购买/使用门槛，如“学生认证”“仅限新用户”“需下载电视端”；没有填 `null`。
- `familyMembers`：家庭/共享方案最多人数（数字）；没有填 `null`。
- `badge`：最多 8 字的短标签（如“年付最省”“限时优惠”“含TV”）；不确定填 `null`。不要用 badge 重复价格。
- `recommended`：每个有付费方案的应用，把最具性价比/最常买的方案标为 `true`（通常为连续包年或入门连续包月）；其余为 `false`。
- `note`：注意事项（自动续费、首月优惠、设备限制、学生认证等）；没有填 `""`。
- `history`：可选。如果有**可核实**的历史价格点，添加 `{date, price, note, sourceUrl}`；至少包含当前点。没有历史就只放当前点。不要编造日期或价格。
- `confidence` 同上。

## 方案收录口径（重点，数据要全）

**总体要求：每个应用尽量收录 3–8 个不同订阅方案；不遗漏常见档位，也不要把同一种方案换个名字重复凑数。** 重点把以下“不同订阅形态”收全（该应用有就收，没有不强求）：
- 计费周期：连续包月、连续包季、连续包年/年卡、季卡、月卡（连续与单次分别列）
- 档位：基础/黄金/白金/星钻、普通会员/超级会员/SVIP、豪华绿钻/黑胶VIP 等
- 学生/校园优惠（`kind: "student"`）
- 家庭/亲情/多账号共享（`kind: "family"`，写清人数）
- TV/大屏端专享或含 TV 端方案（`kind: "tv"`，如银河奇异果、云视听极光、酷喵、芒果TV电视版、咪咕TV）
- 联合会员/权益包（`kind: "bundle"`，仅当官方单卖且价格可核实；如京东PLUS+视频、88VIP 等）
- 新人/首月优惠：通常作为对应方案的 `note`/`badge`，不单列；只有官方作为独立 SKU 售卖时才列为 `promo`
- 同一应用不同渠道（官网/App Store 内购）价格不同时，另列一个 plan 并在 `note` 标明渠道；无差异则不必重复。

1. **视频会员**：至少覆盖主流档位，例如：
   - 黄金VIP/普通VIP（手机+平板+电脑）的连续包月、连续包季、连续包年（或年卡）
   - 含 TV 端档位（如白金VIP、电视版、酷喵、云视听极光、芒果TV TV版）至少 1 个方案（如果官方在售）
   - 学生优惠如有公开价格可加 1 个
   每个应用收录 3–6 个方案，不要漏掉最常买的档位。
2. **音乐/音频**：连续包月、季/年卡；区分 VIP 档位（如豪华绿钻、黑胶VIP、SVIP）。
3. **AI**：
   - 只收录周期性会员/订阅；一次性积分包不要作为 plan，写入 `priceNote`。
   - 如果应用完全免费或没有公开售价，设置 `isFree: true` 并说明。不要为了凑数编造价格。
   - 对海外版与国内版不同价的产品，只记录**国内版**（CNY）。如果国内版按美元/其他货币计价，请换算为人民币同时在 note 标明原币种与汇率（当前按 1 USD ≈ 7.2 CNY，仅作参考）。
4. **网盘/工具**：区分普通会员/超级会员/SVIP；注明多端、下载速度、空间等差异只在 `note` 简短说明。
5. **生活电商**：如京东PLUS、淘宝88VIP、美团神会员、饿了么超级吃货卡、携程超级会员；注意连续包月/年卡、是否自动续费、联合权益。价格以官方购买页为准。
6. **价格处理**：
   - 不要用“首月体验价”作为常规售价；如果首月价存在，填入 `note`，`price` 用续费价或常规价。
   - 分清“连续包月（自动续费，约¥X/月）”与“月卡（非自动续费）”。连续包月续费价与首月优惠价不同时，以续费价为准，在 note 写首月价。
   - 如果官方同时展示活动价和原价，`price` = 当前活动价，`listPrice` = 原价，`badge` 写“限时优惠”等，并记录 `changes`。
   - 如果价格带小数（如 19.9），保留一位小数。若为“¥25/月”则填 25。

## 质量要求

- 每个应用至少 1 条可访问的官方来源链接（优先 `official`）。
- 遇到反爬/动态渲染/需要登录无法读取价格时，使用 App Store 官方页面内购列表、官方活动海报/公众号文章、权威媒体近期报道等；在 notes 标注证据强度，`confidence` 降级。
- 不要把旧闻价格当作当前价格。来源日期早于 2026-11 的，需找更新的来源，或明确标注“可能已过期”。
- 写文件前检查 JSON 合法性（UTF-8、无注释、无尾随逗号）。
- 完成后返回：覆盖的应用清单、每个应用方案数、哪些价格未核实、主要来源类型、需要主代理注意的坑。
- 只写自己任务指定的 JSON 与 notes 文件，不要改项目其他文件。
