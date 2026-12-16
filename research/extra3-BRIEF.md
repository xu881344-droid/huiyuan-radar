# 会员雷达 · 第三轮品类扩充调研简报（extra3）

> 生成时间：2026-12-16 23:20（Asia/Shanghai）。目标：从 109 应用 / 584 方案 / 7 类，扩充到约 **220–260 个应用 / 1000+ 方案 / 16 个品类**，尽量囊括中国应用市场中真正有付费会员/订阅体系的应用。
> 本文是各调研子任务的共同规范；与 `research/SCHEMA.md` 冲突时，**以本文为准**（尤其是新品类 ID、目标清单和 App Store ID 要求）。

## 1. 范围（“基本囊括”的口径，务必如实）

**纳入：**
- 中国大陆应用市场（以中国区 App Store 可下载为主，兼容仅官网/微信小程序售卖会员但公开标价的 App）。
- 有**周期性付费会员/订阅**（连续包月/包季/包年、月卡/季卡/年卡、学生/家庭/TV/联合会员、付费权益卡等），且价格可从**公开渠道**核验（官方价格页、官方 App Store 内购列表、官方活动页/公告；权威媒体仅作补充）。
- 主流 + 长尾都收：不只看 Top 榜，也包括垂直赛道（漫画、婚恋、游戏加速、云游戏、母婴、问诊、冥想、投顾、酒店/租车等）里真正卖会员的 App。

**不纳入（写进 notes 的 candidateGaps 即可，不要硬凑）：**
- 只有一次性购买/积分包/课程包/单次付费，没有周期性会员或订阅的；
- 游戏内虚拟道具、皮肤、抽卡、战令/通行证、单局付费等（**游戏类只收加速器、云游戏等有会员订阅的 App**）；
- 仅企业/机构版、需要资质审批、无公开价格；银行/支付积分体系（非付费会员）；
- 成人/赌博/擦边/贷款/虚拟货币等高风险或不合规业务；已下架/停运/纯海外版；
- 价格需登录后才可见且找不到公开依据的（宁缺毋滥；如确信有会员但价格不可核验，写入 gaps 并标注原因）。

**价格可核验的优先级**：① 中国区 App Store 内购/订阅 API（首选，能拿到多档价格/周期，sourceUrl 用 `https://apps.apple.com/cn/app/id<appId>`）；② 官方会员价格页/官方购买页；③ 官方活动公告/官方商城；④ 权威媒体（降级 medium/low 并在 notes 说明）。价格以 **2026-12-16** 为准。

## 2. 最终 16 个品类（新调研必须使用以下 category ID）

| ID | 标签 | fullLabel | 说明 |
|---|---|---|---|
| ai | AI | AI 助手与创作 | AI 助手、AI 搜索、AI 陪伴、AI 写作/绘图/视频 |
| video | 视频 | 视频与直播 | 长视频、短视频、直播、电视端 |
| sports | 体育 | 体育与赛事 | 体育直播/资讯/社区/赛事会员（不含博彩） |
| music | 音乐 | 音乐与音频 | 音乐、听书、播客、K 歌 |
| reading | 阅读 | 阅读与社区 | 网文、出版、漫画、内容社区 |
| tools | 工具 | 网盘与办公 | 网盘、云存储、办公、效率、扫描、会议 |
| design | 设计 | 设计与剪辑 | 剪辑、修图、设计、排版、H5 |
| growth | 学习 | 学习与考试 | 语言、K12、考研公考、职业教育、知识付费 |
| health | 健康 | 健康与医疗 | 健身、冥想、睡眠、女性健康、问诊、健康管理 |
| life | 生活 | 生活与美食 | 外卖、生鲜、餐饮、本地生活、票务 |
| shopping | 电商 | 电商与购物 | 综合电商、会员店、跨境、社区团购 |
| travel | 出行 | 出行与旅行 | 打车、租车、机票酒店、旅行、住宿会员 |
| social | 社交 | 社交与婚恋 | 陌生人社交、婚恋、兴趣社区 |
| gaming | 游戏 | 游戏与加速 | 游戏加速器、云游戏（不含游戏内购） |
| parenting | 母婴 | 母婴与亲子 | 备孕/孕期/育儿、亲子内容、儿童启蒙 |
| finance | 金融 | 金融与理财 | 行情/Level-2、投顾、财经会员（不含银行积分） |

