import type { EventKind } from "@/data/events";
import type { ProductId } from "@/data/products";
import { businessInfo } from "@/data/shop";
import {
  BLACKBOARD_MAX_LENGTH,
  ORDER_CLOSE_HOUR,
  ORDER_OPEN_HOUR,
  RIBBON_MAX_LENGTH,
  SAME_DAY_LEAD_HOURS,
} from "@/data/reservationOptions";
import type { ProductCategoryId } from "@/types/reservation";
import type { CategoryCopy, EventCopy, ProductCopy } from "./types";

/**
 * 한국어 화면 문구 — 기준 언어. 다른 언어 파일(en/ja/zh/vi)은 이 파일과 같은 모양이어야 하며,
 * 빠진 문구가 있으면 타입 오류로 알려준다. 문구를 바꿀 땐 모든 언어 파일을 함께 바꾼다.
 */

const hour12 = (hour: number) => (hour > 12 ? hour - 12 : hour);
const period = (hour: number) => (hour < 12 ? "오전" : "오후");
const weekdays = ["일", "월", "화", "수", "목", "금", "토"];

const categories: Record<ProductCategoryId, CategoryCopy> = {
  bouquet: { name: "꽃다발", tagline: "손에 들고 전하는 선물" },
  basket: { name: "꽃바구니", tagline: "놓아두고 오래 보는 선물" },
  orchid: {
    name: "호접난",
    tagline: "상견례 첫인사 보자기 선물",
    popularNote: "2개 1세트 · 양가에 하나씩 준비해 드려요",
    notice: {
      summary: [
        "품종은 고를 수 없어요. 시즌마다 들어오는 품종이 달라요.",
        "색상은 흰색으로 준비해 드려요.",
        "보자기 색은 보자기 아트 1급 전문가가 난에 맞춰 골라 직접 포장해요.",
      ],
      full: [
        "!품종 지정이 불가능한 점 양해 부탁드립니다!",
        "호접난은\n매 시즌마다 들어오는 품종이 다르고,",
        "같은 색상이라도\n잎의 배치, 꽃망울의 개수, 톤이 조금씩 다릅니다.",
        "그래서 저희는\n공산품처럼 똑같은 꽃이 아닌\n우리 커플만의 고유한 호접난으로\n보내드리는 걸 추구해요.",
        "다만! 색상은 흰색으로 고정 가능합니다.",
        "신부처럼 맑고 단정한 인상을 주는\n흰색 호접난을 요청하시면\n그에 맞는 최상의 품질의 난으로\n정성껏 준비해드립니다.",
        "저희 새순에서는\n플로리스트이자\n보자기 아트 1급 자격증 보유 전문가가\n직접 꽃을 포장합니다.",
        "보자기 컬러 선정은\n-흰 호접난의 색감\n-꽃대의 길이\n-잎의 퍼짐\n등을 고려해,\n매번 가장 어울리는\n감성 컬러 보자기로 준비해드려요.",
      ],
    },
  },
  doll: {
    name: "초콜릿 꽃다발&인형꽃다발",
    tagline: "치이카와 인형꽃다발과 초콜릿 가득 꽃다발 패키지",
    popularNote: "치이카와 인형꽃다발 · 해피히포·페레로로쉐 초콜릿 꽃다발 · 인형만 따로 담기도 돼요",
    notice: {
      summary: [
        "원하는 색감을 '알아서'로 두시면 캐릭터 추천 색·사진 속 색으로 포장해 드려요.",
        "꽃은 계절·입고 상황에 따라 사진과 조금 달라질 수 있어요.",
        "인형·초콜릿을 더 넣고 싶으시면 아래 '초콜릿·인형 추가'에서 담아주세요.",
      ],
      full: [
        "치이카와 꽃다발 — 캐릭터별 추천 색",
        "치이카와 — 핑크",
        "하치와레 — 연핑크 꽃 + 블루 포장",
        "우사기 — 노랑",
        "초콜릿 꽃다발 — 8만원 꽃다발에 상품 이름의 초콜릿 개수만큼 꽂아 드려요. (실바핑크는 실바핑크 장미 50송이 + 페레로로쉐 10개)",
        "다른 색을 원하시면 신청서 '원하는 색감'에서 고르거나 '기타'에 적어주세요.",
      ],
    },
  },
  pot: {
    name: "화분",
    tagline: "오래 곁에 두는 초록 선물",
    popularNote: "서양란 호접난 화분 · 컬러 쉐프렐라 · 호접난 바구니",
    notice: {
      summary: [
        "살아있는 식물이라 잎 모양·꽃 수·크기가 사진과 조금 다를 수 있어요.",
        "호접난 바구니는 바구니가 랜덤이라 사진과 디자인이 다를 수 있어요.",
        "리본이나 메모로 마음을 함께 전할 수 있어요.",
      ],
      full: [
        "화분 관리 안내",
        "컬러 쉐프렐라 — 밝은 곳에 두되 강한 직사광선은 피해 주세요. 겉흙이 마르면 물을 흠뻑 주세요.",
        "호접난 — 물은 일주일에 한 번. 포장된 상태라면 포장 안쪽을 살짝 당겨 물을 조금씩, 포장을 풀었다면 이끼가 충분히 젖도록 흠뻑 주세요.",
        "호접난은 반그늘에 두고 강한 직사광선·에어컨 바람은 피해 주세요. 꽃은 한 달 넘게 피고, 꽃이 지면 다시 피어나요.",
        "호접난 바구니는 그날 매장에 있는 바구니·포장지로 준비해서 사진과 모양·색이 다를 수 있어요.",
      ],
    },
  },
  xmastree: {
    name: "크리스마스 식물트리",
    tagline: "12월 28일까지 · 연말 분위기 식물 선물",
    popularNote: "아라우카리아 미니트리 · 골드사이프러스 파우치 · 포인세티아",
    notice: {
      summary: [
        "12월 28일까지 받는 예약만 가능해요. (12월 29일부터는 이 메뉴가 사라져요)",
        "살아있는 식물이라 모양·크기·잎 색이 사진과 조금 다를 수 있어요.",
      ],
      full: [
        "작은 트리 하나로 시작하는 크리스마스!",
        "올겨울, 새순꽃집에서 준비한 특별한 크리스마스 식물 선물을 소개해요.",
        "새빨간 크리스마스 장식과 사랑스러운 미니트리, 산타벨트 리본을 두른 식물 파우치까지!",
        "작은 공간에도 크리스마스 분위기를 가득 채울 수 있도록 식물의 모양부터 화분, 장식 하나하나 예쁘게 준비했어요.",
      ],
    },
  },
};

