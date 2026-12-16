import {
  Baby,
  BookOpen,
  CircleDollarSign,
  Clapperboard,
  Cloud,
  Gamepad2,
  GraduationCap,
  Heart,
  HeartPulse,
  LayoutGrid,
  LineChart,
  Music2,
  Package,
  Palette,
  Plane,
  Scale,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Trophy,
  Tv,
  UserRound,
  UsersRound,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import type { CategoryId, PlanKind } from '../lib/types';

export interface CategoryMeta {
  id: CategoryId | 'all';
  label: string;
  fullLabel: string;
  icon: LucideIcon;
  color: string;
  soft: string;
  description: string;
  searchTerms: string[];
}

export const CATEGORY_ORDER: CategoryId[] = [
  'ai',
  'video',
  'sports',
  'music',
  'reading',
  'tools',
  'design',
  'growth',
  'health',
  'life',
  'shopping',
  'travel',
  'social',
  'gaming',
  'parenting',
  'finance',
];

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'all',
    label: '全部',
    fullLabel: '全部应用',
    icon: LayoutGrid,
    color: '#0D2438',
    soft: '#E8F3FB',
    description: '全部国产应用',
    searchTerms: [],
  },
  {
    id: 'ai',
    label: 'AI',
    fullLabel: 'AI 助手与创作',
    icon: Sparkles,
    color: '#5A57FF',
    soft: '#EEEDFF',
    description: '国产 AI 助手与 AI 创作工具',
    searchTerms: ['ai', '人工智能', '大模型', '助手', '创作'],
  },
  {
    id: 'video',
    label: '视频',
    fullLabel: '视频与直播',
    icon: Clapperboard,
    color: '#F05A32',
    soft: '#FFF0EA',
    description: '长视频、短视频、直播与电视端会员',
    searchTerms: ['视频', '剧', '综艺', '影视', '直播', '短视频'],
  },
  {
    id: 'sports',
    label: '体育',
    fullLabel: '体育与赛事',
    icon: Trophy,
    color: '#DC2626',
    soft: '#FDECEC',
    description: '体育直播、赛事会员与体育社区',
    searchTerms: ['体育', '赛事', '足球', '篮球', 'NBA', '英超', '欧冠'],
  },
  {
    id: 'music',
    label: '音乐',
    fullLabel: '音乐与音频',
    icon: Music2,
    color: '#0E9F7D',
    soft: '#E6F8F2',
    description: '音乐、听书与播客会员',
    searchTerms: ['音乐', '音频', '听书', '播客', '电台'],
  },
  {
    id: 'reading',
    label: '阅读',
    fullLabel: '阅读与社区',
    icon: BookOpen,
    color: '#B2741B',
    soft: '#FBF3E4',
    description: '网文、出版书与内容社区',
    searchTerms: ['阅读', '小说', '电子书', '社区', '听书'],
  },
  {
    id: 'tools',
    label: '工具',
    fullLabel: '网盘与工具',
    icon: Cloud,
    color: '#0D8CE8',
    soft: '#E3F4FF',
    description: '网盘、办公、设计与效率工具',
    searchTerms: ['工具', '网盘', '办公', '设计', '效率', '存储'],
  },
  {
    id: 'design',
    label: '设计',
    fullLabel: '设计与剪辑',
    icon: Palette,
    color: '#C026D3',
    soft: '#FBEFFB',
    description: '视频剪辑、修图、平面设计与排版工具',
    searchTerms: ['设计', '剪辑', '修图', '作图', '海报', '排版', 'H5'],
  },
  {
    id: 'growth',
    label: '学习',
    fullLabel: '学习与考试',
    icon: GraduationCap,
    color: '#7C4DE0',
    soft: '#F3EEFF',
    description: '语言、K12、考研公考、职业教育与知识付费',
    searchTerms: ['学习', '教育', '英语', '单词', '考试', '考研', '公考', 'K12', '课程'],
  },
  {
    id: 'health',
    label: '健康',
    fullLabel: '健康与医疗',
    icon: HeartPulse,
    color: '#059669',
    soft: '#E6F9F0',
    description: '健身、冥想、睡眠、女性健康与在线问诊会员',
    searchTerms: ['健康', '运动', '健身', '医疗', '问诊', '医生', '冥想', '睡眠', '减脂'],
  },
  {
    id: 'life',
    label: '生活',
    fullLabel: '生活与美食',
    icon: ShoppingBag,
    color: '#D43F85',
    soft: '#FDECF4',
    description: '外卖、生鲜、餐饮与本地生活会员',
    searchTerms: ['生活', '外卖', '买菜', '餐饮', '咖啡', '本地生活'],
  },
  {
    id: 'shopping',
    label: '电商',
    fullLabel: '电商与购物',
    icon: ShoppingCart,
    color: '#E11D48',
    soft: '#FFE9ED',
    description: '综合电商、会员店、跨境与社区团购付费会员',
    searchTerms: ['电商', '购物', '会员店', '跨境', '团购', '超市'],
  },
  {
    id: 'travel',
    label: '出行',
    fullLabel: '出行与旅行',
    icon: Plane,
    color: '#0891B2',
    soft: '#E0F7FC',
    description: '打车、租车、机票酒店与旅行住宿会员',
    searchTerms: ['出行', '旅行', '打车', '租车', '酒店', '机票', '民宿'],
  },
  {
    id: 'social',
    label: '社交',
    fullLabel: '社交与婚恋',
    icon: Heart,
    color: '#A855F7',
    soft: '#F5EEFF',
    description: '陌生人社交、兴趣社区与婚恋会员',
    searchTerms: ['社交', '婚恋', '交友', '相亲', '聊天', '约会'],
  },
  {
    id: 'gaming',
    label: '游戏',
    fullLabel: '游戏与加速',
    icon: Gamepad2,
    color: '#4F46E5',
    soft: '#EEF0FF',
    description: '游戏加速器与云游戏会员（不含游戏内购）',
    searchTerms: ['游戏', '加速器', '云游戏', '主机', '联机'],
  },
  {
    id: 'parenting',
    label: '母婴',
    fullLabel: '母婴与亲子',
    icon: Baby,
    color: '#EA580C',
    soft: '#FFF1E8',
    description: '备孕、孕期、育儿与儿童启蒙会员',
    searchTerms: ['母婴', '亲子', '育儿', '宝宝', '早教', '绘本', '儿歌'],
  },
  {
    id: 'finance',
    label: '金融',
    fullLabel: '金融与理财',
    icon: LineChart,
    color: '#15803D',
    soft: '#E8F7EC',
    description: '行情 Level-2、投顾与财经会员',
    searchTerms: ['金融', '理财', '股票', '行情', '投顾', '基金', 'Level-2'],
  },
];

