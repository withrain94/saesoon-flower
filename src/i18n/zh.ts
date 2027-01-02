import {
  BLACKBOARD_MAX_LENGTH,
  ORDER_CLOSE_HOUR,
  ORDER_OPEN_HOUR,
  RIBBON_MAX_LENGTH,
  SAME_DAY_LEAD_HOURS,
} from "@/data/reservationOptions";
import { businessInfo } from "@/data/shop";
import type { Messages } from "./ko";

/** 中文(简体) — 모양은 ko.ts와 같아야 한다 */

const hour12 = (hour: number) => (hour > 12 ? hour - 12 : hour);
const period = (hour: number) => (hour < 12 ? "上午" : "下午");
const weekdays = ["日", "一", "二", "三", "四", "五", "六"];

export const zh: Messages = {
  htmlLang: "zh-CN",

  format: {
    price: (price) => `${price.toLocaleString("zh-CN")}韩元`,
    priceShort: (price) => `${price / 10000}万韩元`,
    weekdays,
    dateShort: (month, day, weekday) => `${month}月${day}日(周${weekdays[weekday]})`,
    dateLong: (month, day, weekday) => `${month}月${day}日 星期${weekdays[weekday]}`,
    time: (hour) => `${period(hour)}${hour12(hour)}:00`,
    slotShort: (hour) => `${hour12(hour)}:00`,
    morning: "上午",
    afternoon: "下午",
    deadline: (dateLong, hour, minute) =>
      `${dateLong} ${period(hour)}${hour % 12 === 0 ? 12 : hour % 12}点${minute ? `${minute}分` : ""}`,
    itemName: (categoryName, priceLabel) => `${categoryName} ${priceLabel}`,
    unitName: (itemName, unitNo, quantity) => `${itemName} (${unitNo}/${quantity})`,
    listSeparator: "、",
  },

  common: {
    optional: "选填",
    close: "收起",
  },

  shop: {
    name: "Saesoon 全州革新城市店",
    tagline: "可预约、定制、无人自取的24小时无人花店。",
  },

  header: {
    siteLink: "介绍 ›",
    lookupLink: "查询预约",
    /** 손님 화면 "맨 위로" 버튼 (2027-01-03 사용자 요청) */
    scrollTop: "顶部",
    language: "语言",
  },

  hero: {
    title: (categoryNames) => `预约${categoryNames}`,
    imageAlt: "Saesoon 花束",
  },

  categories: {
    bouquet: { name: "花束", tagline: "亲手递送的礼物" },
    basket: { name: "花篮", tagline: "可摆放、久久欣赏的礼物" },
    orchid: {
      name: "蝴蝶兰",
      tagline: "两家见面礼·韩式包袱布礼物",
      popularNote: "2盆1套 · 两家各送一盆",
      notice: {
        summary: [
          "无法指定品种，每季到货的品种都不同。",
          "统一准备白色蝴蝶兰。",
          "包袱布（韩式包装布）颜色由包袱布艺术一级专家根据兰花挑选，并亲手包装。",
        ],
        full: [
          "!无法指定品种，敬请谅解!",
          "蝴蝶兰\n每一季到货的品种都不同，",
          "即使是同一种颜色，\n叶片的排列、花苞的数量和色调也会略有差异。",
          "所以我们\n不追求像工业品一样一模一样的花，\n而是希望送出\n只属于你们两人的独特蝴蝶兰。",
          "不过！颜色可以固定为白色。",
          "如果您选择\n像新娘一样清新端庄的\n白色蝴蝶兰，\n我们会用心准备最高品质的兰花。",
          "在 Saesoon，\n由花艺师兼\n持有包袱布艺术一级资格证的专家\n亲手包装鲜花。",
          "包袱布颜色会综合考虑\n- 白色蝴蝶兰的色调\n- 花梗的长度\n- 叶片的舒展程度\n等因素，\n每次都准备最相配的\n感性色彩包袱布。",
        ],
      },
    },
    doll: {
      name: "巧克力花束&玩偶花束",
      tagline: "吉伊卡哇玩偶花束和满满巧克力的花束套餐",
      popularNote: "吉伊卡哇玩偶花束 · 快乐河马·费列罗巧克力花束 · 也可以单独加购玩偶",
      notice: {
        summary: [
          "色调选“交给花店”时，我们会用角色推荐色或照片中的颜色包装。",
          "花材会因季节和到货情况与照片略有不同。",
          "想多加玩偶或巧克力，请在下方“加购巧克力·玩偶”中选择。",
        ],
        full: [
          "吉伊卡哇花束 — 各角色推荐颜色",
          "吉伊 — 粉色",
          "小八 — 浅粉色花 + 蓝色包装",
          "乌萨奇 — 黄色",
          "巧克力花束 — 在8万韩元的花束里插上商品名所写数量的巧克力。(Silva Pink 为 Silva Pink 玫瑰50朵 + 费列罗10个)",
          "想要其他颜色，请在申请表“想要的色调”中选择，或填写在“其他”里。",
        ],
      },
    },
    pot: {
      name: "盆栽",
      tagline: "长久陪伴的绿色礼物",
      popularNote: "蝴蝶兰盆栽 · 彩叶鹅掌柴 · 蝴蝶兰花篮",
      notice: {
        summary: [
          "植物是活的，叶形、花朵数量和大小可能与照片略有不同。",
          "蝴蝶兰花篮的篮子随机，设计可能与照片不同。",
          "可以附上缎带或留言卡。",
        ],
        full: [
          "养护说明",
          "彩叶鹅掌柴 — 放在明亮处，避免强烈直射阳光。表土干了再浇透水。",
          "蝴蝶兰 — 每周浇水一次。包装状态下轻轻拉开包装内侧少量浇水；拆开包装后浇透，让水苔充分湿润。",
          "蝴蝶兰放在半阴处，避免强烈阳光和空调直吹。花期一个多月，花谢后还会再开。",
          "蝴蝶兰花篮使用当天店里的篮子和包装纸，形状和颜色可能与照片不同。",
        ],
      },
    },
    xmastree: {
      name: "圣诞植物树",
      tagline: "12月28日前 · 节日植物礼物",
      popularNote: "南洋杉迷你圣诞树 · 金叶柏布袋 · 一品红",
      notice: {
        summary: [
          "仅限12月28日前取花/送达的预约。（12月29日起此菜单将消失）",
          "活体植物的形状、大小和叶色可能与照片略有不同。",
        ],
        full: [
          "从一棵小树开始的圣诞节！",
          "今年冬天，新笋花店为您准备了特别的圣诞植物礼物。",
          "鲜红的圣诞装饰、可爱的迷你树，还有系着圣诞老人腰带缎带的植物布袋！",
          "为了让小小的空间也充满圣诞气氛，我们从植物造型到花盆、装饰都用心挑选。",
        ],
      },
    },
  },

  products: {
    "bouquet-50000": {
      title: "[轻松送礼] 小巧但漂亮",
      points: ["小一点没关系，希望主要用漂亮的主花。", "想送一个不会让人有负担的尺寸。", "希望方便携带。"],
    },
    "bouquet-60000": {
      title: "TOP2) 最有花束感的花束",
      points: ["不用太大，但希望对方收到时会开心。", "想把纪念日美美地留在记忆里。", "请做成最百搭的尺寸。"],
    },
    "bouquet-70000": {
      title: "TOP5) 品质比尺寸重要",
      points: ["在基本尺寸的基础上多加一些漂亮的花。", "比起尺寸，更看重品质。", "希望不要太小。"],
    },
    "bouquet-80000": {
      title: "BEST) 再丰盈一点",
      points: ["想要丰盈饱满的感觉。", "希望对方收到时心情愉快。", "想比平时更用心。"],
    },
    "bouquet-90000": {
      title: "[纪念日] 漂亮又丰盈",
      points: ["想用漂亮的花做得丰盈一些。", "想多加一些主花。", "想送上满满一大束花。"],
    },
    "bouquet-100000": {
      title: "TOP3) 这是重要的日子",
      points: ["想在纪念日给对方感动。", "准备用来求婚。", "比起尺寸，请更注重品质。"],
    },
    "bouquet-150000": {
      title: "TOP4) 大型花束",
      points: ["希望是让人忍不住惊叹的尺寸。", "用漂亮的花，同时更有丰盈感。", "想尝试一次。"],
    },
    "bouquet-200000": {
      title: "[活动用] 超大型花束",
      points: ["请务必做得大大的。", "想要超大型花束。"],
    },
    "bouquet-300000": {
      title: "[高级] 满怀特别花束",
      points: [
        "用被誉为花中之最的婚礼用花制作的特别花束！（使用当季花材）",
        "当天可能因情况无法制作，建议提前预约。",
        "无论如何都想要又大又特别的花束。",
        "准备求婚。",
      ],
    },
    "basket-70000": {
      title: "[日常礼物] 基础款花篮",
      points: ["适合轻松送出的漂亮尺寸", "适合乔迁、小礼物和祝贺"],
    },
    "basket-80000": {
      title: "TOP3) 更丰盈的基础款花篮",
      points: ["把基础款花篮做得更丰盈，或换成特别的色调"],
    },
    "basket-100000": {
      title: "BEST) 活动款花篮",
      points: ["纪念日礼物、活动用的人气尺寸", "生日、恋人、父母礼物中最受欢迎的尺寸", "收到的人拍照也好看的比例"],
    },
    "basket-150000": {
      title: "TOP2) 更丰盈的活动款花篮",
      points: ["把活动款花篮做得更丰盈，或换成特别的色调", "最适合活动、展览、祝贺的丰盈度"],
    },
    "basket-200000": {
      title: "[活动用] 大型花篮",
      points: ["在活动现场、展览、开业典礼上很有存在感的尺寸", "远远就能吸引目光的风格"],
    },
    "basket-300000": {
      title: "[高级] 更丰盈的大型花篮",
      points: ["用本身就很大的篮子插得满满的", "花量明显比大型款更多", "拍照、活动用的震撼尺寸"],
    },
    "orchid-120000": {
      title: "两家见面礼 包袱布蝴蝶兰（2盆1套）",
      points: [
        "端庄的白色蝴蝶兰＋由设计师挑选象征新郎新娘的粉色、蓝色等包袱布颜色",
        "2盆1套，两家各送一盆",
        "免费配送至湖南阁、宫、古宫潭等全州见面餐厅",
        "双层包装，送出后也能保持包装并养护",
      ],
    },
    "doll-chiikawa": {
      title: "[粉色] 吉伊的粉色告白",
      name: "吉伊花束",
      points: [
        "让人心都融化的吉伊玩偶，藏在花丛之间。",
        "推荐包装：粉色 — 最适合害羞的吉伊。",
        "花会凋谢，玩偶却能一直留着，让礼物的回忆更长久。",
      ],
    },
    "doll-hachiware": {
      title: "[浅粉·蓝] 小八的天蓝应援",
      name: "小八花束",
      points: [
        "永远积极又温柔的小八，替你送上加油的心意。",
        "推荐：浅粉色花配蓝色包装 — 和小八的耳朵颜色一样。",
        "适合生日、考试合格、加油打气。",
      ],
    },
    "doll-usagi": {
      title: "[黄色] 乌萨奇的黄色“呜啦！”",
      name: "乌萨奇花束",
      points: [
        "古灵精怪的乌萨奇，一收到就让人笑出声。",
        "推荐包装：黄色 — 明亮又活泼。",
        "适合毕业、祝贺、转换心情。",
      ],
    },
    "doll-trio": {
      title: "[三人组] 吉伊卡哇三人组全员集合",
      name: "吉伊卡哇三人组花束",
      points: [
        "吉伊、小八、乌萨奇三个好朋友聚在同一束花里。",
        "粉丝看了会尖叫的颜值 — 非常适合拍照。",
        "生日或纪念日，把最爱的朋友们一次送出。",
      ],
    },
    "doll-hachiware-snack": {
      title: "[蓝] 小八，零食也带上了吗？",
      name: "小八零食花束",
      points: [
        "小八和健达开心河马、费列罗巧克力一起插在花间送出。",
        "推荐：蓝色包装配浅粉、天蓝色的花 — 和小八的颜色一样。",
        "鲜花零食一次送到 — 适合生日、加油打气、表达感谢。",
      ],
    },
    "doll-trio-celebrate": {
      title: "[丰盛·奶油黄] 三个都来祝贺啦",
      name: "吉伊卡哇三人组祝贺花束",
      points: [
        "比9万韩元的三人组花束加入更多鲜花，做得更丰盛。",
        "吉伊、小八、乌萨奇三个好朋友在黄色和奶油色的花间一起送上祝贺。",
        "推荐：奶油色包装配黄、白色的花 — 明亮又温暖。",
        "适合毕业、生日、考试合格等想隆重庆祝的日子。",
      ],
    },
    "doll-trio-graduation": {
      title: "[奶油·黄] 三个一起来祝贺毕业啦！",
      name: "吉伊卡哇三人组毕业花束",
      points: [
        "吉伊、小八、乌萨奇三个好朋友一起来祝贺毕业。",
        "奶油色包装配黄玫瑰、非洲菊、雏菊和康乃馨，系上黄色丝带。",
        "新芽毕业海报上的主打花束。",
      ],
    },
    "doll-choco-hippo15": {
      title: "[粉色] 快乐河马15个，甜蜜粉色花束",
      name: "快乐河马15个巧克力花束",
      points: [
        "在8万韩元的花束里插上15个健达快乐河马。",
        "粉色包装，可爱又甜蜜。",
        "适合生日、纪念日、告白。",
      ],
    },
    "doll-choco-hippo20": {
      title: "[黄色] 快乐河马20个，满满阳光花束",
      name: "快乐河马20个巧克力花束",
      points: [
        "在8万韩元的花束里满满插上20个健达快乐河马。",
        "黄色、蜜桃色调，明亮温暖。",
        "适合毕业、考试合格、加油打气。",
      ],
    },
    "doll-choco-ferrero10": {
      title: "[奶油色] 费列罗10个，柔和金色花束",
      name: "费列罗10个巧克力花束",
      points: [
        "在8万韩元的花束里插上10个费列罗。",
        "奶油色包装配黄、白色花，低调又高级。",
        "第一次送巧克力花束也很合适。",
      ],
    },
    "doll-choco-ferrero15": {
      title: "[黄色] 费列罗15个，闪闪金色花束",
      name: "费列罗15个巧克力花束",
      points: [
        "在8万韩元的花束里插上15个费列罗，金光闪闪。",
        "与黄色花朵相配，明亮又丰盈。",
        "适合毕业、升职、各种庆祝。",
      ],
    },
    "doll-choco-ferrero20": {
      title: "[丰盛] 费列罗20个，满满金色花束",
      name: "费列罗20个巧克力花束",
      points: [
        "在8万韩元的花束里插满20个费列罗。",
        "收到的瞬间就很吸睛的丰盛分量。",
        "适合特别的庆祝和活动。",
      ],
    },
    "doll-choco-silvapink": {
      title: "[高级] Silva Pink 玫瑰50朵 + 费列罗10个",
      name: "Silva Pink 玫瑰50朵费列罗花束",
      points: [
        "50朵蓬松的 Silva Pink 粉色玫瑰，再加上10个费列罗。",
        "满怀粉色，令人久久难忘。",
        "适合求婚、纪念日等特别的日子。",
      ],
    },
    "pot-schefflera": {
      title: "[明亮叶片] 彩叶鹅掌柴盆栽",
      name: "彩叶鹅掌柴盆栽",
      points: [
        "花语：幸运、真实",
        "黄绿色斑叶舒展开来，让空间明亮起来。好养，适合新手。",
        "推荐用途：开业、乔迁、升职祝贺，办公桌摆放",
      ],
    },
    "pot-orchid-pot-pink": {
      title: "[满满的幸福] 蝴蝶兰盆栽",
      name: "“满满的幸福”蝴蝶兰盆栽",
      points: [
        "花语：幸福像蝴蝶一样飞来",
        "花苞和花朵满满的粉色蝴蝶兰。",
        "尺寸：约直径30cm × 高65cm",
        "推荐用途：升职、就任、开业祝贺，适合长期摆放在办公室或店铺",
        "花色、花朵数量和花盆形状取决于当时到货的兰花。如想要指定颜色，请先咨询门店。",
      ],
    },
    "pot-orchid-pot-white": {
      title: "[感恩的心] 蝴蝶兰盆栽",
      name: "“感恩的心”蝴蝶兰盆栽",
      points: [
        "花语：幸福像蝴蝶一样飞来",
        "白色花瓣带紫色点缀的蝴蝶兰。",
        "尺寸：约直径20cm × 高60cm",
        "推荐用途：升职、就任、开业祝贺，送给想感谢的人",
        "花色、花朵数量和花盆形状取决于当时到货的兰花。如想要指定颜色，请先咨询门店。",
      ],
    },
    "pot-orchid-pot-classic": {
      title: "[辛苦了] 蝴蝶兰盆栽",
      name: "“辛苦了”蝴蝶兰盆栽",
      points: [
        "花语：幸福像蝴蝶一样飞来",
        "深粉色花朵搭配清新绿叶。",
        "尺寸：约直径20cm × 高55cm",
        "推荐用途：升职、调任、开业祝贺 — 感谢对方的付出",
        "花色、花朵数量和花盆形状取决于当时到货的兰花。如想要指定颜色，请先咨询门店。",
      ],
    },
    "pot-orchid-pink": {
      title: "[粉色] 蝴蝶兰花篮",
      name: "粉色蝴蝶兰花篮",
      points: [
        "花语：幸福飞来",
        "将艳丽的粉色蝴蝶兰装进藤编篮包装。",
        "推荐用途：生日、升职、开业祝贺，送父母或老师的感谢礼物",
        "篮子随机，设计可能与照片不同。",
      ],
    },
    "pot-orchid-white": {
      title: "[白色] 白天鹅蝴蝶兰花篮",
      name: "白天鹅蝴蝶兰花篮",
      points: [
        "花语：幸福飞来 — 白色蝴蝶兰还代表纯洁与尊敬。",
        "如天鹅般清雅的白色蝴蝶兰装进藤编篮，再用带提手的透明袋包装。",
        "推荐用途：升职、就任、开业祝贺，感谢礼物，乔迁",
        "篮子随机，设计可能与照片不同。",
      ],
    },
    "xmastree-araucaria": {
      title: "南洋杉迷你圣诞树",
      name: "南洋杉迷你圣诞树",
      points: [
        "层层分明的绿色枝叶，加上圣诞装饰。",
        "红色条纹的白色花盆，营造经典圣诞氛围。",
      ],
    },
    "xmastree-cypress": {
      title: "金叶柏布袋",
      name: "金叶柏布袋",
      points: [
        "清新的嫩绿叶子和淡淡的柠檬香！",
        "用圣诞老人腰带缎带可爱包装的圣诞植物礼物。",
      ],
    },
    "xmastree-poinsettia-mini": {
      title: "一品红 迷你（10~15cm）",
      name: "一品红 迷你",
      points: [
        "代表圣诞节的红色一品红，手掌大小的迷你款。",
        "绿色包装加上圣诞快乐插卡，适合轻松表达心意。",
      ],
    },
    "xmastree-poinsettia-gift": {
      title: "一品红 礼品款（15~20cm）",
      name: "一品红 礼品款",
      points: [
        "饱满的红色叶片让节日气氛满满。",
        "绿色包装配红色缎带和圣诞插卡的礼品尺寸。",
      ],
    },
  },

  events: {
    institutePromotion: {
      calendarLabel: "晋升式",
      shortTitle: (term) => `第${term}期晋升仪式`,
      title: (term) => `地方自治人才开发院 第${term}期晋升仪式`,
      highlights: [
        "来自全国各地的人员齐聚完州，很多人远道而来，因此花篮特别受欢迎。",
        "免费赠送晋升插牌（花束装饰牌）。",
        "取花时间为上午8点。",
      ],
      forEventYes: "是，晋升仪式用",
      forEventHint: "晋升仪式用花可免费附赠晋升插牌。",
      topperTitle: "🎓 晋升插牌（免费）",
      topperDescription: "请填写插牌上送花人（赠送方）的姓名或团队名称。留空的话，店家会联系您。",
    },
    instituteLongCourse: {
      calendarLabel: "结业式",
      shortTitle: () => "长期课程结业式",
      title: () => "地方自治人才开发院 长期课程结业式",
      highlights: [
        "免费赠送结业插牌。",
        "每个课程的插牌不同，请务必在申请表中填写结业课程。",
        "取花时间为上午8点。",
      ],
      forEventYes: "是，结业式用",
      forEventHint: "结业式用花可免费附赠结业插牌。",
      topperTitle: "🎓 结业插牌（免费）",
      topperDescription:
        "每个课程的插牌不同，请务必填写结业课程，并填写插牌上送花人（赠送方）的姓名或团队名称。",
    },
    pepero: {
      calendarLabel: "巧克力棒节",
      shortTitle: () => "巧克力棒节",
      title: () => "11月11日 巧克力棒节",
      highlights: [
        "可以在申请表中一起添加巧克力。",
        "会把鲜花和巧克力一起包装。",
        "热门时段可能会提前约满，请尽早预约。",
      ],
    },
    christmasEve: {
      calendarLabel: "平安夜",
      shortTitle: () => "平安夜",
      title: () => "12月24日 平安夜",
      highlights: [
        "为您准备充满年末氛围的花束·花篮。",
        "可以在申请表中一起添加巧克力。",
        "热门时段可能会提前约满，请尽早预约。",
      ],
    },
    christmas: {
      calendarLabel: "圣诞节",
      shortTitle: () => "圣诞节",
      title: () => "12月25日 圣诞节",
      highlights: [
        "为您准备充满年末氛围的花束·花篮。",
        "可以在申请表中一起添加巧克力。",
        "热门时段可能会提前约满，请尽早预约。",
      ],
    },
  },

  eventBanner: {
    ariaLabel: "特别日子预约指南",
    book: (categoryName) => `预约${categoryName}`,
    later: "之后的日程",
    bookShort: "预约",
    dateNote: (date) => `点击下方按钮，收花日期将设为${date}。`,
    notForEvent: "不是研修院典礼用的花吗？",
    otherDate: "预约其他日期",
    deadline: (deadline) => `请在${deadline}之前预约。`,
  },

  categoryEntry: {
    ariaLabel: "预约商品种类",
    title: "您想预约什么？",
    subtitle: "也可以把多种商品一起加入，一次预约。",
    photoAlt: (name) => `${name}示例照片`,
    count: (count) => `已加${count}个`,
    startingFrom: (price) => `${price}起`,
  },

  naverBanner: {
    ariaLabel: "Naver 预约",
    title: "要用 Naver Pay 付款吗？",
    description: "无需填写申请表，直接在 Naver 预约下单。",
    linkAria: (name) => `${name} Naver 预约`,
  },

  sectionTabs: {
    items: "选花",
    dateTime: "日期·时间",
    reserve: "提交申请",
  },

  productSection: {
    heading: "请选择要预约的商品",
    subtitle: (categoryNames) => `${categoryNames}可以一起加入，一次预约。`,
    error: "请至少加入1件商品。",
    tabsAria: "商品种类",
    listAria: (name) => `${name}列表`,
    sortPrice: "按价格",
    graduationPickBadge: "🎓 毕业推荐",
    sortRank: "按人气",
    popular: (labels) => `人气价位：${labels}`,
    photoNote: "* 无法与照片完全相同，请作为色调和大小的参考。",
    moreSite: (name) => `📷 查看更多${name}照片·介绍`,
    moreSiteSub: "可在 Saesoon 介绍网站查看实际作品",
    nextCategory: (name) => `也看看${name}`,
  },

  notice: {
    title: "请务必确认！",
    showFull: "查看完整说明",
    hideFull: "收起完整说明",
  },

  productOption: {
    photoToggle: (name, open) => `${open ? "收起" : "查看更多"}${name}照片`,
    coverAlt: (name) => `${name}主图`,
    photoCount: (count) => `照片 ${count}`,
    photoAlt: (name, index) => `${name}实际作品照片 ${index}`,
    morePhotos: "查看更多照片",
    morePhotosSub: "前往 Saesoon 介绍网站",
    quantity: (name) => `${name}数量`,
    decrease: (name) => `减少${name}`,
    increase: (name) => `增加${name}`,
    /** 상품 제목 위·사진 위 표시 (data/products의 highlight) */
    highlight: { best: "👑 BEST", pick: "👍 推荐" },
    /** 상품 딱지 (data/products의 sticker) — freeDelivery는 전주 전 지역 10만원 이상 무료배송 기준과 같음 */
    sticker: { freeDelivery: "🚚 全州全境免费配送!", easyGift: "💝 轻松送礼" },
  },

  dateTime: {
    headingDate: "日期",
    headingTime: "请选择时间",
    sameDayRule: `当天预约需在取花时间前${SAME_DAY_LEAD_HOURS}小时完成。`,
    closeRule: `下午${ORDER_CLOSE_HOUR - 12}点以后，无法预约次日上午${ORDER_OPEN_HOUR}点（含）之前的时间（周六、周日、公休日至中午12点）。`,
    noSameDay: (dates: string) => `${dates}取花不接受当天预约，请最晚在前一天预约。`,
    errorDate: "请选择取花日期。",
    errorTime: "请选择取花时间。",
    forEventFirst: "请先回答上面的问题，然后选择收花时间。",
    errorForEvent: "请选择是典礼用花还是普通预约。",
    eventQuick: "快速选择特别日子",
    pickDateFirst: "先选择日期，才能选择时间。",
    eventSlots: (shortTitle) => `${shortTitle}时间`,
    prevMonth: "上个月",
    nextMonth: "下个月",
    today: "今天",
    dayAria: (month, day, label, isToday) =>
      `${month}月${day}日${label ? ` ${label}` : ""}${isToday ? " 今天" : ""}`,
  },

  reserve: {
    heading: "请填写预约信息",
    ordererName: "预约人姓名",
    ordererNamePlaceholder: "请输入姓名",
    ordererPhone: "预约人电话",
    phonePlaceholder: "010-0000-0000 或 +86 000 0000 0000",
    phoneTitle: "请确认电话号码。（例：010-1234-5678 / +86 138 0000 0000）",
    prefilled: "已用上次预约的信息填写，如有不同请修改。",
    prefilledForget: "清除",
  },

  draft: {
    title: "您有未完成的预约",
    body: "可以按原来填写的内容继续。",
    resume: "继续填写",
    discard: "重新开始",
  },

  chocolate: {
    title: "加购巧克力·玩偶",
    description: "与鲜花一起送出的甜蜜和可爱 — 想要几个就加几个。",
    /** 초콜릿 칸 안 인형 단품 묶음 제목 (2026-11-17) */
    dollHeading: "吉伊卡哇玩偶",
    /** "함께?" 창에서 인형 아래 초콜릿 묶음 제목 */
    chocolateHeading: "巧克力",
    photoAlt: (name) => `${name}照片`,
    prompt: {
      title: "要一起送巧克力或玩偶吗？",
      description: "巧克力1,500韩元起，吉伊卡哇玩偶8,000韩元。会和鲜花一起包装好。",
      submitWithout: "不用了，直接预约",
      submitWith: (count) => `加${count}件并预约`,
      close: "关闭",
    },
    items: {
      "happyhippo-1": { name: "快乐河马 1个", note: "好吃又受欢迎的健达快乐河马。" },
      "ferrero-1": { name: "费列罗 1个", note: "插在花束上的棒棒包装。" },
      "kinderjoy-1": { name: "健达奇趣蛋 1个", note: "内含玩具，适合送给小朋友。" },
      "happyhippo-10": { name: "快乐河马 10个", note: "纪念日推荐 — 一次插上10个。" },
      "ferrero-10": { name: "费列罗 10个", note: "纪念日推荐 — 一次插上10个。" },
      shoppingbag: { name: "花束手提袋", note: "方便携带，也可以立着放。" },
      "doll-chiikawa": { name: "吉伊玩偶", note: "和花一起插在花束里送出。" },
      "doll-hachiware": { name: "小八玩偶", note: "和花一起插在花束里送出。" },
      "doll-usagi": { name: "乌萨奇玩偶", note: "和花一起插在花束里送出。" },
      "dollset-chiikawa": { name: "吉伊玩偶 + 编织爱心2个", note: "红色编织爱心2个和玩偶一起插在花束里。" },
      "dollset-hachiware": { name: "小八玩偶 + 编织爱心2个", note: "红色编织爱心2个和玩偶一起插在花束里。" },
      "dollset-usagi": { name: "乌萨奇玩偶 + 编织爱心2个", note: "红色编织爱心2个和玩偶一起插在花束里。" },
    },
    bag: {
      badge: "一起加购",
      points: [
        "刚好能装下花束的透明手提袋",
        "方便携带和存放 — 花不会被压到",
        "可以立着放，在车里或餐厅也很方便",
      ],
    },
  },

  summary: {
    items: "已选商品",
    itemsEmpty: "请加入要预约的商品",
    schedule: "日期·时间",
    scheduleEmpty: "请选择日期和时间",
    total: (count) => `共${count}件`,
  },

  color: {
    label: "想要的色调",
    options: {
      auto: "交给花店",
      bright: "明亮艳丽",
      anniversary: "适合纪念日",
      pink: "粉色系",
      warm: "暖色系",
      soft: "淡雅色调",
      other: "其他",
    },
    otherAria: "直接输入想要的色调",
    otherPlaceholder: "请写下想要的色调",
  },

  receive: {
    title: "取花方式",
    methods: {
      pickup: { label: "到店自取", description: "Saesoon 全州革新城市店" },
      delivery: { label: "配送", description: "送到您指定的地址" },
    },
    feeTitle: "配送费按到配送地址的距离计算。在收花人栏填写地址后，下方配送费栏会马上显示。",
    freeRules: {
      institute: (price) => `地方自治人才开发院·农村振兴厅·国立农业科学院等机构、基地路77号（기지로 77）：满${price}免费配送`,
      nearby: (price) => `梨西面·全州革新城市·万成洞：满${price}免费配送`,
      jeonju: (price) => `全州全市：满${price}免费配送`,
    },
    feeContact: "配送费在预约时与商品金额一起支付。",
    nightSurcharge: (evening, morning) =>
      `晚上6·7点送达加收${evening}，早上8点送达加收${morning}，即使满足免费配送标准也需支付配送费（机构·学校配送除外）。`,
    freeTitle: "免费配送标准 — 请在选择领取方式前确认",
    ruleMet: "免费配送",
    ruleShort: (price) => `再加${price}即可免费`,
    currentTotal: (price) => `当前已选金额：${price}`,
    pickupFree: "到店自取无需配送费。",
    addressGuide: "花束·花篮的配送地址请填写在下方“收花人”栏中。",
  },

  deliveryQuote: {
    title: "配送费",
    intro: "配送费按与本店的距离计算。填写地址和日期时间后会自动显示，预约时与商品金额一起支付。",
    tableLine: (rows, perKm, redDay) =>
      `按与本店的距离（工作日）${rows} · 超过17km每公里+${perKm} · 周末及公休日+${redDay}`,
    tableRow: (km, price) => `${km}km以内${price}`,
    legKm: (km) => `约${km}km`,
    pickupLabel: "取件时间（骑手到店取花的时间）",
    pickupOption: (time, minutesBefore) =>
      `${time} — 送达时间前${minutesBefore >= 60 ? `${Math.floor(minutesBefore / 60)}小时` : ""}${minutesBefore % 60 ? `${minutesBefore % 60}分钟` : ""}`,
    pickupNote: "需比送达时间至少早1小时。配送费按此取件时间计算，而不是送达时间。",
    noPickupOptions: "现在没有可选的取件时间，请选择更晚的送达时间。",
    needSchedule: "请先选择送达日期和时间。",
    needAddress: "请先在下方收件人栏填写配送地址。",
    calculate: "计算配送费",
    calculating: "计算中…",
    legFree: "免费配送",
    storeCovered: (quick: string, covered: string) =>
      `因距离较远，配送费有加价，其中一部分由新笋承担。（配送费${quick}中${covered}由新笋承担）`,
    total: (price) => `配送费合计 ${price}`,
    payTotal: (items, fee, total) => `支付金额：商品 ${items} + 配送费 ${fee} = ${total}`,
    estimated: "预约在14天之后，这是按当前时间估算的金额。",
    stale: "地址、时间或商品已变更，请重新计算配送费。",
    failed: "无法计算配送费。如直接预约，店铺会发短信告知配送费。",
    addressNotFound: (address) => `找不到“${address}”这个地址，请用［查找地址］重新选择。`,
    busy: "请稍后再试。",
    needQuote: "请先点击［计算配送费］确认配送费。",
    pickupInvalid: "请重新选择取件时间（比送达时间早1小时以上，且在30分钟之后）。",
    changed: (price) => `配送费已重新计算为${price}，请确认后重新预约。`,
    testBadge: "🧪 测试服务器金额（不是实际金额）",
  },

  orchidDelivery: {
    title: "蝴蝶兰取货方式",
    restaurantTitle: "蝴蝶兰配送餐厅",
    restaurantFree: "全州见面餐厅免费配送",
    restaurant: "餐厅",
    restaurantOther: "其他（直接输入）",
    restaurantOtherPlaceholder: "餐厅名称或配送地址",
    reservationName: "餐厅预约人姓名",
    reservationNameOptional: "餐厅预约人姓名（仅限餐厅）",
    reservationNamePlaceholder: "在餐厅订位时使用的姓名",
    timeNote: "我们会按您选择的日期和时间送达餐厅。",
    describePickup: "到店自取",
    describeRestaurant: (restaurant, reservationName) => `配送至${restaurant}${reservationName ? ` · 预约人 ${reservationName}` : ""}`,
  },

  restaurants: {
    호남각: "湖南阁（호남각）",
    궁: "宫（궁）",
    고궁담: "古宫潭（고궁담）",
  },

  recipient: {
    topperMessagePrompt: {
      title: "插牌上已经有祝贺语了！",
      body: "还要再添加留言吗？留言太多会让花束设计显得杂乱。",
      keepNone: "不加留言了",
      addAnyway: "仍然添加留言",
    },
    title: "收花人·留言",
    guide: "花束附印刷留言卡，花篮可选缎带字或小黑板，蝴蝶兰使用小黑板。",
    empty: "加入商品后即可填写收花人和留言。",
    bulkAria: "一次修改收花人·留言",
    allSame: "全部相同",
    allSameDescription: "收花人·留言只填一次",
    allSeparate: "全部分开",
    allSeparateDescription: "每件商品分别填写",
    mixed: "部分商品正在分开填写。点击按钮会一次应用到所有商品。",
    recipientTitle: "收花人",
    sameRecipient: "与上一件相同",
    sameAsOrderer: "与预约人相同",
    ordererEmpty: "请先在上方填写预约人姓名·电话",
    deliveryRequired: "配送时请务必填写收花人姓名·电话·配送地址。",
    nameAria: "收花人姓名",
    namePlaceholder: "收花人姓名（取花人不同时）",
    namePlaceholderDelivery: "收花人姓名",
    phoneAria: "收花人电话",
    phonePlaceholder: "收花人电话 010-0000-0000",
    addressAria: "配送地址",
    addressPlaceholder: "配送地址（请用［查找地址］搜索）",
    addressDetailAria: "详细地址",
    addressDetailPlaceholder: "详细地址（楼栋、楼层、门牌号等）",
    addressDetailHint: "用［查找地址］选好地址后，请在下方填写楼栋·门牌号。（没有可留空）",
    addressSearch: "🔍 查找地址",
    addressSearchTitle: "查找道路名地址",
    addressSearchClose: "关闭",
    addressSearchHint: "用［查找地址］选好地址后，请接着填写楼栋·门牌号。",
    addressSearchFailed: "无法打开地址查找，请直接填写地址。",
    messageTitle: "留言",
    sameMessage: (categoryName) => `与上一个${categoryName}留言相同`,
    describeEmpty: "未填写（预约人自取）",
    copiedEmptyDelivery: "请先填写上一件商品的收花人",
  },

  topper: {
    forEventQuestion: (title) => `是${title}用的花吗？`,
    forEventNo: "不是，普通预约",
    forEventYesSub: (time) => `${time}收花`,
    forEventNoSub: (from, to) => `照常在${from}～${to}之间选择`,
    senderAria: "插牌上送花人的姓名或团队名称",
    senderPlaceholder: "送花人姓名或团队名称（例：총무과 일동）",
    senderWarning: "⚠️ 不是收花人的姓名·职级！",
    describe: (sender, course = "") => `插牌 · ${[course, sender].filter(Boolean).join(" · ") || "未填写（店家会联系您）"}`,
    courseAria: "插牌上的结业课程",
    coursePlaceholder: "结业课程（必填，例：고위정책과정）",
  },

  message: {
    typeAria: "留言方式",
    types: {
      none: "无",
      memo: "附印刷留言卡",
      ribbon: `缎带字（左右两条，每条约${RIBBON_MAX_LENGTH}字）`,
      blackboard: `小黑板（含空格${BLACKBOARD_MAX_LENGTH}字以内）`,
    },
    memoAria: "留言卡内容",
    memoPlaceholder: "请填写要印在留言卡上的内容",
    ribbonLeftAria: "缎带一侧内容",
    ribbonLeftPlaceholder: `一侧内容（约${RIBBON_MAX_LENGTH}字）`,
    ribbonRightAria: "缎带另一侧内容",
    ribbonRightPlaceholder: `另一侧内容（约${RIBBON_MAX_LENGTH}字）`,
    presetsAria: "小黑板内容",
    custom: "直接输入",
    customAria: "直接输入小黑板内容",
    customPlaceholder: `请自由填写小黑板内容（含空格${BLACKBOARD_MAX_LENGTH}字以内）`,
    writtenInKorean: "实际用韩文书写：",
    describeNone: "无",
    describeMemo: (text) => `留言卡 · ${text || "（未填写内容）"}`,
    describeRibbon: (left, right) => `缎带 · ${left || "-"} / ${right || "-"}`,
    describeBlackboard: (text) => `小黑板 · ${text || "（未填写内容）"}`,
  },

  blackboardPresets: {
    auto: "交给店家书写",
    love: "“感谢您用爱把我们养育成人，我们会以信任与体贴组建幸福的家庭。”",
    devotion: "“感谢您一直以来的爱与付出，我们会互相关爱，好好生活。”",
    happiness: "“如蝴蝶兰的花语一般，我们会组建一个永远充满爱与幸福的家庭。”",
  },

  payment: {
    legend: "付款方式",
    methods: {
      bank: {
        label: "银行转账",
        description: "确认到账后完成",
        complete: "确认到账后预约才算完成。",
      },
      card: {
        label: "刷卡付款",
        description: "公司卡（电话告知）·到店付款",
        complete: "店家联系您时，请告知卡号和有效期。付款完成后预约才算完成。",
      },
      paypal: {
        label: "PayPal",
        description: "海外付款 · 手续费10%",
        complete: "店家会通过邮件发送 PayPal 付款请求。付款完成后预约才算完成。",
      },
    },
    cardGuide: [
      "确认预约后，店家会联系您。",
      "通话时告知卡号和有效期，即可为您付款。",
      "请不要在本申请表中填写卡号。",
    ],
    cardPayerTitle: "刷卡付款人联系方式",
    cardPayerDescription: "如果刷卡付款人的电话与预约人不同，请在下方填写。",
    cardPayerOptions: { same: "与预约人相同", other: "与预约人不同" },
    cardPayerAria: "刷卡付款人姓名·电话",
    cardPayerPlaceholder: "付款人姓名和电话（例：김결제 010-1234-5678）",
    cashReceiptTitle: "现金收据·税务发票（韩国）",
    cashReceiptOptions: { none: "不申请", income: "个人抵扣", expense: "企业凭证", taxInvoice: "税务发票" },
    cashReceiptInputs: {
      income: { placeholder: "手机号 010-0000-0000", title: "请确认手机号码。（例：010-1234-5678）" },
      expense: { placeholder: "营业执照号 000-00-00000", title: "请确认10位营业执照号。（例：123-45-67890）" },
      taxInvoice: { placeholder: "营业执照号或固有编号 000-00-00000", title: "请确认10位营业执照号（或固有编号）。（例：123-45-67890）" },
    },
    cashReceiptNumberAria: (label) => `${label}号码`,
    taxInvoiceCompanyPlaceholder: "公司（机构）名称",
    taxInvoiceEmailPlaceholder: "接收税务发票的邮箱",
    taxInvoiceNote: "确认付款后，我们会将税务发票发送到您填写的邮箱。",
    naverNote: "使用 Naver Pay 付款，请另外在 Naver 预约下单。",
    naverLink: "前往 Naver 预约 ›",
    overseasTitle: "从海外付款吗？",
    overseasBody: "可以使用 PayPal 付款。商品·配送金额需另加10%手续费。",
    paypalGuide: [
      "确认预约后，店家会向下方邮箱发送 PayPal 付款请求。",
      "商品·配送金额需另加10% PayPal 手续费。",
    ],
    paypalProducts: "商品金额",
    paypalFee: (percent) => `手续费 ${percent}%`,
    paypalTotal: "PayPal 付款金额",
    paypalEmail: "接收 PayPal 付款请求的邮箱",
    paypalEmailPlaceholder: "name@example.com",
  },

  bankCard: {
    title: "转账账户",
    deadline: (deadline) => `⏰ 请在${deadline}前完成转账。超过期限预约将自动取消。`,
    bank: "农协银行（농협）",
    holderNote: (holder) => `${holder} · 汇款人姓名与预约人姓名不同时，请务必告知我们`,
    copy: "复制账号",
    copied: "已复制 ✓",
  },

  documents: {
    toggle: "需要报价单·交易明细单",
    description: "公司·机构活动等需要凭证时请勾选，提交后可在完成页面直接下载 PDF 文件。",
    groupAria: "需要的文件",
    options: { quote: "报价单", statement: "交易明细单" },
    companyAria: "公司·机构名称",
    companyPlaceholder: "公司·机构名称（收货方）",
    businessNumberAria: "营业执照号",
    businessNumberPlaceholder: "营业执照号（选填）000-00-00000",
    businessNumberTitle: "请确认10位营业执照号。（例：123-45-67890）",
    panelTitle: "申请的文件",
    download: (title) => `⬇ 下载${title} PDF`,
    downloading: "正在生成文件…",
    downloadNote: "点击后 PDF 文件会立即保存。手机请在“下载”文件夹（iPhone 为“文件”App）中查找。请在关闭本页面前保存。",
    editNames: "✏️ 修改单据上的商品名称",
    editNamesNote: "可以随意修改报价单·交易明细表上的商品名称。留空则使用原名称。金额和数量不会改变。",
    editNamesClose: "完成修改",
    editNameAria: (original) => `代替“${original}”填写的商品名称`,
    downloadFailed: `文件下载失败。请再试一次；如果是在 KakaoTalk 等 App 内打开，请改用 Safari 或 Chrome。仍无法下载请联系店家（${businessInfo.phone}）。`,
    tabsAria: "文件种类",
    koreanOnly: "文件以韩文开具。",
  },

  complete: {
    title: "申请已提交！🎉",
    receiptNumber: (no) => `受理编号 ${no}`,
    receiptNote: "查询或取消预约时需要此编号。请用下面的按钮保存。",
    homeButton: "🏠 返回首页",
    detailsTitle: "预约内容",
    nextTitle: "接下来请这样做",
    orderer: (name, phone) => `预约人 ${name} · ${phone}`,
    reminder: "在预约时间之前，我们会向预约人的联系电话发送提醒短信。",
    paymentMethod: (label) => `付款方式 · ${label}`,
    cashReceipt: (label, number) => `现金收据 · ${label} ${number}`,
    taxInvoice: (company, number, email) => `税务发票 · ${company} ${number} · ${email}`,
    cardPayer: (contact) => `付款人 · ${contact}`,
    cardPayerSame: "与预约人相同",
    paypal: (amount, email) => `PayPal 付款金额 ${amount} · 付款请求发送至 ${email}`,
    orchidDelivery: (text) => `蝴蝶兰取货 · ${text}`,
    receiveMethod: (label) => `取花方式 · ${label}`,
    recipient: (text) => `收花人 · ${text}`,
    address: (text) => `配送地址 · ${text}`,
    message: (text) => `留言 · ${text}`,
  },

  share: {
    kakao: "通过 KakaoTalk 发给自己",
    kakaoHint: "在分享窗口选择“与自己聊天”，即可保存到自己的 KakaoTalk。",
    other: "复制预约内容·用其他应用发送",
    copied: "已复制预约内容，请粘贴到聊天或备忘录中保存。",
    failed: "发送失败，请截图保存此页面。",
    title: (shopName) => `[${shopName}] 预约已受理`,
    receipt: (no) => `受理编号 ${no}`,
    receiptNote: "※ 查询或取消预约时需要受理编号，请保存此消息。",
    items: (first, others) => (others > 0 ? `${first} 等${others + 1}项` : first),
    total: (price) => `合计 ${price}`,
    bank: (bank, number, holder) => `汇款账户：${bank} ${number}（${holder}）`,
    payment: (label) => `付款：${label}`,
    lookupButton: "查询·取消预约",
    bookButton: "去预约",
  },

  submitBar: {
    empty: "请选择商品和日期·时间",
    submit: "预约",
  },

  privacy: {
    consentLabel: "[必选] 我同意收集和使用个人信息",
    consentHint: "勾选后才能完成预约",
    consentError: "尚未勾选。请勾选此处，然后再次点击预约按钮。",
    showDetails: "查看内容",
    hideDetails: "收起",
    items: [
      {
        title: "收集项目",
        body: "预约人姓名·电话（必填），收花人姓名·电话·配送地址、留言内容、晋升·结业插牌上送花人的姓名或团队名称·结业课程、蝴蝶兰配送餐厅·餐厅预约人姓名、现金收据号码、税务发票的营业执照号（固有编号）·公司名称·邮箱、刷卡付款人联系方式、PayPal 付款请求邮箱、文件上填写的公司名称·营业执照号、付款后取消预约时的退款银行名称·账号·户名（如适用）",
      },
      {
        title: "使用目的",
        body: "受理和确认预约的联系、商品制作及自取·配送、确认付款、开具现金收据·报价单·交易明细单、取消预约时退款",
      },
      {
        title: "保存期限",
        body: "商品交付后保存1年，之后销毁（依法需要保存的信息按规定期限保存）",
      },
    ],
    refusal: "您可以拒绝同意，但拒绝后将无法在线预约。请致电或使用 Naver 预约。",
    policyLink: "查看完整个人信息处理方针（韩文）›",
    marketingLabel: "［选填］接收优惠·活动短信",
    marketingBody:
      "我们会通过短信向预约人电话发送新顺的优惠、活动和纪念日消息。使用项目：预约人姓名·电话、预约日期·商品。使用至您撤回同意为止（最后一次预约2年后删除）。不同意也可以预约，随时告诉店铺即可停止接收。",
  },

  submit: {
    saving: "正在保存申请…",
    unavailable: `目前无法受理在线申请。请致电（${businessInfo.phone}）或使用 Naver 预约。`,
    failed: `申请保存失败。请稍后再试，或致电（${businessInfo.phone}）联系我们。`,
  },

  chat: {
    open: "💬 咨询",
    title: "新笋常见问题",
    close: "关闭",
    intro: "您好！请点击想了解的问题。",
    more: "看看其他问题？",
    notListed: "没有您想问的问题？欢迎致电或通过KakaoTalk咨询。",
    call: "📞 打电话",
    kakao: "💛 KakaoTalk咨询",
    reset: "重新开始",
    topics: {
      deliveryFee: "配送费多少？",
      pickup: "怎么取花？",
      payment: "怎么付款？",
      location: "店铺位置和营业时间？",
      deadline: "需要在什么时候前付款？",
    },
    pickupAnswer: "在预约时间之前，我们会用短信发送成品照片。收到照片后，24小时随时都可以到店内靠窗（收银台旁）的无人取花处取花。比预约时间早一点或晚一点都没关系。",
    paymentAnswer: "申请表中可选择银行转账、刷卡或PayPal（海外）。预约后会打开预约专用的收款账户或刷卡付款页面，确认付款后自动确定。法人卡由店铺联系您并通过电话付款。申请表中请不要填写卡号。",
    deadlineAnswer: "一般请在申请后24小时内付款（取花时间较近时会更短）。准确期限会以红字显示在预约完成页面和［查询预约］中，逾期未付款预约会自动取消。",
    coverLine: (min: string, max: string) => `同一配送地址的花满${min}，配送费${max}以内由新笋承担。`,
    addressLine: (address: string, landmark: string) => `地址：${address}（${landmark}）`,
  },

  footer: {
    business: { tradeName: "商号", representative: "代表", businessNumber: "营业执照号", phone: "电话" },
    /** 배달 지역 한 줄 (구글 검색에도 쓰임) */
    area: "全州·完州鲜花配送 · 地方自治人才开发院（晋升仪式·结业典礼）鲜花配送 · 全州革新城市24小时无人花店",
    /** 상황별 꽃 한 줄 (구글 검색에도 쓰임) */
    occasions: "全州花束·花篮 · 生日·纪念日·求婚鲜花 · 父母节·教师节·毕业典礼·入学典礼鲜花 · 七十·八十大寿·花甲花篮 · 见家长（订婚见面）礼物蝴蝶兰 · 升职·退休祝贺鲜花 · 企业专业花店 · 企业·公共机构活动花艺布置·鲜花配送",
    /** 기념일 꽃 한 줄 (구글 검색에도 쓰임) */
    seasons: "情人节·白色情人节·玫瑰日·Pepero Day·圣诞节花束·鲜花配送",
    /** 주제별 소개 페이지 링크 (페이지 내용은 한국어 — data/guidePages) */
    guidesTitle: "鲜花指南（韩语）",
    guides: {
      occasions: "生日·父母节·毕业典礼·七十大寿鲜花",
      orchid: "见家长礼物蝴蝶兰",
      institute: "地方自治人才开发院晋升·结业典礼鲜花",
      business: "企业·公共机构活动鲜花",
    },
    privacy: "个人信息处理方针",
    refund: "取消与退款政策",
  },

  validation: {
    unreadable: "无法读取预约信息。",
    privacy: "请同意收集和使用个人信息。",
    ordererName: "请输入预约人姓名。",
    ordererPhone: "请确认预约人电话。",
    unknownProduct: "包含不存在的商品，请刷新页面。",
    quantity: "请确认商品数量。",
    duplicateProduct: "商品信息重复。",
    noItems: "请至少加入1件商品。",
    schedule: "请选择日期和时间。",
    scheduleClosed: "所选时间现在无法预约，请重新选择日期·时间。",
    deliveries: "请确认收花人·留言信息。",
    recipientName: "请填写收花人姓名。",
    recipientPhone: "请确认收花人电话。",
    recipientAddress: "请填写配送地址。",
    topperCourse: "请填写结业插牌上的结业课程。",
    orchidRestaurant: "请填写配送蝴蝶兰的餐厅名称（或地址）。",
    orchidReservationName: "请填写餐厅预约人姓名。",
    cashReceiptPhone: "请确认现金收据的手机号码。",
    cashReceiptBusiness: "请确认现金收据的营业执照号。",
    taxInvoiceBusiness: "请确认税务发票的营业执照号（或固有编号）。",
    taxInvoiceCompany: "请填写税务发票的公司（机构）名称。",
    taxInvoiceEmail: "请确认接收税务发票的邮箱。",
    cardPayer: "请填写刷卡付款人的联系方式。",
    paypalEmail: "请确认接收 PayPal 付款请求的邮箱。",
    documentCompany: "请输入文件上的公司·机构名称。",
    documentBusinessNumber: "请确认文件用的营业执照号。",
  },

  toss: {
    testNotice: "🧪 这是 Toss Payments 审核用的测试支付页面。不会实际扣款，花店也不会处理此预约。",
    bankDescription: "专属账户·自动确认",
    cardDescription: "个人卡即时支付·公司卡·到店付款",
    bankGuide: [
      "点击【预约】后，会生成一个仅用于本次预约的收款账户。",
      "转账到该账户后会自动确认。汇款人姓名不同也没关系。",
      "可以在领取收款账户的页面申请现金收据。",
    ],
    cardKindTitle: "您用哪种卡支付？",
    cardKinds: {
      online: { label: "个人卡", description: "点击【预约】后会立即打开刷卡支付页面" },
      keyin: { label: "公司卡（手动输入支付）", description: "店铺联系您时，请告知卡号和有效期" },
      store: { label: "到店付款", description: "预约后请到店里用刷卡机付款" },
    },
    storePay: {
      title: "请到店付款",
      rule: "请在预约后24小时内付款（如收花时间较近，请在收花3小时前付款）。超过期限预约将自动取消。",
      where: (address) => `新芽花店：${address}（24小时无人值守，店员在店时间 周一至周五 9~17点）`,
      deadline: (deadline) => `⏰ 请在${deadline}前到店付款。超过期限预约将自动取消。`,
    },
    payNow: "刷卡支付",
    payNowBank: "领取收款账户",
    opening: "正在打开支付页面…",
    pending: "支付尚未完成。请点击下方按钮完成支付。",
    pendingBank: "您还没有领取收款账户。请点击下方按钮领取本次预约专属的收款账户。",
    cardDone: "✅ 刷卡支付已完成。",
    bankWaiting: "请转账到下方账户。到账后会自动确认。",
    bankDone: "✅ 已确认到账。",
    accountLabel: "本次预约专属收款账户",
    amount: (price: string) => `转账金额 ${price}`,
    dueDate: (text: string) => `请在 ${text}（韩国时间）前转账`,
    expired: `转账期限已过。请联系店铺（${businessInfo.phone}）。`,
    canceled: "支付已取消。",
    receipt: "查看收据 ›",
    successTitle: "预约和支付已完成！🎉",
    successTitleBank: "预约已受理！只差转账了",
    checking: "正在确认支付…",
    failTitle: "支付未完成",
    failBody: "预约申请已保存。可点击下方按钮重新支付，或稍后在【查询预约】中支付。",
    failReason: (message: string) => `原因：${message}`,
    goLookup: "前往查询预约 ›",
    goHome: "返回预约页面",
    errors: {
      unavailable: `目前无法在线支付。请联系店铺（${businessInfo.phone}）。`,
      notFound: "找不到该预约。请在【查询预约】中确认。",
      notPayable: "该预约已支付或目前无法支付。请在【查询预约】中确认。",
      amountMismatch: `支付金额与预约金额不符。请联系店铺（${businessInfo.phone}）。`,
      failed: `无法处理支付。请重试或联系店铺（${businessInfo.phone}）。`,
    },
  },
  graduationTopper: {
    title: "领取毕业插牌（免费赠送）",
    badge: "免费",
    desc: (period: string) => `${period}取花的预约，每束花免费插一个毕业插牌。`,
    dateHint: (period: string) => `选择${period}的日期即可领取。`,
    unavailable: (period: string) => `所选日期无法领取毕业插牌。（仅限${period}取花的预约）`,
    photoAlt: "毕业插牌照片",
    schoolTitle: "您将获得毕业插牌 🎓",
    schoolLabel: "可以告诉我们是哪所学校毕业吗？（选填）",
    schoolPlaceholder: "例：全北大学",
    count: (count: number) => `每束花一个，共${count}个。`,
  },
  minPrice: {
    names: { graduation: "毕业季" },
    period: (name: string, sm: number, sd: number, em: number, ed: number) => `${name}（${sm}/${sd}~${em}/${ed}）`,
    upcoming: (period: string, price: string, count: number) =>
      `在${period}取花，订单总额（含加购商品）满${price}，或同时订购至少${count}件鲜花商品，即可预约。`,
    blocked: (period: string, price: string, count: number) =>
      `您选择的日期在${period}内。订单总额（含加购商品）满${price}，或订购至少${count}件鲜花商品，即可预约。`,
    conflict: (period: string, price: string, items: string, count: number) =>
      `如需在${period}预约${items}，请加购商品使订单总额达到${price}，或订购至少${count}件鲜花商品。`,
    server: (period: string, price: string, count: number) =>
      `在${period}，订单总额（含加购商品）须满${price}，或订购至少${count}件鲜花商品，方可预约。`,
  },
  salePeriod: {
    receiptResumes: (name: string, month: number, day: number) => `${name}从${month}月${day}日起可取货或配送。请选择其他日期或移除该商品。`,
    ended: (month: number, day: number) => `已停止销售。（仅限${month}月${day}日前取花/送达的预约）`,
    endedBadge: "已停售",
    soldOutBadge: "已售罄",
    soldOut: "该商品已售罄。",
    soldOutServer: (item) => `${item}已售罄，请删除后重新预约。`,
    blocked: (month: number, day: number) => `仅限${month}月${day}日前取花/送达的预约。`,
    conflict: (items: string, month: number, day: number) =>
      `${items}仅限${month}月${day}日前取花/送达。请移除或选择更早的日期。`,
    server: (name: string, month: number, day: number) =>
      `${name}仅限${month}月${day}日前取花/送达。请重新选择日期或商品。`,
  },
};