const products: Record<ProductId, ProductCopy> = {
  "bouquet-50000": {
    title: "[부담없이] 작지만 예쁜꽃으로",
    points: [
      "작아도 괜찮은데, 예쁜 메인 꽃이 주로 들어가면 좋겠어요.",
      "부담스럽지 않은 사이즈로 선물하고 싶어요.",
      "간편하게 이동하고 싶어요.",
    ],
  },
  "bouquet-60000": {
    title: "TOP2) 꽃다발다운 꽃다발",
    points: [
      "너무 크지는 않아도 되는데 받았을 때 기분 좋은 꽃다발을 선물하고 싶어요.",
      "기념일을 예쁘게 기억하고 싶어요.",
      "가장 무난한 사이즈로 해주세요.",
    ],
  },
  "bouquet-70000": {
    title: "TOP5) 사이즈보다 퀄리티",
    points: [
      "기본 사이즈에 예쁜 꽃을 더 추가해주세요.",
      "사이즈보다 퀄리티가 중요해요.",
      "너무 작지 않았으면 좋겠어요.",
    ],
  },
  "bouquet-80000": {
    title: "BEST) 조금 더 풍성하게",
    points: [
      "풍성한 느낌으로 하고 싶어요.",
      "받았을 때 기분좋은 느낌을 주고 싶어요.",
      "평소보다 더 신경 쓰고 싶어요.",
    ],
  },
  "bouquet-90000": {
    title: "[기념일] 예쁘고 풍성하게",
    points: [
      "예쁜 꽃으로 풍성하게 하고 싶어요.",
      "메인 꽃을 더 추가하고 싶어요.",
      "꽃을 한아름 안겨주고 싶어요.",
    ],
  },
  "bouquet-100000": {
    title: "TOP3) 중요한 날이에요",
    points: [
      "기념일에 감동 주고 싶어요.",
      "프로포즈에 쓰려고 해요.",
      "사이즈보다 퀄리티에 신경써주세요.",
    ],
  },
  "bouquet-150000": {
    title: "TOP4) 대형꽃다발",
    points: [
      "감탄사가 나오는 사이즈였으면 좋겠어요.",
      "예쁜 꽃을 쓰되 풍성한 느낌이 더 있었으면 좋겠어요.",
      "한번쯤 해보고 싶어요.",
    ],
  },
  "bouquet-200000": {
    title: "[이벤트용] 초대형꽃다발",
    points: ["무조건 크게 해주세요.", "초대형 꽃다발 하고 싶어요."],
  },
  "bouquet-300000": {
    title: "[프리미엄] 한아름 스페셜 꽃다발",
    points: [
      "꽃 중의 최고라고 하는 웨딩 꽃들로 만드는 스페셜 꽃다발! (계절 꽃을 활용합니다)",
      "당일 상황에 따라 제작이 어려울 수 있으니, 미리 예약하시는 것을 추천합니다.",
      "무조건 크게, 스페셜한 꽃다발 하고 싶어요.",
      "프로포즈 하려고 해요.",
    ],
  },
  "basket-70000": {
    title: "[일상선물] 베이직 꽃바구니",
    points: ["부담 없이 예쁘게 선물하기 좋은 사이즈", "집들이, 작은 선물, 축하에 잘 어울려요"],
  },
  "basket-80000": {
    title: "TOP3) 베이직 꽃바구니를 풍성하게",
    points: ["베이직 꽃바구니를 풍성하게 또는 특별한 색감으로"],
  },
  "basket-100000": {
    title: "BEST) 이벤트형 꽃바구니",
    points: [
      "기념일 선물, 행사용으로 인기 있는 사이즈",
      "생일·연인·부모님 선물로 가장 인기 있는 사이즈",
      "받는 사람이 사진 찍기 좋은 비율",
    ],
  },
  "basket-150000": {
    title: "TOP2) 이벤트형 꽃바구니를 풍성하게",
    points: ["이벤트 꽃바구니를 풍성하게 또는 특별한 색감으로", "행사·전시·축하에 가장 적합한 풍성도"],
  },
  "basket-200000": {
    title: "[행사용] 대형 꽃바구니",
    points: ["행사장·전시회·오픈식에서 존재감 있는 크기", "멀리서도 시선 확 끌리는 스타일"],
  },
  "basket-300000": {
    title: "[프리미엄] 대형 꽃바구니를 풍성하게",
    points: [
      "바구니 자체가 큰 대형 바구니를 풍성하게",
      "대형보다 꽃양이 확연히 많습니다",
      "사진·행사용으로 압도적 사이즈",
    ],
  },
  "orchid-120000": {
    title: "상견례 보자기 호접난 (2개 1세트)",
    points: [
      "단정한 화이트 호접난 + 신랑·신부를 상징하는 핑크·블루 등의 보자기 색상을 디자이너가 선정",
      "양가에 하나씩 드릴 수 있게 2개 1세트로 준비해요",
      "호남각·궁·고궁담 등 전주 상견례 식당 무료배송",
      "선물 후에도 포장을 유지하며 관리 가능한 이중 포장",
    ],
  },
  "doll-chiikawa": {
    title: "[핑크] 치이카와의 분홍 고백",
    name: "치이카와 꽃다발",
    points: [
      "보기만 해도 마음이 몽글해지는 치이카와 인형이 꽃 사이에 쏙 들어가요.",
      "추천 포장: 핑크 — 수줍은 치이카와와 가장 잘 어울려요.",
      "꽃은 시들어도 인형은 남아 선물의 기억이 오래가요.",
    ],
  },
  "doll-hachiware": {
    title: "[연핑크·블루] 하치와레의 하늘빛 응원",
    name: "하치와레 꽃다발",
    points: [
      "언제나 씩씩하고 다정한 하치와레가 응원의 마음을 전해요.",
      "추천 포장: 연핑크 꽃에 블루 포장 — 하치와레 귀 색과 꼭 맞아요.",
      "생일·합격·응원 선물로 좋아요.",
    ],
  },
  "doll-usagi": {
    title: "[옐로] 우사기의 노랑 “우라!”",
    name: "우사기 꽃다발",
    points: [
      "엉뚱하고 신나는 우사기가 받는 순간 웃음을 터뜨려요.",
      "추천 포장: 노랑 — 밝고 경쾌한 분위기로 만들어 드려요.",
      "졸업·축하·기분 전환 선물로 좋아요.",
    ],
  },
  "doll-trio": {
    title: "[3총사] 먼작귀 총출동 꽃다발",
    name: "먼작귀 3총사 꽃다발",
    points: [
      "치이카와·하치와레·우사기 세 친구가 한 꽃다발에 모두 모였어요.",
      "팬이라면 소리 지를 비주얼 — 사진 찍기 좋은 꽃다발이에요.",
      "생일·기념일에 '최애' 친구들을 한 번에 선물하세요.",
    ],
  },
  "doll-hachiware-snack": {
    title: "[블루] 하치와레 간식도 챙겼어?",
    name: "하치와레 간식 꽃다발",
    points: [
      "하치와레와 해피히포·페레로로쉐 초콜릿을 꽃 사이사이에 함께 꽂아 드려요.",
      "추천 포장: 블루 포장에 연핑크·하늘색 꽃 — 하치와레 색과 꼭 맞아요.",
      "꽃도 간식도 한 번에 — 생일·응원·고마운 마음을 전하기 좋아요.",
    ],
  },
  "doll-trio-celebrate": {
    title: "[풍성,크림옐로] 축하하러 셋이 다 왔어",
    name: "먼작귀 3총사 축하 꽃다발",
    points: [
      "9만원 세 친구 꽃다발보다 꽃을 더 넣어 풍성하게 만들어 드려요.",
      "치이카와·하치와레·우사기 세 친구가 노랑·크림빛 꽃 사이에서 함께 축하해요.",
      "추천 포장: 크림 포장에 노랑·화이트 꽃 — 밝고 따뜻한 분위기예요.",
      "졸업·생일·합격처럼 크게 축하하고 싶은 날에 좋아요.",
    ],
  },
  "doll-trio-graduation": {
    title: "[크림,옐로] 졸업 축하하러 셋이 왔어",
    name: "먼작귀 3총사 졸업 꽃다발",
    points: [
      "치이카와·하치와레·우사기 세 친구가 졸업을 축하하러 함께 왔어요.",
      "크림 포장에 노랑 장미·거베라·데이지·카네이션 — 노랑 리본으로 마무리해요.",
      "새순 졸업식 포스터의 대표 꽃다발이에요.",
    ],
  },
  "doll-choco-hippo15": {
    title: "[핑크] 해피히포 15개, 달콤한 핑크 꽃다발",
    name: "해피히포 15개 초콜릿 꽃다발",
    points: [
      "8만원 꽃다발에 킨더 해피히포 15개를 함께 꽂았어요.",
      "핑크 포장으로 사랑스럽고 달콤한 분위기예요.",
      "생일·기념일·고백 선물로 좋아요.",
    ],
  },
  "doll-choco-hippo20": {
    title: "[옐로] 해피히포 20개, 햇살 가득 꽃다발",
    name: "해피히포 20개 초콜릿 꽃다발",
    points: [
      "8만원 꽃다발에 킨더 해피히포 20개를 넉넉히 꽂았어요.",
      "노랑·피치 톤으로 밝고 따뜻한 분위기예요.",
      "졸업·합격·응원 선물로 좋아요.",
    ],
  },
  "doll-choco-ferrero10": {
    title: "[크림] 페레로로쉐 10개, 은은한 금빛 꽃다발",
    name: "페레로로쉐 10개 초콜릿 꽃다발",
    points: [
      "8만원 꽃다발에 페레로로쉐 10개를 함께 꽂았어요.",
      "크림 포장에 노랑·화이트 꽃으로 은은하고 고급스러워요.",
      "초콜릿 꽃다발을 처음 선물하신다면 부담 없이 좋아요.",
    ],
  },
  "doll-choco-ferrero15": {
    title: "[옐로] 페레로로쉐 15개, 반짝이는 금빛 꽃다발",
    name: "페레로로쉐 15개 초콜릿 꽃다발",
    points: [
      "8만원 꽃다발에 페레로로쉐 15개를 꽂아 금빛이 반짝여요.",
      "노랑 꽃과 어우러져 화사하고 풍성해요.",
      "졸업·승진·축하 선물로 좋아요.",
    ],
  },
  "doll-choco-ferrero20": {
    title: "[풍성] 페레로로쉐 20개, 황금빛 가득 꽃다발",
    name: "페레로로쉐 20개 초콜릿 꽃다발",
    points: [
      "8만원 꽃다발에 페레로로쉐 20개를 가득 꽂았어요.",
      "받는 순간 눈에 띄는 풍성한 볼륨이에요.",
      "특별한 축하·이벤트 선물로 좋아요.",
    ],
  },
  "doll-choco-silvapink": {
    title: "[프리미엄] 실바핑크 50송이 + 페레로로쉐 10개",
    name: "실바핑크 50송이 페레로로쉐 꽃다발",
    points: [
      "몽글몽글한 핑크 장미 실바핑크 50송이에 페레로로쉐 10개를 더했어요.",
      "한 아름 가득한 핑크빛으로 오래 기억에 남는 꽃다발이에요.",
      "프러포즈·기념일처럼 특별한 날에 좋아요.",
    ],
  },
  "pot-schefflera": {
    title: "[밝은 잎] 컬러 쉐프렐라 화분",
    name: "컬러 쉐프렐라 화분",
    points: [
      "꽃말: 행운·진실",
      "노랑·연둣빛 무늬 잎이 환하게 퍼져 공간을 밝혀 줘요. 키우기 쉬워 식물 초보에게도 좋아요.",
      "추천 용도: 개업·이사·승진 축하, 집들이, 사무실 책상",
    ],
  },
  "pot-orchid-pot-pink": {
    title: "[가득한 행복] 서양란 호접난 화분",
    name: "가득한 행복 호접난 화분",
    points: [
      "꽃말: 행복이 나비처럼 날아온다",
      "꽃봉오리와 꽃이 가득한 핑크 호접난이에요.",
      "크기: 약 지름 30cm × 높이 65cm",
      "추천: 승진·취임·개업 축하, 사무실·매장에 오래 두는 선물",
      "꽃 색·송이 수·화분 모양은 그때 들어오는 난에 따라 달라요. 원하는 색이 있으면 매장에 먼저 문의해 주세요.",
    ],
  },
  "pot-orchid-pot-white": {
    title: "[고마운 마음] 서양란 호접난 화분",
    name: "고마운 마음 호접난 화분",
    points: [
      "꽃말: 행복이 나비처럼 날아온다",
      "흰 꽃잎에 보랏빛 포인트가 들어간 호접난이에요.",
      "크기: 약 지름 20cm × 높이 60cm",
      "추천: 승진·취임·개업 축하, 고마운 분께 드리는 선물",
      "꽃 색·송이 수·화분 모양은 그때 들어오는 난에 따라 달라요. 원하는 색이 있으면 매장에 먼저 문의해 주세요.",
    ],
  },
  "pot-orchid-pot-classic": {
    title: "[애쓴 마음] 서양란 호접난 화분",
    name: "애쓴 마음 호접난 화분",
    points: [
      "꽃말: 행복이 나비처럼 날아온다",
      "진한 핑크 꽃에 싱그러운 초록 잎을 더했어요.",
      "크기: 약 지름 20cm × 높이 55cm",
      "추천: 승진·영전·개업 축하 — 애쓴 마음에 고마움을 전할 때",
      "꽃 색·송이 수·화분 모양은 그때 들어오는 난에 따라 달라요. 원하는 색이 있으면 매장에 먼저 문의해 주세요.",
    ],
  },
  "pot-orchid-pink": {
    title: "[핑크] 호접난 바구니",
    name: "핑크 호접난 바구니",
    points: [
      "꽃말: 행복이 날아온다",
      "화사한 핑크빛 호접난을 라탄 바구니에 담아 포장했어요.",
      "추천 용도: 생일·승진·개업 축하, 부모님·선생님 감사 선물",
      "바구니는 랜덤이라 사진과 디자인이 다를 수 있어요.",
    ],
  },
  "pot-orchid-white": {
    title: "[화이트] 백조 호접난 바구니",
    name: "백조 호접난 바구니",
    points: [
      "꽃말: 행복이 날아온다 — 흰 호접난은 순수·존경의 마음도 담겨요.",
      "백조처럼 맑고 우아한 흰 호접난을 라탄 바구니에 담아 손잡이 투명 가방으로 포장했어요.",
      "추천 용도: 승진·취임·개업 축하, 감사 선물, 집들이",
      "바구니는 랜덤이라 사진과 디자인이 다를 수 있어요.",
    ],
  },
  "xmastree-araucaria": {
    title: "아라우카리아 미니트리",
    name: "아라우카리아 미니트리",
    points: [
      "층층이 예쁜 초록 가지에 크리스마스 장식을 더했어요.",
      "빨간 줄무늬 화이트 토분으로 클래식한 크리스마스 분위기를 완성했어요.",
    ],
  },
  "xmastree-cypress": {
    title: "골드사이프러스 파우치",
    name: "골드사이프러스 파우치",
    points: [
      "싱그러운 연둣빛 잎과 은은한 레몬향!",
      "산타벨트 리본으로 귀엽게 포장한 크리스마스 식물 선물이에요.",
    ],
  },
  "xmastree-poinsettia-mini": {
    title: "포인세티아 미니(10cm~15cm)",
    name: "포인세티아 미니",
    points: [
      "크리스마스를 대표하는 빨간 포인세티아를 손에 쏙 들어오는 미니 사이즈로 준비했어요.",
      "초록 포장과 메리 크리스마스 픽을 더해 가볍게 마음을 전하기 좋아요.",
    ],
  },
  "xmastree-poinsettia-gift": {
    title: "포인세티아 선물용(15cm~20cm)",
    name: "포인세티아 선물용",
    points: [
      "풍성하게 핀 빨간 잎이 연말 분위기를 가득 채워 줘요.",
      "초록 포장에 빨간 리본과 크리스마스 픽을 더한 선물용 사이즈예요.",
    ],
  },
};