export function getCategoryMeta(id?: string | null): CategoryMeta {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}

export const KIND_ORDER: PlanKind[] = ['personal', 'student', 'family', 'tv', 'bundle', 'promo', 'other'];

export interface KindMeta {
  id: PlanKind;
  label: string;
  fullLabel: string;
  icon: LucideIcon;
  color: string;
  soft: string;
  searchTerms: string[];
}

export const KIND_META: Record<PlanKind, KindMeta> = {
  personal: {
    id: 'personal',
    label: '个人',
    fullLabel: '个人订阅',
    icon: UserRound,
    color: '#0D2438',
    soft: '#E8F3FB',
    searchTerms: ['个人', '连续包月', '年卡', '月卡', '季卡'],
  },
  student: {
    id: 'student',
    label: '学生',
    fullLabel: '学生优惠',
    icon: GraduationCap,
    color: '#B45309',
    soft: '#FEF3E2',
    searchTerms: ['学生', '学生优惠', '学生认证', '校园', '教育优惠'],
  },
  family: {
    id: 'family',
    label: '家庭',
    fullLabel: '家庭共享',
    icon: UsersRound,
    color: '#0E7A5F',
    soft: '#E4F6EF',
    searchTerms: ['家庭', '亲情', '共享', '多人', '家庭卡'],
  },
  tv: {
    id: 'tv',
    label: 'TV',
    fullLabel: 'TV / 大屏',
    icon: Tv,
    color: '#5B4BD6',
    soft: '#EEECFF',
    searchTerms: ['tv', 'TV', '大屏', '电视', '含tv', '含TV', '客厅'],
  },
  bundle: {
    id: 'bundle',
    label: '联合',
    fullLabel: '联合会员',
    icon: Package,
    color: '#C0356B',
    soft: '#FDECF3',
    searchTerms: ['联合', '联合会员', '联名', '权益包', '组合'],
  },
  promo: {
    id: 'promo',
    label: '新人',
    fullLabel: '新人专享',
    icon: Sparkles,
    color: '#C2410C',
    soft: '#FFF0E7',
    searchTerms: ['新人', '首月', '体验', '限时', '特惠'],
  },
  other: {
    id: 'other',
    label: '其他',
    fullLabel: '其他方案',
    icon: CircleDollarSign,
    color: '#4A6880',
    soft: '#EAF4FB',
    searchTerms: ['其他'],
  },
};

