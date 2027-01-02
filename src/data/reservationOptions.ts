import type {
  BusinessDocumentType,
  CardKind,
  CardPayerType,
  CashReceiptType,
  MessageType,
  PaymentMethod,
  ProductCategoryId,
  ReceiveMethod,
} from "@/types/reservation";

/**
 * 신청서 선택지의 "값(코드)"만 모아둔 곳. 화면에 보이는 이름·안내 문구는 언어별 파일(src/i18n/ko.ts 등).
 * 주문 데이터에는 이 코드(또는 한국어)가 그대로 저장된다.
 */

/** 원하는 색감 — 첫 번째가 기본값 */
export const colorOptionIds = ["auto", "bright", "anniversary", "pink", "warm", "soft", "other"] as const;
export type ColorOptionId = (typeof colorOptionIds)[number];

/** 이 색감을 고르면 직접 입력 칸이 열림 */
export const COLOR_OTHER: ColorOptionId = "other";

export const RIBBON_MAX_LENGTH = 12;
export const BLACKBOARD_MAX_LENGTH = 40;

/** 상품 종류별 메시지 방식 — 첫 번째가 기본값. 하나뿐이면 고르는 칸 없이 고정 */
export const messageOptionsByCategory: Record<ProductCategoryId, MessageType[]> = {
  bouquet: ["none", "memo"],
  basket: ["none", "ribbon", "blackboard"],
  orchid: ["blackboard"],
  doll: ["none", "memo"],
  xmastree: ["none", "memo"],
  pot: ["none", "memo", "ribbon"],
};

/** 블랙보드 "직접 입력" 선택값 */
export const BLACKBOARD_CUSTOM = "custom";

export type BlackboardPreset = {
  /** 언어 파일 blackboardPresets의 키 */
  id: "auto" | "love" | "devotion" | "happiness";
  /** 블랙보드에 실제로 쓸 문구 (한국어). 빈 문자열이면 매장에서 알아서 작성 */
  text: string;
};

/**
 * 상품 종류별 블랙보드 문구 선택지 — 첫 번째가 기본값, 목록 뒤에 "직접 입력"이 붙음.
 * 없는 종류는 바로 직접 입력.
 */
export const blackboardPresetsByCategory: Partial<Record<ProductCategoryId, BlackboardPreset[]>> = {
  orchid: [
    { id: "auto", text: "" },
    { id: "love", text: "사랑으로 키워주셔서 감사합니다. 믿음과 배려로 행복한 가정을 이루겠습니다." },
    { id: "devotion", text: "지금까지의 사랑과 헌신에 감사드립니다. 서로 베풀며 잘 살겠습니다." },
    { id: "happiness", text: "호접난의 꽃말처럼 늘 사랑과 행복이 가득한 가정을 이루겠습니다." },
  ],
};

/** 저장된 선택지 id로 블랙보드 문구 선택지 찾기 (직접 입력·없는 id면 undefined) */
export function findBlackboardPreset(category: ProductCategoryId, presetId: string) {
  return blackboardPresetsByCategory[category]?.find((preset) => preset.id === presetId);
}

/**
 * 연락처 형식 — 국내(010-1234-5678, 01012345678) 또는 해외(+1 415 555 0100, +82 10-1234-5678).
 * input pattern 속성용
 */
export const PHONE_PATTERN = "0\\d{1,2}-?\\d{3,4}-?\\d{4}|\\+\\d[\\d\\s-]{6,18}\\d";

/** 사업자등록번호 형식 (예: 123-45-67890, 1234567890) */
export const BUSINESS_NUMBER_PATTERN = "\\d{3}-?\\d{2}-?\\d{5}";

/** 결제 방법 — 첫 번째가 기본값. label은 서류·관리자 화면용 한국어 이름 */
export const paymentMethodOptions: { value: PaymentMethod; label: string }[] = [
  { value: "bank", label: "계좌이체" },
  { value: "card", label: "카드 결제" },
  { value: "paypal", label: "PayPal" },
];

/** PayPal(해외 결제) 수수료 — 상품 금액에 더함 */
export const PAYPAL_FEE_RATE = 0.1;