> 已有 109 个应用的分类迁移由主代理统一完成：视频→sports 移出爱奇艺体育/腾讯体育；工具→design 移出剪映/快影/Canva可画/稿定设计/醒图/美图秀秀；学习健康→health 移出 Keep/薄荷健康；生活→shopping 移出京东PLUS/淘宝88VIP/唯品会/拼多多/苏宁易购/网易严选/山姆会员商店；生活→travel 移出携程/飞猪/同程/滴滴/高德/哈啰。**你们新调研的应用直接按上表 16 类填写。**

## 3. 已有 109 个应用（禁止重复收录；括号内为迁移后分类仅供参考）

- doubao · 豆包（ai）
- kimi · Kimi（ai）
- tongyi · 千问（ai）
- qingyan · 智谱清言（ai）
- jimeng · 即梦AI（ai）
- kling · 可灵AI（ai）
- hailuo · 海螺AI（ai）
- wenxin · 文心（ai）
- yuanbao · 腾讯元宝（ai）
- deepseek · DeepSeek（ai）
- xunfei · 讯飞星火（ai）
- metaso · 秘塔AI搜索（ai）
- xunfei-tingjian · 讯飞听见（ai）
- iqiyi · 爱奇艺（video）
- tencent-video · 腾讯视频（video）
- bilibili · 哔哩哔哩（video）
- youku · 优酷（video）
- mango-tv · 芒果TV（video）
- migu-video · 咪咕视频（video）
- iqiyi-sports · 爱奇艺体育（video）
- tencent-sports · 腾讯体育（video）
- sohu-video · 搜狐视频（video）
- yangshipin · 央视频（video）
- le-video · 乐视视频（video）
- pptv · PP视频（video）
- douyu · 斗鱼直播（video）
- huya · 虎牙直播（video）
- qqmusic · QQ音乐（music）
- netease-music · 网易云音乐（music）
- kugou · 酷狗音乐（music）
- ximalaya · 喜马拉雅（music）
- kuwo · 酷我音乐（music）
- qingting · 蜻蜓FM（music）
- qishui · 汽水音乐（music）
- fanqie-changting · 番茄畅听（music）
- lazy-audio · 懒人听书（music）
- migu-music · 咪咕音乐（music）
- weread · 微信读书（reading）
- zhihu · 知乎（reading）
- weibo · 微博（reading）
- dedao · 得到（reading）
- fanqie-novel · 番茄小说（reading）
- qidian · 起点读书（reading）
- jinjiang · 晋江文学城（reading）
- fanshu · 帆书（reading）
- qimao · 七猫免费小说（reading）
- qq-read · QQ阅读（reading）
- zhangyue · 掌阅（reading）
- douban-read · 豆瓣阅读（reading）
- baidu-netdisk · 百度网盘（tools）
- wps · WPS Office（tools）
- quark · 夸克（tools）
- aliyun-drive · 阿里云盘（tools）
- jianying · 剪映（tools）
- xunlei · 迅雷（tools）
- baidu-wenku · 百度文库（tools）
- tencent-docs · 腾讯文档（tools）
- camscanner · 扫描全能王（tools）
- canva-cn · Canva可画（tools）
- xingtu · 醒图（tools）
- meitu · 美图秀秀（tools）
- 115 · 115网盘（tools）
- tianyi-cloud · 天翼云盘（tools）
- weiyun · 腾讯微云（tools）
- nutstore · 坚果云（tools）
- feishu · 飞书（tools）
- dingtalk · 钉钉（tools）
- tencent-meeting · 腾讯会议（tools）
- yinxiang · 印象笔记（tools）
- ticktick · 滴答清单（tools）
- shimo · 石墨文档（tools）
- gaoding · 稿定设计（tools）
- kuaiying · 快影（tools）
- youdao · 网易有道词典（growth）
- baicizhan · 百词斩（growth）
- shanbay · 扇贝单词（growth）
- liulishuo · 流利说英语（growth）
- keep · Keep（growth）
- bohe · 薄荷健康（growth）
- fenbi · 粉笔（growth）
- huatu · 华图在线（growth）
- offcn · 中公教育（growth）
- study163 · 网易云课堂（growth）
- icourse163 · 中国大学MOOC（growth）
- daily-english · 每日英语听力（growth）
- eudic · 欧路词典（growth）
- zuoyebang · 作业帮（growth）
- jd-plus · 京东PLUS（life）
- taobao-88vip · 淘宝88VIP（life）
- meituan · 美团神会员（life）
- eleme · 饿了么超级吃货卡（life）
- ctrip · 携程超级会员（life）
- vipshop · 唯品会（life）
- pdd · 拼多多（life）
- hema · 盒马（life）
- dingdong · 叮咚买菜（life）
- tongcheng · 同程旅行（life）
- fliggy · 飞猪（life）
- sam · 山姆会员商店（life）
- suning · 苏宁易购（life）
- kfc · 肯德基（life）
- mcd · 麦当劳（life）
- luckin · 瑞幸咖啡（life）
- didi · 滴滴出行（life）
- amap · 高德地图（life）
- hello · 哈啰（life）
- yanxuan · 网易严选（life）
- pupu · 朴朴超市（life）
- xiaoxiang · 小象超市（life）