export function getKindMeta(kind?: string | null): KindMeta {
  if (kind && kind in KIND_META) return KIND_META[kind as PlanKind];
  return KIND_META.personal;
}

export type CompareFilterId = 'standard' | PlanKind;

export interface CompareFilter {
  id: CompareFilterId;
  label: string;
  icon: LucideIcon;
  kinds: PlanKind[];
  hint: string;
}

export const COMPARE_FILTERS: CompareFilter[] = [
  {
    id: 'standard',
    label: '标准方案',
    icon: Scale,
    kinds: ['personal', 'tv'],
    hint: '默认比较个人与 TV 标准订阅，不含需认证或联合权益的方案',
  },
  { id: 'personal', label: '个人', icon: UserRound, kinds: ['personal'], hint: '个人常规订阅方案' },
  { id: 'student', label: '学生', icon: GraduationCap, kinds: ['student'], hint: '需要学生认证的优惠方案' },
  { id: 'family', label: '家庭', icon: UsersRound, kinds: ['family'], hint: '家庭 / 亲情共享方案' },
  { id: 'tv', label: 'TV', icon: Tv, kinds: ['tv'], hint: '含 TV 端或电视端专享方案' },
  { id: 'bundle', label: '联合', icon: Package, kinds: ['bundle'], hint: '联合会员与权益包' },
  { id: 'promo', label: '新人', icon: Sparkles, kinds: ['promo'], hint: '新人 / 首月 / 限时专享方案' },
  { id: 'other', label: '其他', icon: CircleDollarSign, kinds: ['other'], hint: '其他订阅形态' },
];

export function getCompareFilter(id?: string | null): CompareFilter {
  return COMPARE_FILTERS.find((f) => f.id === id) ?? COMPARE_FILTERS[0];
}

export const SEARCH_ALIASES: Record<string, string[]> = {
  bilibili: ['B站', 'b站', '大会员', '哔哩哔哩'],
  iqiyi: ['爱奇艺', '奇异果', '黄金VIP', '白金VIP'],
  'tencent-video': ['腾讯视频', '极光TV', '云视听极光', '腾讯VIP'],
  youku: ['优酷', '酷喵', '优酷VIP'],
  'mango-tv': ['芒果TV', '芒果', '芒果TV会员'],
  'migu-video': ['咪咕', '咪咕视频', '咪咕体育'],
  'qqmusic': ['QQ音乐', '绿钻', '豪华绿钻'],
  'netease-music': ['网易云', '网易云音乐', '黑胶', '黑胶VIP'],
  weread: ['微信读书', '无限卡'],
  'taobao-88vip': ['88VIP', '88vip', '淘宝88VIP', '淘宝会员'],
  'jd-plus': ['京东PLUS', '京东plus', 'PLUS会员', '京东会员'],
  'baidu-netdisk': ['百度网盘', '百度云', '超级会员'],
  quark: ['夸克', '夸克网盘', '夸克SVIP'],
  'aliyun-drive': ['阿里云盘', '阿里云', '阿里云盘SVIP'],
  wps: ['WPS', '金山办公', 'WPS会员', 'WPS超级会员'],
  jianying: ['剪映', '剪映会员', '剪映专业版'],
  wenxin: ['文心一言', '文心', '百度文心'],
  tongyi: ['通义', '通义千问', '千问'],
  yuanbao: ['腾讯元宝', '元宝'],
  kimi: ['Kimi', '月之暗面', 'Kimi会员'],
  doubao: ['豆包', '字节豆包'],
  qingyan: ['智谱清言', '智谱', '清言'],
  xunfei: ['讯飞星火', '星火', '讯飞'],
  deepseek: ['DeepSeek', '深度求索'],
  jimeng: ['即梦', '即梦AI', '即梦会员'],
  kling: ['可灵', '可灵AI', '可灵会员'],
  hailuo: ['海螺', '海螺AI', 'MiniMax'],
  'fanqie-novel': ['番茄小说', '番茄免费小说', '番茄'],
  fanshu: ['帆书', '樊登读书', '樊登'],
  'iqiyi-sports': ['爱奇艺体育', '爱奇艺体育会员', '体育会员'],
  'tencent-sports': ['腾讯体育', '腾讯体育VIP', '体育会员'],
  'sohu-video': ['搜狐视频', '搜狐会员'],
  qingting: ['蜻蜓', '蜻蜓FM'],
  kuwo: ['酷我', '酷我音乐'],
  pdd: ['拼多多', '省钱月卡'],
  vipshop: ['唯品会', '超级VIP', '唯品会VIP'],
  hema: ['盒马', '盒马X会员', 'X会员'],
  dingdong: ['叮咚', '叮咚买菜', '绿卡'],
  tongcheng: ['同程', '同程旅行', '黑鲸'],
  fliggy: ['飞猪', '飞猪F会员'],
  // 2026-12-16 扩充应用
  metaso: ['秘塔', '秘塔AI搜索'],
  'xunfei-tingjian': ['讯飞听见', '听见'],
  gaoding: ['稿定设计', '稿定'],
  kuaiying: ['快影'],
  yangshipin: ['央视频'],
  'le-video': ['乐视视频', '乐视'],
  pptv: ['PP视频', 'PPTV'],
  douyu: ['斗鱼', '斗鱼直播'],
  huya: ['虎牙', '虎牙直播'],
  qishui: ['汽水音乐', '汽水'],
  'fanqie-changting': ['番茄畅听'],
  'lazy-audio': ['懒人听书', '懒人'],
  'migu-music': ['咪咕音乐'],
  qimao: ['七猫', '七猫免费小说'],
  'qq-read': ['QQ阅读'],
  zhangyue: ['掌阅'],
  'douban-read': ['豆瓣阅读', '豆瓣'],
  '115': ['115', '115网盘'],
  'tianyi-cloud': ['天翼云盘', '天翼'],
  weiyun: ['腾讯微云', '微云'],
  nutstore: ['坚果云'],
  feishu: ['飞书'],
  dingtalk: ['钉钉'],
  'tencent-meeting': ['腾讯会议'],
  yinxiang: ['印象笔记'],
  ticktick: ['滴答清单', '滴答'],
  shimo: ['石墨文档', '石墨'],
  fenbi: ['粉笔'],
  huatu: ['华图', '华图在线'],
  offcn: ['中公', '中公教育'],
  study163: ['网易云课堂', '云课堂'],
  icourse163: ['中国大学MOOC', 'MOOC', '慕课'],
  'daily-english': ['每日英语听力'],
  'momo-word': ['墨墨背单词', '墨墨'],
  bubei: ['不背单词'],
  eudic: ['欧路词典', '欧路'],
  zuoyebang: ['作业帮'],
  sam: ['山姆', '山姆会员', '山姆会员商店'],
  suning: ['苏宁', '苏宁易购'],
  dewu: ['得物'],
  kfc: ['肯德基', 'KFC'],
  mcd: ['麦当劳', '金拱门'],
  luckin: ['瑞幸', '瑞幸咖啡'],
  didi: ['滴滴', '滴滴出行'],
  amap: ['高德', '高德地图'],
  hello: ['哈啰', '哈啰出行'],
  yanxuan: ['网易严选', '严选'],
  pupu: ['朴朴', '朴朴超市'],
  xiaoxiang: ['小象超市', '小象'],
};