/** 카드 종류 (온라인 결제를 켰을 때만 고름) — 첫 번째가 기본값: 개인카드 바로 결제 / 법인카드 키인 결제 */
export const cardKinds: CardKind[] = ["online", "keyin", "store"];

/** 고를 수 있는 카드 종류 — 온라인 결제를 안 켰으면 개인카드(결제창) 빼고 (매장 결제는 2026-12-30 사용자 요청) */
export function availableCardKinds(tossEnabled: boolean): CardKind[] {
  return tossEnabled ? cardKinds : cardKinds.filter((kind) => kind !== "online");
}

/**
 * 계좌이체(예약마다 전용 입금 계좌) 입금 기한 최대 시간 — 기한은 매장 입금 기한(lib/autoCancel)에 맞춤(lib/tossPayment), 최소 1시간.
 * 기한이 지나면 그 계좌로는 입금이 안 되고, 예약은 자동 취소됨
 */
export const VIRTUAL_ACCOUNT_MAX_HOURS = 72;

/**
 * 토스 온라인 결제 잠시 끔 — true면 키가 있어도 새 예약은 예전 방식(매장 계좌 안내·카드는 매장 연락).
 * 2026-12-26 라이브 키를 켠 날 가상계좌 결제창이 '처리 중 오류'(COMMON_ERROR)로 실패해 사용자 요청으로 끔.
 * 꺼져 있어도 ?toss=test 주소에서는 켜짐(사장님 소액 시험용 — 라이브 키면 실제 결제). 원인: 처음 넣은 키가 vsaeso95jk가 아닌 MID 키였던 것으로 봄.
 * 소액 시험이 성공하면 false로 바꿔 다시 켬. 이미 만든 토스 결제의 웹훅·환불은 그대로 동작
 */
export const TOSS_CHECKOUT_PAUSED = false;

/** 카드 결제하실 분 연락처 — 첫 번째가 기본값 */
export const cardPayerTypes: CardPayerType[] = ["same", "other"];

/** 요청할 수 있는 서류 — 체크하면 둘 다 선택된 상태로 시작. label은 서류 제목(한국어) */
export const documentOptions: { value: BusinessDocumentType; label: string }[] = [
  { value: "quote", label: "견적서" },
  { value: "statement", label: "거래명세표" },
];

export type CashReceiptOption = {
  value: CashReceiptType;
  /** 번호 입력칸 (신청 안 함이면 없음) */
  input?: {
    pattern: string;
    inputMode: "tel" | "numeric";
  };
};

/** 현금영수증 — 계좌이체일 때만. 첫 번째가 기본값 */
export const cashReceiptOptions: CashReceiptOption[] = [
  { value: "none" },
  { value: "income", input: { pattern: PHONE_PATTERN, inputMode: "tel" } },
  { value: "expense", input: { pattern: BUSINESS_NUMBER_PATTERN, inputMode: "numeric" } },
  // 세금계산서 — 사업자등록번호 또는 고유번호(같은 10자리) + 상호 + 이메일 (2026-12-04 사용자 요청)
  { value: "taxInvoice", input: { pattern: BUSINESS_NUMBER_PATTERN, inputMode: "numeric" } },
];

/** 받는 방법 — 첫 번째가 기본값 */
export const receiveMethods: ReceiveMethod[] = ["pickup", "delivery"];

/**
 * 배송 무료 기준 (배송을 고르면 안내로만 보여줌 — 배송비는 매장이 확인 후 문자로 안내, 자동 계산 없음).
 * id는 언어 파일 delivery.freeRules의 키, minPrice = 이 금액 이상이면 무료배송
 */
export const deliveryFreeRules: { id: "institute" | "nearby" | "jeonju"; minPrice: number }[] = [
  { id: "institute", minPrice: 50000 },
  { id: "nearby", minPrice: 70000 },
  { id: "jeonju", minPrice: 100000 },
];

/** 호접난 무료 배송 상견례 식당 — 값은 저장되는 한국어 식당 이름 (외국어 표기는 언어 파일 restaurants) */
export const orchidRestaurants = ["호남각", "궁", "고궁담"] as const;