const events: Record<EventKind, EventCopy> = {
  institutePromotion: {
    calendarLabel: "승진식",
    shortTitle: (term) => `제${term}기 승진식`,
    title: (term) => `지방자치인재개발원 제${term}기 승진식`,
    highlights: [
      "전국에서 완주로 모이는 자리라 멀리서 오신 분들이 많아 꽃바구니 선호도가 높아요.",
      "무료 승진 토퍼를 함께 제공해 드려요.",
      "받으실 시간은 오전 8시예요.",
    ],
    forEventYes: "네, 승진식 꽃이에요",
    forEventHint: "승진식 꽃이면 무료 승진 토퍼를 넣어드려요.",
    topperTitle: "🎓 승진 토퍼 (무료)",
    topperDescription:
      "토퍼에 들어갈 보내는 분(주시는 분) 이름 또는 팀 이름을 적어주세요. 비워두시면 매장에서 연락드려요.",
  },
  instituteLongCourse: {
    calendarLabel: "수료식",
    shortTitle: () => "장기과정 수료식",
    title: () => "지방자치인재개발원 장기과정 수료식",
    highlights: [
      "무료 수료 토퍼를 함께 제공해 드려요.",
      "과정마다 토퍼가 달라서, 신청서에 수료하신 과정을 꼭 적어주세요.",
      "받으실 시간은 오전 8시예요.",
    ],
    forEventYes: "네, 수료식 꽃이에요",
    forEventHint: "수료식 꽃이면 무료 수료 토퍼를 넣어드려요.",
    topperTitle: "🎓 수료 토퍼 (무료)",
    topperDescription:
      "과정마다 토퍼가 달라서 수료 과정을 꼭 적어주시고, 토퍼에 들어갈 보내는 분(주시는 분) 이름 또는 팀 이름도 적어주세요.",
  },
  pepero: {
    calendarLabel: "빼빼로데이",
    shortTitle: () => "빼빼로데이",
    title: () => "11월 11일 빼빼로데이",
    highlights: [
      "신청서에서 초콜릿을 함께 담으실 수 있어요.",
      "꽃과 초콜릿을 같이 포장해 드려요.",
      "인기 있는 시간대는 미리 마감될 수 있으니 서둘러 예약해 주세요.",
    ],
  },
  christmasEve: {
    calendarLabel: "이브",
    shortTitle: () => "크리스마스이브",
    title: () => "12월 24일 크리스마스이브",
    highlights: [
      "연말 분위기 가득한 꽃다발·꽃바구니로 준비해 드려요.",
      "신청서에서 초콜릿을 함께 담으실 수 있어요.",
      "인기 있는 시간대는 미리 마감될 수 있으니 서둘러 예약해 주세요.",
    ],
  },
  christmas: {
    calendarLabel: "성탄절",
    shortTitle: () => "크리스마스",
    title: () => "12월 25일 크리스마스",
    highlights: [
      "연말 분위기 가득한 꽃다발·꽃바구니로 준비해 드려요.",
      "신청서에서 초콜릿을 함께 담으실 수 있어요.",
      "인기 있는 시간대는 미리 마감될 수 있으니 서둘러 예약해 주세요.",
    ],
  },
};