> 若候选 App 的会员其实已包含在以上 App 里（如“腾讯体育会员”已在腾讯体育，“咪咕视频”已有），请勿拆成新 App；直接跳过或记入 gaps。
> 同一公司不同独立 App（如“京东健康”“京东读书”与“京东PLUS”）是不同应用，可分别收录，但会员体系必须独立、价格可核验。

## 4. 输出文件与 schema

每个子任务只写两个文件（不要改其他项目文件）：
- `research/extra3-<batch>.json`：结构同 `research/extra2-*.json` 与 `research/SCHEMA.md`：
  `{ "meta": { "researchedAt": "2026-12-16", "categories": [...], "notes": "..." }, "services": [ ... ] }`
- `research/extra3-<batch>-notes.md`：覆盖清单、每个 App 方案数、来源类型、未核实点、candidateGaps（考虑过但没纳入的 App + 原因）、给主代理的提醒。

**Service 必填：** `id`（全局唯一 slug，小写字母/数字/连字符，建议英文/拼音，且不与已有 ID 重复）、`name`、`englishName`、`developer`、`category`（上表 16 个 ID）、`subcategory`、`tagline`、`description`（2–3 句，来自官方介绍/公开资料，不夸大）、`officialUrl`、`officialPriceUrl`、`appStoreUrl`（**必须尽量填中国区 App Store 链接，带 id，例如 `https://apps.apple.com/cn/app/id123456789`；图标脚本要靠它查 App Store ID；没有 App Store 页的请在 notes 说明**）、`tags`（≤3）、`highlights`（≤3，官方权益）、`isFree: false`、`freeNote: null`、`priceNote`、`plans`（3–6 个；确实只有 1–2 个可核验方案就如实少写）、`sources`（至少 1 条官方，含 url/title/type/accessedAt）、`changes`（无则 []）、`lastChecked: "2026-12-16"`、`confidence`。

**Plan 必填：** `id`（`{serviceId}-{slug}`，全局唯一）、`name`（写清计费方式，如“连续包月”“年卡”“学生月卡”）、`tier`、`cycle`（month/quarter/year）、`price`（当前常规价/续费价；**不要用首月体验价当 price**；首月价写 note）、`listPrice`（有可靠划线价才填，否则 null）、`autoRenew`（连续订阅 true；单次卡 false）、`devices`、`kind`（personal/student/family/tv/bundle/promo/other）、`audience`、`requires`、`familyMembers`、`note`、`badge`（≤8 字或 null）、`recommended`（每 App 1 个 true）、`sourceUrl`（必须与 sources 中某条一致；App Store 内购就填 App Store 链接）、`lastChecked: "2026-12-16"`、`confidence`、`history`（至少当前点）。**方案 ID 不要与已有方案冲突**；每个 App 必须有 1 个 `personal` 常规方案（如确实只有学生/联合等，可例外并在 note 说明）。

**推荐取价方法：**
- App Store 内购：`GET https://apps.apple.com/api/apps/v1/catalog/cn/apps/{appStoreId}?platform=web&views=categorizations%2Ctop-in-app-purchasables&l=zh-Hans-CN`，分页取 `next`；items 在 `data[].views['top-in-app-purchasables']`，含 name、offers[0].priceFormatted/recurringSubscriptionPeriod、isSubscription、offerName。可写 Node 脚本抓取；已有 `live-data/cache/appstore/<id>.json` 可作参考格式。
- 官网/小程序价格：web_fetch/web_search 官方页面；必须给出可访问 URL，价格与日期要一致。
- **不要编造价格/原价/历史价**；不确定的标 medium/low 并在 notes 列出；宁缺毋滥，但每个 App 要尽量覆盖常见档位（连续包月/包年、月/年卡、学生/家庭/TV/联合如有）。

## 5. 各子任务（8 组，每组目标 14–20 个新 App，优先可核验）