/** 식당 목록에 없을 때 고르는 값 → 직접 입력 칸이 열림 */
export const RESTAURANT_OTHER = "other";

/**
 * 오늘 기준 며칠 뒤까지 예약 가능한지 — 토스페이먼츠 정책: 결제일부터 받는 날까지 최대 6주
 * (2026-11-25 토스 심사 보완 요청, 그전엔 3달)
 */
export const MAX_DAYS_AHEAD = 42;

export const morningSlots = ["08:00", "09:00", "10:00", "11:00"];

export const afternoonSlots = [
  "12:00", "13:00", "14:00", "15:00", "16:00", "17:00", "18:00", "19:00",
];

export const allSlots = [...morningSlots, ...afternoonSlots];

/** 당일 예약은 받는 시간 기준 몇 시간 전까지 가능한지 (2026-12-20 사용자 요청으로 2 → 3) */
export const SAME_DAY_LEAD_HOURS = 3;

/**
 * 당일 예약을 받지 않는 날 — 받는 날짜가 여기 있으면 그날(한국 날짜) 당일에는 예약 불가, 전날까지만.
 * 2026-12-23 사용자 요청: 기간(12/24~2/20) 대신 정한 날짜만. 새 날짜는 한 줄 추가 ("2027-02-14")
 */
export const noSameDayDates: readonly string[] = [
  // 2026-12-23 사용자 요청: 12/30 ~ 1/7 — 1/3(일)·1/4(월)는 2027-01-03 사용자 요청으로 당일 예약 받음(1/3은 오후 2시까지 막음 — closedUntilHours)
  "2026-12-30", "2027-01-01", "2027-01-02",
  "2027-01-05", "2027-01-06", "2027-01-07",
];

/** 공휴일은 아니지만 토·일 규칙(예약 마감·고치기 기한)을 적용하는 날 — 달력 색은 그대로 (2026-12-23 사용자 요청: 12/24) */
export const weekendRuleDates: readonly string[] = ["2026-12-24"];

/**
 * 공휴일(빨간날) — 예약 마감·손님 고치기 기한에 토·일 규칙을 똑같이 적용 (2026-12-23 사용자 요청), 달력에 빨간 글씨.
 * 우주항공청 월력요항(한국천문연구원 자료) 기준, 대체공휴일 포함. 해마다 새 해 공휴일을 추가하고, 임시공휴일이 생기면 한 줄 추가
 */
export const publicHolidays: readonly string[] = [
  "2026-12-25", // 기독탄신일
  "2027-01-01", // 1월 1일
  "2027-02-06", "2027-02-07", "2027-02-08", "2027-02-09", // 설날 + 대체공휴일
  "2027-03-01", // 3·1절
  "2027-05-01", "2027-05-03", // 노동절 + 대체공휴일
  "2027-05-05", // 어린이날
  "2027-05-13", // 부처님오신날
  "2027-06-06", // 현충일
  "2027-07-17", "2027-07-19", // 제헌절 + 대체공휴일
  "2027-08-15", "2027-08-16", // 광복절 + 대체공휴일
  "2027-09-14", "2027-09-15", "2027-09-16", // 추석
  "2027-10-03", "2027-10-04", // 개천절 + 대체공휴일
  "2027-10-09", "2027-10-11", // 한글날 + 대체공휴일
  "2027-12-25", "2027-12-27", // 기독탄신일 + 대체공휴일
];

/**
 * 예약 마감 — 매일 ORDER_CLOSE_HOUR시가 되면 다음날 ORDER_OPEN_HOUR시까지(포함) 시간대는 고를 수 없음.
 * (예: 오후 8시에 보면 오늘 남은 시간·내일 9시까지는 막히고, 내일 10시부터 선택 가능)
 */
export const ORDER_CLOSE_HOUR = 17;
/**
 * 그날만 마감 시각을 바꿈 — 키 = 마감하는 날(한국 날짜), 값 = 시(예: 19 = 오후 7시에 다음날 아침 예약 마감).
 * 2026-12-17 사용자 요청: 12/18(승진식) 아침 예약을 오후 7시까지 받음
 */