export const ko = {
  /** html lang 속성 */
  htmlLang: "ko",

  format: {
    /** 60000 → "60,000원" */
    price: (price: number) => `${price.toLocaleString("ko-KR")}원`,
    /** 60000 → "6만원" (상품 이름용) */
    priceShort: (price: number) => `${price / 10000}만원`,
    /** 달력 요일 머리글 (일요일부터) */
    weekdays,
    /** 9, 16, 3(수) → "9. 16(수)" */
    dateShort: (month: number, day: number, weekday: number) => `${month}. ${day}(${weekdays[weekday]})`,
    /** "10월 8일(목)" */
    dateLong: (month: number, day: number, weekday: number) =>
      `${month}월 ${day}일(${weekdays[weekday]})`,
    /** 15 → "오후 3:00" */
    time: (hour: number) => `${period(hour)} ${hour12(hour)}:00`,
    /** 시간 버튼 — 오전/오후 묶음 안에서 15 → "3:00" */
    slotShort: (hour: number) => `${hour12(hour)}:00`,
    /** 오전/오후 시간 버튼 묶음 이름 */
    morning: "오전",
    afternoon: "오후",
    /** "10월 7일(수) 오후 5시" */
    deadline: (dateLong: string, hour: number, minute: number) =>
      `${dateLong} ${period(hour)} ${hour % 12 === 0 ? 12 : hour % 12}시${minute ? ` ${minute}분` : ""}`,
    /** "꽃다발 6만원" */
    itemName: (categoryName: string, priceLabel: string) => `${categoryName} ${priceLabel}`,
    /** "꽃다발 6만원 (1/2)" */
    unitName: (itemName: string, unitNo: number, quantity: number) => `${itemName} (${unitNo}/${quantity})`,
    /** 이름 나열 구분 */
    listSeparator: "·",
  },

  common: {
    optional: "선택",
    close: "접기",
  },

  shop: {
    name: "새순 전주혁신도시점",
    tagline: "예약, 주문제작, 무인픽업도 가능한 24시 무인꽃집.",
  },

  header: {
    siteLink: "소개 ›",
    lookupLink: "예약 조회",
    /** 손님 화면 "맨 위로" 버튼 (2027-01-03 사용자 요청) */
    scrollTop: "맨 위",
    language: "언어",
  },

  hero: {
    title: (categoryNames: string) => `${categoryNames} 예약하기`,
    imageAlt: "새순꽃집 꽃다발",
  },

  categories,
  products,
  events,

  eventBanner: {
    ariaLabel: "특별한 날 예약 안내",
    /** 특별한 날 안내 속 상품 종류별 버튼 (예: "꽃다발 예약하기") */
    book: (categoryName: string) => `${categoryName} 예약하기`,
    later: "다음 일정",
    bookShort: "예약하기",
    /** 배너 버튼을 누르면 받는 날짜가 그날로 정해짐을 알림 */
    dateNote: (date: string) => `아래 버튼을 누르면 받는 날짜가 ${date}로 정해져요.`,
    /** 인재개발원 행사 배너 — 행사 꽃이 아닌 손님용 */
    notForEvent: "인재개발원 행사 꽃이 아니신가요?",
    otherDate: "다른 날짜로 예약하기",
    deadline: (deadline: string) => `${deadline} 전까지 예약해 주세요.`,
  },

  categoryEntry: {
    ariaLabel: "예약할 상품 종류",
    title: "무엇을 예약하시나요?",
    subtitle: "여러 가지를 함께 담아 한 번에 예약할 수도 있어요.",
    photoAlt: (name: string) => `${name} 예시 사진`,
    count: (count: number) => `${count}개 담음`,
    startingFrom: (price: string) => `${price}부터`,
  },

  naverBanner: {
    ariaLabel: "네이버 예약",
    title: "네이버페이로 결제하실 건가요?",
    description: "신청서 없이 네이버 예약에서 바로 예약해요.",
    linkAria: (name: string) => `${name} 네이버 예약`,
  },

  sectionTabs: {
    items: "꽃 고르기",
    dateTime: "날짜·시간",
    reserve: "신청하기",
  },

  productSection: {
    heading: "예약할 상품을 골라주세요",
    subtitle: (categoryNames: string) => `${categoryNames} 모두 함께 담아 한 번에 예약할 수 있어요.`,
    error: "상품을 1개 이상 담아주세요.",
    tabsAria: "상품 종류",
    listAria: (name: string) => `${name} 목록`,
    sortPrice: "금액순",
    graduationPickBadge: "🎓 졸업 추천",
    sortRank: "인기순",
    popular: (labels: string) => `인기 금액: ${labels} 순`,
    photoNote: "* 사진과 동일하게 제작은 어려워요. 색감과 크기 참고용으로 봐주세요.",
    moreSite: (name: string) => `📷 ${name} 사진·설명 더 보기`,
    moreSiteSub: "새순 소개 사이트에서 실제 제작 사례를 볼 수 있어요",
    nextCategory: (name: string) => `${name}도 보러 가기`,
  },

  notice: {
    title: "꼭 확인해 주세요!",
    showFull: "전체 안내 보기",
    hideFull: "전체 안내 접기",
  },

  productOption: {
    photoToggle: (name: string, open: boolean) => `${name} 사진 ${open ? "접기" : "더보기"}`,
    coverAlt: (name: string) => `${name} 대표 사진`,
    photoCount: (count: number) => `사진 ${count}`,
    photoAlt: (name: string, index: number) => `${name} 실제 제작 사진 ${index}`,
    morePhotos: "사진 더 보기",
    morePhotosSub: "새순 소개 사이트로 이동",
    quantity: (name: string) => `${name} 수량`,
    decrease: (name: string) => `${name} 빼기`,
    increase: (name: string) => `${name} 더하기`,
    /** 상품 제목 위·사진 위 표시 (data/products의 highlight) */
    highlight: { best: "👑 BEST", pick: "👍 추천" },
    /** 상품 딱지 (data/products의 sticker) — freeDelivery는 전주 전 지역 10만원 이상 무료배송 기준과 같음 */
    sticker: { freeDelivery: "🚚 전주 전지역 무료배송!", easyGift: "💝 부담 없는 선물" },
  },

  dateTime: {
    headingDate: "날짜",
    headingTime: "시간을 선택해 주세요",
    sameDayRule: `당일 예약은 받으실 시간 ${SAME_DAY_LEAD_HOURS}시간 전까지 가능해요.`,
    closeRule: `오후 ${ORDER_CLOSE_HOUR - 12}시가 되면 다음날 오전 ${ORDER_OPEN_HOUR}시까지는 예약할 수 없어요 (토·일·공휴일은 낮 12시까지).`,
    /** 당일 예약 불가 기간 안내 (2026-12-20 사용자 요청) — 월·일 숫자 */
    noSameDay: (dates: string) => `${dates}에 받으시는 꽃은 당일 예약이 안 돼요. 전날까지 예약해 주세요.`,
    errorDate: "받으실 날짜를 선택해 주세요.",
    errorTime: "받으실 시간을 선택해 주세요.",
    /** 인재개발원 행사 날 — "행사 꽃인가요?"에 답하기 전 (2026-12-15 사용자 요청: 일반 손님이 8시만 보여 헤맴) */
    forEventFirst: "위 질문에 먼저 답해 주시면 받으실 시간을 고를 수 있어요.",
    errorForEvent: "행사 꽃인지 일반 예약인지 골라 주세요.",
    eventQuick: "특별한 날 바로 선택",
    pickDateFirst: "날짜를 먼저 선택하면 시간을 고를 수 있어요.",
    eventSlots: (shortTitle: string) => `${shortTitle} 시간`,
    prevMonth: "이전 달",
    nextMonth: "다음 달",
    today: "오늘",
    dayAria: (month: number, day: number, label: string | undefined, isToday: boolean) =>
      `${month}월 ${day}일${label ? ` ${label}` : ""}${isToday ? " 오늘" : ""}`,
  },

  reserve: {
    heading: "예약 정보를 입력해 주세요",
    ordererName: "예약자 성함",
    ordererNamePlaceholder: "성함을 입력해 주세요",
    ordererPhone: "예약자 연락처",
    phonePlaceholder: "010-0000-0000",
    phoneTitle: "연락처를 다시 확인해 주세요. (예: 010-1234-5678)",
    /** 지난 예약 정보로 미리 채움 (이 휴대폰에만 저장) */
    prefilled: "지난 예약 정보로 미리 채웠어요. 다르면 고쳐 주세요.",
    prefilledForget: "지우기",
  },

  /** 작성하던 예약 이어서 하기 (이 휴대폰에만 저장, 3일 보관) */
  draft: {
    title: "작성하던 예약이 있어요",
    body: "담아 두신 내용 그대로 이어서 할 수 있어요.",
    resume: "이어서 하기",
    discard: "새로 시작",
  },

  /** 신청서 "초콜릿 추가" — 종류·금액은 data/chocolates.ts */
  chocolate: {
    title: "초콜릿·인형 추가",
    description: "꽃과 함께 선물하는 달콤함과 귀여움 — 원하는 만큼 담아주세요.",
    /** 초콜릿 칸 안 인형 단품 묶음 제목 (2026-11-17) */
    dollHeading: "치이카와 인형",
    /** "함께?" 창에서 인형 아래 초콜릿 묶음 제목 */
    chocolateHeading: "초콜릿",
    photoAlt: (name: string) => `${name} 사진`,
    /** 초콜릿을 안 담고 예약하기를 눌렀을 때 한 번 뜨는 창 */
    prompt: {
      title: "초콜릿·인형도 함께 보내시겠어요?",
      description: "초콜릿은 1,500원부터, 치이카와 인형은 8,000원이에요. 꽃과 함께 예쁘게 포장해 드려요.",
      submitWithout: "괜찮아요, 이대로 예약",
      submitWith: (count: number) => `${count}개 담고 예약하기`,
      close: "닫기",
    },
    items: {
      "happyhippo-1": { name: "해피히포 1개", note: "맛도 있고 인기 있는 킨더 해피히포예요." },
      "ferrero-1": { name: "페레로로쉐 1개", note: "꽃다발에 꽂아 드리는 막대 포장이에요." },
      "kinderjoy-1": { name: "킨더조이 1개", note: "장난감이 들어 있어 아이 선물로 좋아요." },
      "happyhippo-10": { name: "해피히포 10개", note: "기념일 추천 — 10개를 함께 꽂아 드려요." },
      "ferrero-10": { name: "페레로로쉐 10개", note: "신경 쓴 기념일 추천 — 10개를 함께 꽂아 드려요." },
      shoppingbag: { name: "꽃다발 쇼핑백", note: "들고 다니거나 잠시 세워 두기 편해요." },
      "doll-chiikawa": { name: "치이카와 인형", note: "어떤 꽃에도 함께 꽂아 드려요." },
      "doll-hachiware": { name: "하치와레 인형", note: "어떤 꽃에도 함께 꽂아 드려요." },
      "doll-usagi": { name: "우사기 인형", note: "어떤 꽃에도 함께 꽂아 드려요." },
      "dollset-chiikawa": { name: "치이카와 인형 + 뜨개 하트 2개", note: "빨간 뜨개꽃 하트 2개와 인형을 함께 꽂아 드려요." },
      "dollset-hachiware": { name: "하치와레 인형 + 뜨개 하트 2개", note: "빨간 뜨개꽃 하트 2개와 인형을 함께 꽂아 드려요." },
      "dollset-usagi": { name: "우사기 인형 + 뜨개 하트 2개", note: "빨간 뜨개꽃 하트 2개와 인형을 함께 꽂아 드려요." },
    },
    /** 꽃다발 목록 맨 위 쇼핑백 칸 (이름은 items.shoppingbag, 금액·사진은 data/chocolates.ts) */
    bag: {
      badge: "함께 담기",
      points: [
        "꽃다발이 쏙 들어가는 투명 쇼핑백이에요",
        "이동과 보관에 편리해요 — 꽃이 눌리지 않아요",
        "세워 둘 수 있어 차 안·식당에서도 편해요",
      ],
    },
  },

  summary: {
    items: "담은 상품",
    itemsEmpty: "예약할 상품을 담아주세요",
    schedule: "날짜·시간",
    scheduleEmpty: "날짜와 시간을 선택해 주세요",
    total: (count: number) => `총 ${count}개`,
  },

  color: {
    label: "원하는 색감",
    options: {
      auto: "알아서",
      bright: "화사하게",
      anniversary: "기념일에 어울리게",
      pink: "핑크톤",
      warm: "따듯한계열",
      soft: "은은한 색감",
      other: "기타",
    },
    otherAria: "원하는 색감 직접 입력",
    otherPlaceholder: "원하는 색감을 적어주세요",
  },

  /** 받는 방법 — 매장 픽업 / 배송 (예약 전체에 한 번) */
  receive: {
    title: "받는 방법",
    methods: {
      pickup: { label: "매장에서 픽업", description: "새순 전주혁신도시점" },
      delivery: { label: "배송", description: "원하시는 곳으로 보내드려요" },
    },
    feeTitle: "배송비는 배송지까지 거리로 계산돼요. 받는 분 칸에 배송지를 적으면 아래 배송비 칸에 바로 나와요.",
    /** 무료배송 기준 — 금액은 data/reservationOptions의 deliveryFreeRules */
    freeRules: {
      institute: (price: string) => `지방자치인재개발원·농촌진흥청·국립농업과학원 등 기관, 기지로 77: ${price} 이상 무료배송`,
      nearby: (price: string) => `이서면·전주혁신도시·만성동: ${price} 이상 무료배송`,
      jeonju: (price: string) => `전주 전 지역: ${price} 이상 무료배송`,
    },
    feeContact: "배송비는 예약할 때 상품 금액과 함께 결제돼요.",
    /** 저녁·새벽 배송 할증 (2026-12-29 사용자 요청) — 무료배송 기준과 관계없이, 붙으면 문자 안내 */
    nightSurcharge: (evening: string, morning: string) =>
      `저녁 6·7시에 받는 배송은 ${evening}, 아침 8시에 받는 배송은 ${morning} 할증이 붙고, 무료배송 기준을 넘어도 배송비가 있어요. (기관·학교 배송은 제외)`,
    /** 무료배송 기준 상자 (픽업/배송 고르기 전에, 2026-12-29) */
    freeTitle: "무료배송 기준 — 받는 방법을 고르기 전에 확인해 주세요",
    ruleMet: "무료배송",
    ruleShort: (price: string) => `${price} 더 담으면 무료`,
    currentTotal: (price: string) => `지금 담은 금액: ${price}`,
    pickupFree: "매장 픽업은 배송비가 없어요.",
    addressGuide: "꽃다발·꽃바구니 배송지는 아래 '받는 분' 칸에 적어주세요.",
  },

  /** 배송비 계산 (2026-12-29 사용자 요청, 2027-01-01 새순 요금표 — 거리·평일/주말) — 예약할 때 함께 결제 */
  deliveryQuote: {
    title: "배송비",
    intro: "배송지까지 거리로 배송비를 계산해요. 주소와 날짜·시간을 고르면 자동으로 나오고, 예약할 때 상품 금액과 함께 결제돼요.",
    tableLine: (rows: string, perKm: string, redDay: string) =>
      `매장에서 거리 기준 (평일) ${rows} · 17km 넘으면 1km마다 +${perKm} · 토·일·공휴일은 +${redDay}`,
    tableRow: (km: number, price: string) => `${km}km까지 ${price}`,
    legKm: (km: number) => `약 ${km}km`,
    pickupLabel: "픽업 시간 (기사님이 매장에서 꽃을 가져가는 시간)",
    pickupOption: (time: string, minutesBefore: number) =>
      `${time} — 받는 시간 ${minutesBefore >= 60 ? `${Math.floor(minutesBefore / 60)}시간` : ""}${minutesBefore % 60 ? ` ${minutesBefore % 60}분` : ""} 전`,
    pickupNote: "받는 시간보다 최소 1시간 전이어야 해요. 배송비는 받는 시간이 아니라 이 픽업 시간 기준으로 계산돼요.",
    noPickupOptions: "지금은 고를 수 있는 픽업 시간이 없어요. 받는 시간을 더 늦게 골라 주세요.",
    needSchedule: "받는 날짜·시간을 먼저 골라 주세요.",
    needAddress: "아래 받는 분 칸에 배송지를 먼저 적어 주세요.",
    calculate: "배송비 계산하기",
    calculating: "계산 중…",
    legFree: "무료배송",
    storeCovered: (quick: string, covered: string) =>
      `거리가 멀어서 배송비 할증이 있어요. 일부는 새순이 부담해요. (배송비 ${quick} 중 ${covered} 새순 부담)`,
    total: (price: string) => `배송비 합계 ${price}`,
    payTotal: (items: string, fee: string, total: string) => `결제 금액: 상품 ${items} + 배송비 ${fee} = ${total}`,
    estimated: "14일보다 먼 예약이라 지금 시각 기준 예상 금액이에요.",
    stale: "주소·시간·상품이 바뀌었어요. 배송비를 다시 계산해 주세요.",
    failed: "배송비를 계산하지 못했어요. 이대로 예약하시면 매장이 배송비를 문자로 안내드려요.",
    addressNotFound: (address: string) => `'${address}' 주소를 찾지 못했어요. [주소 찾기]로 다시 골라 주세요.`,
    busy: "잠시 후 다시 눌러 주세요.",
    needQuote: "[배송비 계산하기]를 눌러 배송비를 먼저 확인해 주세요.",
    pickupInvalid: "픽업 시간을 다시 골라 주세요. (받는 시간보다 1시간 이상 전, 지금부터 30분 뒤 이후)",
    changed: (price: string) => `배송비가 ${price}(으)로 다시 계산됐어요. 확인 후 다시 예약해 주세요.`,
    testBadge: "🧪 시험 서버 금액이에요 (실제 금액 아님)",
  },

  orchidDelivery: {
    title: "호접난 받는 방법",
    restaurantTitle: "호접난 배송 식당",
    restaurantFree: "전주 상견례 식당 무료배송",
    restaurant: "식당",
    restaurantOther: "기타 (직접 입력)",
    restaurantOtherPlaceholder: "식당 이름 또는 배송지 주소",
    reservationName: "식당에 예약된 이름",
    reservationNameOptional: "식당에 예약된 이름 (식당일 때만)",
    reservationNamePlaceholder: "식당 예약자 성함 (예: 김신랑)",
    timeNote: "선택하신 날짜·시간에 맞춰 식당에 도착하도록 보내드려요.",
    describePickup: "매장에서 픽업",
    describeRestaurant: (restaurant: string, reservationName: string) =>
      `${restaurant}(으)로 배송${reservationName ? ` · 예약자 ${reservationName}` : ""}`,
  },

  /** 호접난 배송 식당 표시 이름 (한국어 이름 → 이 언어 표기) */
  restaurants: {
    호남각: "호남각",
    궁: "궁",
    고궁담: "고궁담",
  },

  recipient: {
    /** 토퍼가 들어가는 꽃에 메시지를 더 넣으려 할 때 먼저 묻는 창 (2026-12-17 사용자 요청) */
    topperMessagePrompt: {
      title: "토퍼에 축하 문구가 들어가요!",
      body: "메시지를 또 추가하실 건가요? 메시지가 많아지면 꽃 디자인이 복잡해져요.",
      keepNone: "메시지 없이 할게요",
      addAnyway: "그래도 메시지 추가할게요",
    },
    title: "받는 분·메시지",
    guide: "꽃다발은 인쇄된 메모지 부착, 꽃바구니는 리본글씨 또는 블랙보드, 호접난은 블랙보드로 가능해요.",
    empty: "상품을 담으면 받는 분과 메시지를 적을 수 있어요.",
    bulkAria: "받는 분·메시지 한 번에 바꾸기",
    allSame: "모두 같음",
    allSameDescription: "받는 분·메시지 한 번만 입력",
    allSeparate: "모두 따로",
    allSeparateDescription: "상품마다 각각 입력",
    mixed: "일부만 따로 입력 중이에요. 버튼을 누르면 모든 상품에 한 번에 적용돼요.",
    recipientTitle: "받는 분",
    sameRecipient: "앞 상품과 같음",
    sameAsOrderer: "예약자와 같음",
    ordererEmpty: "위에 예약자 성함·연락처를 먼저 적어주세요",
    deliveryRequired: "배송은 받는 분 성함·연락처·배송지를 꼭 적어주세요.",
    nameAria: "받는 분 성함",
    namePlaceholder: "받는 분 성함 (픽업자가 다를 때)",
    namePlaceholderDelivery: "받는 분 성함",
    phoneAria: "받는 분 연락처",
    phonePlaceholder: "받는 분 연락처 010-0000-0000",
    addressAria: "배송지 주소",
    addressPlaceholder: "배송지 주소 ([주소 찾기]로 검색)",
    addressDetailAria: "상세주소",
    addressDetailPlaceholder: "상세주소 (동·호수, 층, 건물명 등)",
    addressDetailHint: "[주소 찾기]로 주소를 고른 뒤, 아래 칸에 동·호수를 적어 주세요. (상세주소가 없으면 비워 두세요)",
    addressSearch: "🔍 주소 찾기",
    addressSearchTitle: "도로명 주소 찾기",
    addressSearchClose: "닫기",
    addressSearchHint: "[주소 찾기]로 주소를 고른 뒤, 이어서 동·호수를 적어 주세요.",
    addressSearchFailed: "주소 찾기를 열지 못했어요. 주소를 직접 적어 주세요.",
    messageTitle: "메시지",
    sameMessage: (categoryName: string) => `앞 ${categoryName} 메시지와 같음`,
    describeEmpty: "입력 안 함 (예약자가 픽업)",
    /** 배송 + "앞 상품과 같음"인데 앞 칸이 비었을 때 (예전엔 "예약자가 픽업"으로 보여 헷갈림) */
    copiedEmptyDelivery: "앞 상품 받는 분 칸을 먼저 적어주세요",
  },

  /** 특별한 날 무료 토퍼 — 제목·안내·예 버튼은 행사 종류마다 events[kind] */
  topper: {
    /** 특별한 날 고르면 "○○ 꽃인가요?" — 예일 때만 토퍼 칸 */
    forEventQuestion: (title: string) => `${title} 꽃인가요?`,
    forEventNo: "아니요, 일반 예약이에요",
    /** 예/아니요 버튼 아래 작은 글씨 — 고를 수 있는 시간 */
    forEventYesSub: (time: string) => `${time}에 받기`,
    forEventNoSub: (from: string, to: string) => `평소처럼 ${from}~${to} 중 선택`,
    /** 받는 분 이름·직급을 적는 분이 많아서 한 칸(보내는 분 이름 또는 팀)으로 합치고 경고를 붙임 (2026-09-29) */
    senderAria: "토퍼에 넣을 보내는 분 이름 또는 팀 이름",
    senderPlaceholder: "보내는 분 이름 또는 팀 (예: 총무과 일동)",
    senderWarning: "⚠️ 받는 분(축하받는 분) 이름·직급이 아니에요!",
    /** 수료식이면 "토퍼 · 고위정책과정 · 총무과 일동" */
    describe: (sender: string, course = "") => `토퍼 · ${[course, sender].filter(Boolean).join(" · ") || "미입력 (매장에서 연락)"}`,
    /** 장기과정 수료식만 — 과정마다 토퍼가 달라서 필수 (2026-11-24) */
    courseAria: "토퍼에 넣을 수료 과정",
    coursePlaceholder: "수료 과정 (필수, 예: 고위정책과정)",
  },

  message: {
    typeAria: "메시지 방식",
    types: {
      none: "없음",
      memo: "인쇄된 메모지 부착",
      ribbon: `리본글씨 (양쪽 문구, 한 쪽에 ${RIBBON_MAX_LENGTH}자 내외)`,
      blackboard: `블랙보드 칠판 (띄어쓰기 포함 ${BLACKBOARD_MAX_LENGTH}자 이내)`,
    },
    memoAria: "메모지 문구",
    memoPlaceholder: "메모지에 인쇄할 문구를 적어주세요",
    ribbonLeftAria: "리본 한쪽 문구",
    ribbonLeftPlaceholder: `한쪽 문구 (${RIBBON_MAX_LENGTH}자 내외)`,
    ribbonRightAria: "리본 다른 쪽 문구",
    ribbonRightPlaceholder: `다른 쪽 문구 (${RIBBON_MAX_LENGTH}자 내외)`,
    presetsAria: "블랙보드 문구",
    custom: "직접 입력",
    customAria: "블랙보드 문구 직접 입력",
    customPlaceholder: `블랙보드에 적을 문구를 자유롭게 적어주세요 (띄어쓰기 포함 ${BLACKBOARD_MAX_LENGTH}자 이내)`,
    /** 외국어 화면에서 선택지 아래 보여줄 "실제로 적히는 한국어 문구" 머리말 — 한국어는 빈 문자열(표시 안 함) */
    writtenInKorean: "",
    describeNone: "없음",
    describeMemo: (text: string) => `메모지 · ${text || "(문구 미입력)"}`,
    describeRibbon: (left: string, right: string) => `리본 · ${left || "-"} / ${right || "-"}`,
    describeBlackboard: (text: string) => `블랙보드 · ${text || "(문구 미입력)"}`,
  },

  /** 블랙보드 문구 선택지 이름 (실제로 적히는 한국어 문구는 reservationOptions) */
  blackboardPresets: {
    auto: "알아서 써주세요",
    love: "사랑으로 키워주셔서 감사합니다. 믿음과 배려로 행복한 가정을 이루겠습니다.",
    devotion: "지금까지의 사랑과 헌신에 감사드립니다. 서로 베풀며 잘 살겠습니다.",
    happiness: "호접난의 꽃말처럼 늘 사랑과 행복이 가득한 가정을 이루겠습니다.",
  },

  payment: {
    legend: "결제 방법",
    methods: {
      bank: {
        label: "계좌이체",
        description: "입금 확인 후 완료",
        complete: "입금이 되어야 예약이 완료됩니다.",
      },
      card: {
        label: "카드 결제",
        description: "법인카드(전화로 카드번호) · 매장 결제",
        complete: "매장에서 연락드리면 카드번호와 유효기간을 알려주세요. 결제가 되어야 예약이 완료됩니다.",
      },
      paypal: {
        label: "PayPal",
        description: "해외 결제 · 수수료 10%",
        complete: "매장에서 PayPal 결제 요청을 이메일로 보내드려요. 결제가 되어야 예약이 완료됩니다.",
      },
    },
    cardGuide: [
      "예약 확인 후 매장에서 연락드려요.",
      "통화로 카드번호와 유효기간을 알려주시면 결제해 드려요.",
      "카드번호는 이 신청서에 적지 마세요.",
    ],
    cardPayerTitle: "카드 결제하실 분 연락처",
    cardPayerDescription: "예약자 연락처와 카드 결제하실 분의 연락처가 다르면 아래에 적어주세요.",
    cardPayerOptions: { same: "예약자와 동일합니다", other: "예약자와 다릅니다" },
    cardPayerAria: "카드 결제하실 분 성함·연락처",
    cardPayerPlaceholder: "결제하실 분 성함과 연락처 (예: 김결제 010-1234-5678)",
    cashReceiptTitle: "현금영수증·세금계산서",
    cashReceiptOptions: { none: "신청 안 함", income: "소득공제", expense: "지출증빙", taxInvoice: "세금계산서" },
    cashReceiptInputs: {
      income: { placeholder: "휴대폰 번호 010-0000-0000", title: "휴대폰 번호를 확인해 주세요. (예: 010-1234-5678)" },
      expense: { placeholder: "사업자등록번호 000-00-00000", title: "사업자등록번호 10자리를 확인해 주세요. (예: 123-45-67890)" },
      taxInvoice: { placeholder: "사업자등록번호 또는 고유번호 000-00-00000", title: "사업자등록번호(또는 고유번호) 10자리를 확인해 주세요. (예: 123-45-67890)" },
    },
    cashReceiptNumberAria: (label: string) => `${label} 번호`,
    taxInvoiceCompanyPlaceholder: "상호(기관명)",
    taxInvoiceEmailPlaceholder: "세금계산서 받을 이메일",
    taxInvoiceNote: "입금이 확인되면 적어주신 이메일로 세금계산서를 보내드려요.",
    naverNote: "네이버페이 결제는 네이버 예약에서 따로 예약해 주세요.",
    naverLink: "네이버 예약 바로가기 ›",
    /** 해외 결제 안내 — 외국어 화면에서는 결제 방법 위에 크게 */
    overseasTitle: "해외에서 결제하시나요?",
    overseasBody: "PayPal로 결제할 수 있어요. 상품·배송 금액에 수수료 10%가 추가돼요.",
    paypalGuide: [
      "예약 확인 후 매장에서 아래 이메일로 PayPal 결제 요청을 보내드려요.",
      "상품·배송 금액에 PayPal 수수료 10%가 추가돼요.",
    ],
    paypalProducts: "상품 금액",
    paypalFee: (percent: number) => `수수료 ${percent}%`,
    paypalTotal: "PayPal 결제 금액",
    paypalEmail: "PayPal 결제 요청 받을 이메일",
    paypalEmailPlaceholder: "name@example.com",
  },

  bankCard: {
    title: "입금 계좌",
    /** 입금 기한 (2026-11-30 — 지나면 자동 취소, lib/autoCancel) */
    deadline: (deadline: string) => `⏰ ${deadline}까지 입금해 주세요. 기한이 지나면 예약이 자동 취소돼요.`,
    bank: "농협",
    holderNote: (holder: string) => `${holder} · 입금자명과 예약자명이 다를 경우 반드시 알려주세요`,
    copy: "계좌 복사",
    copied: "복사됨 ✓",
  },

  documents: {
    toggle: "견적서·거래명세표가 필요해요",
    description: "회사·기관 행사 등 증빙이 필요하면 체크해 주세요. 신청을 마치면 완료 화면에서 바로 PDF 파일로 받을 수 있어요.",
    groupAria: "필요한 서류",
    options: { quote: "견적서", statement: "거래명세표" },
    companyAria: "상호·기관명",
    companyPlaceholder: "상호·기관명 (공급받는 자)",
    businessNumberAria: "사업자등록번호",
    businessNumberPlaceholder: "사업자등록번호 (선택) 000-00-00000",
    businessNumberTitle: "사업자등록번호 10자리를 확인해 주세요. (예: 123-45-67890)",
    panelTitle: "요청하신 서류",
    download: (title: string) => `⬇ ${title} PDF 다운로드`,
    downloading: "파일 만드는 중…",
    downloadNote: "누르면 PDF 파일이 바로 저장돼요. 휴대폰은 '다운로드' 폴더(아이폰은 파일 앱)에서 찾을 수 있어요. 이 화면을 닫기 전에 저장해 주세요.",
    editNames: "✏️ 서류 상품명 고치기",
    editNamesNote: "견적서·거래명세표에 적힐 상품명을 원하는 대로 바꿀 수 있어요. 비워 두면 원래 이름이 들어가요. 금액·수량은 바뀌지 않아요.",
    editNamesClose: "고치기 닫기",
    editNameAria: (original: string) => `${original} 대신 적을 상품명`,
    downloadFailed: `파일을 받지 못했어요. 다시 눌러보고, 카카오톡 등 앱 안에서 열었다면 Safari·Chrome에서 시도해 주세요. 계속 안 되면 매장(${businessInfo.phone})으로 연락해 주세요.`,
    tabsAria: "서류 종류",
    /** 외국어 화면에서만 — 서류는 한국어로 작성됨 */
    koreanOnly: "",
  },

  complete: {
    title: "작성이 완료되었습니다! 🎉",
    receiptNumber: (no: string) => `접수번호 ${no}`,
    receiptNote: "예약 조회·취소할 때 필요한 번호예요. 아래 버튼으로 보관해 두세요.",
    homeButton: "🏠 처음 화면으로",
    detailsTitle: "예약 내용",
    nextTitle: "이제 이렇게 해 주세요",
    orderer: (name: string, phone: string) => `예약자 ${name} · ${phone}`,
    reminder: "예약 시간이 되기 전에 예약자 연락처로 안내 문자를 보내드려요.",
    paymentMethod: (label: string) => `결제 방법 · ${label}`,
    cashReceipt: (label: string, number: string) => `현금영수증 · ${label} ${number}`,
    taxInvoice: (company: string, number: string, email: string) => `세금계산서 · ${company} ${number} · ${email}`,
    cardPayer: (contact: string) => `결제하실 분 · ${contact}`,
    cardPayerSame: "예약자와 동일",
    paypal: (amount: string, email: string) => `PayPal 결제 금액 ${amount} · 결제 요청 받을 이메일 ${email}`,
    orchidDelivery: (text: string) => `호접난 받는 방법 · ${text}`,
    receiveMethod: (label: string) => `받는 방법 · ${label}`,
    recipient: (text: string) => `받는 분 · ${text}`,
    address: (text: string) => `배송지 · ${text}`,
    message: (text: string) => `메시지 · ${text}`,
  },

  /** 신청 완료 화면 — 예약 내용을 카카오톡 등으로 나에게 보내기 */
  share: {
    kakao: "카카오톡으로 나에게 보내기",
    kakaoHint: "공유 창에서 '나와의 채팅'을 고르면 내 카톡에 저장돼요.",
    other: "예약 내용 복사·다른 앱으로 보내기",
    copied: "예약 내용을 복사했어요. 카톡 '나와의 채팅' 등에 붙여넣어 보관하세요.",
    failed: "보내지 못했어요. 이 화면을 캡처해 두세요.",
    title: (shopName: string) => `[${shopName}] 예약 접수 완료`,
    receipt: (no: string) => `접수번호 ${no}`,
    /** 카톡·복사 글 맨 아래 — 취소할 때 접수번호를 직접 넣어야 함 */
    receiptNote: "※ 예약 조회·취소할 때 접수번호가 필요해요. 이 메시지를 보관해 주세요.",
    items: (first: string, others: number) => (others > 0 ? `${first} 외 ${others}건` : first),
    total: (price: string) => `합계 ${price}`,
    bank: (bank: string, number: string, holder: string) => `입금 계좌: ${bank} ${number} (${holder})`,
    payment: (label: string) => `결제: ${label}`,
    lookupButton: "예약 조회·취소",
    bookButton: "새순 예약하기",
  },

  submitBar: {
    empty: "상품과 날짜·시간을 선택해 주세요",
    submit: "예약하기",
  },

  privacy: {
    consentLabel: "[필수] 개인정보 수집·이용에 동의합니다",
    consentHint: "체크해야 예약할 수 있어요",
    consentError: "아직 체크하지 않았어요. 여기를 체크한 뒤 예약 버튼을 다시 눌러 주세요.",
    showDetails: "내용 보기",
    hideDetails: "접기",
    items: [
      {
        title: "수집 항목",
        body: "예약자 성함·연락처(필수), 받는 분 성함·연락처·배송지 주소, 메시지 문구, 승진·수료 토퍼에 넣을 보내는 분 이름 또는 팀 이름·수료 과정, 호접난 배송 식당·식당 예약 이름, 현금영수증 번호, 세금계산서 사업자(고유)번호·상호·이메일, 카드 결제하실 분 연락처, PayPal 결제 요청 이메일, 서류에 적을 상호·사업자등록번호, 입금 후 예약 취소 시 환불받을 은행명·계좌번호·예금주 (해당하는 경우)",
      },
      {
        title: "이용 목적",
        body: "예약 접수·확인 연락, 상품 제작 및 픽업·배송, 결제 확인, 현금영수증·세금계산서·견적서·거래명세표 발급, 예약 취소 시 환불",
      },
      {
        title: "보유 기간",
        body: "상품 전달 후 1년간 보관 후 파기 (관계 법령에 따라 보존이 필요한 정보는 해당 기간 동안 보관)",
      },
    ],
    refusal: "동의를 거부할 수 있으나, 거부하시면 온라인 예약이 어렵습니다. 전화나 네이버 예약을 이용해 주세요.",
    policyLink: "개인정보 처리방침 전체 보기 ›",
    /** [선택] 광고 문자 수신 동의 (2026-11-30) — 처리방침은 data/privacy.ts 와 같이 */
    marketingLabel: "[선택] 할인·이벤트 안내 문자 받기",
    marketingBody:
      "새순의 할인·이벤트·기념일 안내를 예약자 연락처로 문자로 보내드려요. 이용 항목: 예약자 성함·연락처, 예약 날짜·상품. 동의를 철회하실 때까지(마지막 예약 후 2년이 지나면 파기) 이용합니다. 동의하지 않아도 예약할 수 있고, 매장에 말씀하시면 언제든 받지 않을 수 있어요.",
  },

  submit: {
    saving: "신청을 저장하고 있어요…",
    unavailable: `지금은 온라인 신청을 받을 수 없어요. 전화(${businessInfo.phone})나 네이버 예약을 이용해 주세요.`,
    failed: `신청을 저장하지 못했어요. 잠시 후 다시 시도하거나 전화(${businessInfo.phone})로 연락해 주세요.`,
  },

  /** 손님 상담 (2027-01-01 사용자 요청, 무료 버튼식) — 오른쪽 아래 버튼. 질문은 storeInfo faq + 아래 topics */
  chat: {
    open: "💬 문의",
    title: "새순 자주 묻는 질문",
    close: "닫기",
    intro: "안녕하세요! 궁금한 질문을 눌러 보세요.",
    more: "다른 질문도 볼까요?",
    notListed: "원하는 질문이 없으면 전화나 카카오톡으로 편하게 물어봐 주세요.",
    call: "📞 전화하기",
    kakao: "💛 카카오톡 상담",
    reset: "처음부터",
    topics: {
      deliveryFee: "배송비는 얼마예요?",
      pickup: "픽업은 어떻게 해요?",
      payment: "결제는 어떻게 해요?",
      location: "매장 위치·영업 시간이 궁금해요",
      deadline: "입금은 언제까지 해야 해요?",
    },
    pickupAnswer: "예약한 시간 전에 완성 사진을 문자로 보내드려요. 사진을 받으신 뒤 24시간 언제든 매장 안 유리창 쪽(카운터 쪽) 무인 픽업 장소에서 찾아가시면 돼요. 예약 시간보다 조금 이르거나 늦어도 괜찮아요.",
    paymentAnswer: "신청서에서 계좌이체·카드 결제·PayPal(해외) 중에 고르실 수 있어요. 예약하면 예약 전용 입금 계좌나 카드 결제창이 열리고, 입금·결제가 확인되면 자동으로 확정돼요. 법인카드는 매장이 연락드려 전화로 결제해요. 신청서에는 카드번호를 적지 않아요.",
    deadlineAnswer: "보통 신청 후 24시간 안에 입금해 주세요(받는 시간이 가까우면 더 짧아요). 정확한 기한은 예약 완료 화면과 [예약 조회]에 빨간 글씨로 나오고, 기한까지 입금이 없으면 예약이 자동 취소돼요.",
    coverLine: (min: string, max: string) => `배송지 한 곳에 꽃 ${min} 이상이면 배송비 ${max}까지는 새순이 부담해요.`,
    addressLine: (address: string, landmark: string) => `주소: ${address} (${landmark})`,
  },

  footer: {
    /** 사업자 정보 한 줄 (전자결제 심사 요건 — 값은 data/shop의 businessInfo) */
    business: { tradeName: "상호", representative: "대표", businessNumber: "사업자등록번호", phone: "전화" },
    /** 배달 지역 한 줄 (구글 검색에도 쓰임) */
    area: "전주·완주 꽃배달 · 지방자치인재개발원(승진식·수료식) 꽃배달 · 전주혁신도시 24시 무인꽃집",
    /** 상황별 꽃 한 줄 (구글 검색에도 쓰임) */
    occasions: "전주 꽃다발·꽃바구니 · 생일·기념일·프로포즈 꽃 · 어버이날·스승의날·졸업식·입학식 꽃 · 칠순·팔순·환갑 꽃바구니 · 상견례 선물 호접난 · 승진·퇴임 축하 꽃 · 기업 전문꽃집 · 기업·공공기관 행사 꽃장식·꽃배달",
    /** 기념일 꽃 한 줄 (구글 검색에도 쓰임) */
    seasons: "발렌타인데이·화이트데이·로즈데이·빼빼로데이·크리스마스 꽃다발·꽃배달",
    /** 주제별 소개 페이지 링크 (페이지 내용은 한국어 — data/guidePages) */
    guidesTitle: "꽃 안내",
    guides: {
      occasions: "생일·어버이날·졸업식·칠순 꽃",
      orchid: "상견례 선물 호접난",
      institute: "지방자치인재개발원 승진식·수료식 꽃",
      business: "기업·공공기관 행사 꽃",
    },
    privacy: "개인정보 처리방침",
    refund: "취소·환불 정책",
  },

  /** 서버에서 다시 검사할 때의 안내 */
  validation: {
    unreadable: "예약 정보를 읽을 수 없어요.",
    privacy: "개인정보 수집·이용에 동의해 주세요.",
    ordererName: "예약자 성함을 입력해 주세요.",
    ordererPhone: "예약자 연락처를 다시 확인해 주세요.",
    unknownProduct: "없는 상품이 포함되어 있어요. 페이지를 새로고침해 주세요.",
    quantity: "상품 수량을 다시 확인해 주세요.",
    duplicateProduct: "상품 정보가 중복되었어요.",
    noItems: "상품을 1개 이상 담아주세요.",
    schedule: "날짜와 시간을 선택해 주세요.",
    scheduleClosed: "선택한 시간은 지금 예약할 수 없어요. 날짜·시간을 다시 골라주세요.",
    deliveries: "받는 분·메시지 정보를 다시 확인해 주세요.",
    recipientName: "배송받으실 분 성함을 적어주세요.",
    recipientPhone: "받는 분 연락처를 다시 확인해 주세요.",
    recipientAddress: "배송지 주소를 적어주세요.",
    topperCourse: "수료식 토퍼에 넣을 수료 과정을 적어주세요.",
    orchidRestaurant: "호접난을 배송할 식당 이름(또는 주소)을 적어주세요.",
    orchidReservationName: "식당에 예약된 이름을 적어주세요.",
    cashReceiptPhone: "현금영수증 휴대폰 번호를 확인해 주세요.",
    cashReceiptBusiness: "현금영수증 사업자등록번호를 확인해 주세요.",
    taxInvoiceBusiness: "세금계산서 사업자등록번호(또는 고유번호)를 확인해 주세요.",
    taxInvoiceCompany: "세금계산서 상호(기관명)를 적어주세요.",
    taxInvoiceEmail: "세금계산서 받을 이메일을 확인해 주세요.",
    cardPayer: "카드 결제하실 분 연락처를 적어주세요.",
    paypalEmail: "PayPal 결제 요청 받을 이메일을 확인해 주세요.",
    documentCompany: "서류에 적을 상호·기관명을 입력해 주세요.",
    documentBusinessNumber: "서류용 사업자등록번호를 확인해 주세요.",
  },

  /** 토스페이먼츠 온라인 결제 (계좌이체 = 예약 전용 입금 계좌, 개인카드 = 카드 결제창) — 켜져 있을 때만 보임 */
  toss: {
    testNotice: "🧪 토스페이먼츠 심사용 시험 결제 화면이에요. 실제로 돈이 나가지 않고, 예약도 매장에서 처리하지 않아요.",
    bankDescription: "전용 계좌 · 자동 확인",
    cardDescription: "개인카드 바로 결제 · 법인카드 · 매장 결제",
    bankGuide: [
      "[예약하기]를 누르면 이 예약만을 위한 입금 계좌가 만들어져요.",
      "그 계좌로 입금하시면 자동으로 확인돼요. 입금자명은 달라도 괜찮아요.",
      "현금영수증은 입금 계좌를 받는 화면에서 신청할 수 있어요.",
    ],
    cardKindTitle: "어떤 카드로 결제하시나요?",
    cardKinds: {
      online: { label: "개인카드", description: "[예약하기]를 누르면 카드 결제창이 바로 열려요" },
      keyin: { label: "법인카드 (키인 결제)", description: "매장에서 연락드리면 카드번호·유효기간을 알려주세요" },
      store: { label: "매장 결제", description: "예약 후 매장에 오셔서 카드 단말기로 결제해 주세요" },
    },
    /** 매장 결제 (2026-12-30 사용자 요청) — 완료·조회 화면 안내 */
    storePay: {
      title: "매장에 오셔서 결제해 주세요",
      rule: "접수 후 24시간 안에 결제해 주세요(받는 시간이 가까우면 받는 시간 3시간 전까지). 기한이 지나면 예약이 자동 취소돼요.",
      where: (address: string) => `새순 매장: ${address} (24시간 무인, 직원 있는 시간 월~금 9~17시)`,
      deadline: (deadline: string) => `⏰ ${deadline}까지 매장에서 결제해 주세요. 기한이 지나면 예약이 자동 취소돼요.`,
    },
    payNow: "카드 결제하기",
    payNowBank: "입금 계좌 받기",
    opening: "결제창을 여는 중…",
    pending: "아직 결제가 끝나지 않았어요. 아래 버튼을 눌러 결제를 마쳐 주세요.",
    pendingBank: "아직 입금 계좌를 받지 않으셨어요. 아래 버튼을 눌러 이 예약 전용 입금 계좌를 받아 주세요.",
    cardDone: "✅ 카드 결제가 완료되었어요.",
    bankWaiting: "아래 계좌로 입금해 주세요. 입금되면 자동으로 확인돼요.",
    bankDone: "✅ 입금이 확인되었어요.",
    accountLabel: "이 예약 전용 입금 계좌",
    amount: (price: string) => `입금하실 금액 ${price}`,
    dueDate: (text: string) => `${text}까지 입금해 주세요`,
    expired: `입금 기한이 지났어요. 매장(${businessInfo.phone})으로 연락해 주세요.`,
    canceled: "결제가 취소되었어요.",
    receipt: "영수증 보기 ›",
    successTitle: "예약과 결제가 완료되었어요! 🎉",
    successTitleBank: "예약이 접수되었어요! 입금만 남았어요",
    checking: "결제를 확인하고 있어요…",
    failTitle: "결제가 완료되지 않았어요",
    failBody: "예약 신청은 저장되어 있어요. 아래 버튼으로 다시 결제하거나, 나중에 [예약 조회]에서 결제할 수 있어요.",
    failReason: (message: string) => `사유: ${message}`,
    goLookup: "예약 조회로 가기 ›",
    goHome: "예약 페이지로 돌아가기",
    errors: {
      unavailable: `지금은 온라인 결제를 할 수 없어요. 매장(${businessInfo.phone})으로 연락해 주세요.`,
      notFound: "예약을 찾지 못했어요. [예약 조회]에서 확인해 주세요.",
      notPayable: "이미 결제했거나 지금 결제할 수 없는 예약이에요. [예약 조회]에서 확인해 주세요.",
      amountMismatch: `결제 금액이 예약 금액과 달라요. 매장(${businessInfo.phone})으로 연락해 주세요.`,
      failed: `결제를 처리하지 못했어요. 다시 시도하거나 매장(${businessInfo.phone})으로 연락해 주세요.`,
    },
  },
  /** 바쁜 시기 최소 금액 (졸업시즌 등 — data/reservationOptions의 minPricePeriods) */
  /** 졸업토퍼 무료 증정 (2026-12-15 사용자 요청 — lib/graduationTopper). period = "12/23~2/26" */
  graduationTopper: {
    title: "졸업토퍼 받기 (무료 증정)",
    badge: "무료",
    desc: (period: string) => `${period} 받으시는 예약은 졸업토퍼를 꽃마다 하나씩 무료로 꽂아 드려요.`,
    dateHint: (period: string) => `${period} 날짜를 고르면 받을 수 있어요.`,
    unavailable: (period: string) => `고르신 날짜는 졸업토퍼를 받을 수 없어요. (${period} 받는 예약만)`,
    photoAlt: "‘졸업을 축하해’ 토퍼 사진",
    schoolTitle: "졸업토퍼를 받으시네요 🎓",
    schoolLabel: "어디 학교 졸업인지 알려주실 수 있나요? (선택)",
    schoolPlaceholder: "예: 전북대학교",
    count: (count: number) => `꽃마다 하나씩, 모두 ${count}개를 꽂아 드려요.`,
  },
  minPrice: {
    names: { graduation: "졸업시즌" },
    period: (name: string, sm: number, sd: number, em: number, ed: number) => `${name}(${sm}/${sd}~${em}/${ed})`,
    /** 날짜를 아직 안 골랐을 때 상품 칸 안내 */
    upcoming: (period: string, price: string, count: number) =>
      `${period}에 받으시는 예약은 추가 상품을 포함해 합계 ${price} 이상이거나, 꽃 상품을 ${count}개 이상 담으면 가능해요.`,
    /** 고른 날짜가 기간 안일 때 상품 칸 안내 */
    blocked: (period: string, price: string, count: number) =>
      `고르신 날짜는 ${period}이에요. 추가 상품을 포함한 합계가 ${price} 이상이거나, 꽃 상품을 ${count}개 이상 담으면 예약할 수 있어요.`,
    /** 담은 상품이 고른 날짜에 안 될 때 (상품·날짜 칸) */
    conflict: (period: string, price: string, items: string, count: number) =>
      `${period}에 ${items}을 예약하려면 추가 상품을 담아 합계 ${price} 이상으로 맞추거나, 꽃 상품을 ${count}개 이상 담아 주세요.`,
    /** 서버에서 다시 검사할 때 */
    server: (period: string, price: string, count: number) =>
      `${period}에는 추가 상품을 포함한 합계가 ${price} 이상이거나, 꽃 상품을 ${count}개 이상 담아야 예약할 수 있어요.`,
  },
  /** 기간 한정 종류(크리스마스 식물트리 등 — data/products의 lastDate) */
  salePeriod: {
    receiptResumes: (name: string, month: number, day: number) => `${name}은(는) ${month}월 ${day}일부터 받는 예약이 가능해요. 날짜를 바꾸거나 해당 상품을 빼 주세요.`,
    /** 판매 기간이 끝났을 때 — 탭은 남기고 상품 칸·탭 위에 안내, 수량은 못 늘림 */
    ended: (month: number, day: number) => `판매가 종료되었어요. (${month}월 ${day}일 받는 예약까지 판매)`,
    /** 탭·입구 카드의 작은 표시 */
    endedBadge: "판매 종료",
    /** 품절 상품 (data/products의 soldOut) — 사진 위 표시 / 상품 칸 안내 / 서버 */
    soldOutBadge: "품절",
    soldOut: "품절되었어요.",
    soldOutServer: (item: string) => `${item}은(는) 품절되었어요. 빼고 다시 예약해 주세요.`,
    /** 고른 날짜가 판매 기간 밖일 때 상품 칸 안내 */
    blocked: (month: number, day: number) => `${month}월 ${day}일까지 받는 예약만 가능해요.`,
    /** 담은 상품이 고른 날짜에 안 될 때 (상품·날짜 칸) */
    conflict: (items: string, month: number, day: number) =>
      `${items}은(는) ${month}월 ${day}일까지 받는 예약만 가능해요. 빼거나 그 전 날짜를 골라 주세요.`,
    /** 서버에서 다시 검사할 때 */
    server: (name: string, month: number, day: number) =>
      `${name}은(는) ${month}월 ${day}일까지 받는 예약만 가능해요. 날짜나 상품을 다시 골라 주세요.`,
  },
};

export type Messages = typeof ko;