| 批次文件 | 负责品类 | 建议候选（自行核验是否有付费会员；可增补，不要与其他批次重复） |
|---|---|---|
| extra3-video-sports | video, sports | 短视频/直播：西瓜视频、AcFun、风行视频、1905电影网、网易CC直播、抖音/快手（仅当有公开付费会员）；体育：咪咕体育、PP体育、懂球帝、虎扑、雷速体育、球探体育、直播吧、央视体育/新爱体育（仅当有付费会员）。目标 14–16。 |
| extra3-music-reading | music, reading | 音频：猫耳FM、荔枝、全民K歌、唱吧、云听、微信听书、波点音乐、酷狗唱唱、十点读书、小宇宙（无付费则 gaps）；阅读/漫画/社区：快看漫画、哔哩哔哩漫画、腾讯动漫、书旗小说、连尚读书、京东读书、咪咕阅读、当当云阅读、百度贴吧。目标 16–18。 |
| extra3-tools-design | tools, design | 网盘/办公：UC网盘、华为云空间、小米云服务、联想乐云、金山文档、有道云笔记、为知笔记、幕布、ProcessOn、亿图图示；设计/剪辑：必剪、轻颜相机、无他相机、B612咔叽、黄油相机、美篇、美图设计室、创客贴、图怪兽、易企秀、MAKA、秀米、135编辑器。目标 16–18。 |
| extra3-study-parenting | growth, parenting | 学习：猿辅导、小猿搜题、小猿口算、学而思、高途、新东方在线、洋葱学园、洪恩识字、少年得到、混沌学园、凯叔讲故事（如归 parenting 则放 parenting）；母婴亲子：宝宝树孕育、亲宝宝、育学园、妈妈网、年糕妈妈、小伴龙、儿歌多多、叽里呱啦、伴鱼绘本、宝宝巴士、贝瓦儿歌、小步在家早教。目标 16–18。 |
| extra3-health | health | 咕咚、悦跑圈、华为运动健康、小米运动健康、平安好医生、微医、丁香医生、京东健康、好大夫在线、春雨医生、美柚、大姨妈、潮汐、Now冥想、小睡眠、蜗牛睡眠、糖豆。目标 14–16。 |
| extra3-ai-finance | ai, finance | AI：星野、猫箱、天工AI、纳米AI搜索、跃问、讯飞智文、百度橙篇、堆友、无界AI、筑梦岛、捏Ta、通义万相/通义（如为独立会员）；金融：同花顺、东方财富、雪球、腾讯自选股、新浪财经、益盟操盘手、指南针、九方智投、经传多赢。目标 14–18。 |
| extra3-shopping-travel | shopping, travel | 电商：得物、考拉海购、天猫国际、1688、抖音商城、快手小店、本来生活、美团优选、多多买菜、淘特、开市客Costco、大润发/永辉/物美（有付费会员才收）；出行：去哪儿、马蜂窝、途牛、T3出行、曹操出行、享道出行、首汽约车、神州租车、一嗨租车、航旅纵横、华住会、锦江荟、首旅如家、亚朵。目标 16–20。 |
| extra3-social-gaming | social, gaming | 社交/婚恋：Soul、陌陌、探探、世纪佳缘、珍爱网、百合网、伊对、爱聊、他趣、积目、青藤之恋、牵手、小红书（仅当有付费会员）；游戏：网易UU加速器、迅游加速器、腾讯加速器、雷神加速器、biubiu加速器、腾讯START云游戏、网易云游戏、咪咕快游、菜鸡云游戏、达龙云电脑、海马云。目标 15–18。 |

**重要：** 每个 App 先确认“是否有公开、周期性的付费会员/订阅”；没有就跳过并写进 notes 的 candidateGaps。不要为达到数量加入无效 App/free-only。建议按优先级：主流/高知名度 → 长尾垂直 → 价格容易核验（App Store 内购）。每组至少覆盖 2–3 个长尾垂类。

## 6. 交付检查

- JSON 必须合法（UTF-8，无注释/尾随逗号），每个 service 的 id/计划 id 全局唯一；不与已有 109 个 ID、其他批次重复（不确定就检查 `src/data/catalog.json` 与 `research/extra3-*.json`）。
- 每个 plan 的 sourceUrl 在 sources 中；每个 service 有 appStoreUrl（或 notes 说明为何没有）；无编造价格；首月价不冒充当期价。
- 完成后返回：应用数/方案数、分批清单、未核实与跳过清单、新发现的高价值 App、需要主代理注意的问题。