export const HOT_SEARCHES = ['爱奇艺', '腾讯视频', '哔哩哔哩', '豆包', 'Kimi', '百度网盘', 'WPS', '京东PLUS', '学生'];

export const EMPTY_WATCH_SUGGESTIONS = ['iqiyi', 'tencent-video', 'bilibili', 'baidu-netdisk', 'wps', 'jimeng'];

export interface ComboPreset {
  id: string;
  name: string;
  tagline: string;
  services: string[];
}

export const COMBO_PRESETS: ComboPreset[] = [
  { id: 'chase', name: '追剧套装', tagline: '热剧与综艺', services: ['iqiyi', 'tencent-video', 'bilibili', 'mango-tv'] },
  { id: 'listen', name: '听歌阅读', tagline: '通勤与睡前', services: ['qqmusic', 'netease-music', 'weread'] },
  { id: 'tools', name: '网盘工具', tagline: '存储与办公', services: ['baidu-netdisk', 'wps', 'quark'] },
  { id: 'create', name: 'AI 创作', tagline: '图片与视频', services: ['jimeng', 'kling', 'jianying'] },
  { id: 'study', name: '学习考证', tagline: '公考与网课', services: ['fenbi', 'huatu', 'offcn', 'icourse163'] },
  { id: 'shopping', name: '购物会员', tagline: '电商与超市', services: ['jd-plus', 'taobao-88vip', 'sam', 'vipshop'] },
  { id: 'travel', name: '出行旅行', tagline: '打车与酒店', services: ['ctrip', 'fliggy', 'tongcheng', 'didi'] },
];

export const DATA_DISCLAIMER =
  '价格来自各应用官方会员页、官方 App Store 内购页及公开活动页，按日核验并标注来源。会员价格、权益与设备限制可能随活动调整，最终以官方结算页为准。';