export const orderCloseHourOverrides: Record<string, number> = { "2026-12-17": 19 };
export const ORDER_OPEN_HOUR = 9;
/** 토·일은 낮 12시까지(포함) 막힘 — 금·토 오후 5시가 되면 다음날 12시 이전 예약 마감 (2026-11-28 사용자 요청) */
export const WEEKEND_ORDER_OPEN_HOUR = 12;

/**
 * 하루 전체 마감하는 날 — 전날 ORDER_CLOSE_HOUR시(오후 5시)가 되면 그날은 시간대 전부 예약 불가.
 * 2026-12-05: 12/4 승진식 다음날이라 (2026-11-28 사용자 요청). 지난 날짜는 지워도 됨
 */
export const fullCloseDates: string[] = ["2026-12-05"];

/**
 * 지금 바로 마감하는 날 — 전날 오후 5시를 기다리지 않고 바로 그날 시간대 전부 예약 불가.
 * 2026-12-11: 12/11(금)~12/13(일) 전부 마감 (2026-12-11 사용자 요청). 지난 날짜는 지워도 됨
 */
export const closedDates: string[] = ["2026-12-11", "2026-12-12", "2026-12-13", "2026-12-31"];

/**
 * 그날만 정한 시각까지(포함) 지금 바로 마감 — 키 = 받는 날(한국 날짜), 값 = 시(예: 14 = 오후 2시까지 막고 3시부터 가능).
 * 2027-01-03: 오후 2시까지 마감 (2027-01-02 사용자 요청). 지난 날짜는 지워도 됨
 */
export const closedUntilHours: Record<string, number> = { "2027-01-03": 14 };

/** 손님 예약에서 종류별로 받지 않는 기간 — 시작일 포함, 재개일 제외 (한국 날짜). */
export const categoryReceiptPauses: Partial<Record<ProductCategoryId, { start: string; resumes: string }>> = {
  orchid: { start: "2026-12-31", resumes: "2027-01-11" },
};

/**
 * 바쁜 시기 최소 금액 — 받는 날짜가 기간 안이면 꽃과 유료 추가 상품의 합계(배송비 제외)에 적용.
 * 졸업시즌: 2026-11-17 사용자 요청 (지금은 꽃다발 5만원만 해당). 이름은 언어 파일 `minPrice.names`.
 * 새 기간은 한 줄 추가 (start·end 모두 포함되는 날).
 */
export const minPricePeriods = [
  // minFlowerCount: 꽃 상품을 이 개수 이상 함께 담으면 최소 금액보다 싼 상품도 됨 (2026-12-28 사용자 요청 — 5만원 꽃다발은 꽃 2개 이상일 때)
  { id: "graduation", start: "2026-12-23", end: "2027-02-26", minPrice: 60000, minFlowerCount: 2 },
] as const satisfies { id: string; start: string; end: string; minPrice: number; minFlowerCount: number }[];

export type MinPricePeriod = (typeof minPricePeriods)[number];

/**
 * 졸업토퍼 무료 증정 (2026-12-15 사용자 요청 — 천안 새순 예약 사이트처럼). 꽃 받는 날짜가 이 기간이면
 * 꽃마다 하나씩, 손님이 상품 목록 위 체크칸으로 고르고 신청서에 학교 이름(선택)을 적음.
 * 기간은 졸업시즌 최소 금액과 같게(사용자 선택). 사진 public/addons/graduation-topper-01.jpg
 */
export const graduationTopperPeriod = { start: "2026-12-23", end: "2027-02-26" } as const;
/** 졸업토퍼를 꽂는 종류 (호접난·식물트리는 빠짐) */
export const graduationTopperCategories: readonly ProductCategoryId[] = ["bouquet", "basket", "doll"];
/** 학교 이름 최대 글자 수 */
export const GRADUATION_SCHOOL_MAX = 40;

/** 상품 한 종류당 최대 수량 (단체 주문은 별도 문의) */
export const MAX_QUANTITY = 20;
