import type { Locale } from "./i18n";

/** 상품 종류 */
export type ProductCategoryId = "bouquet" | "basket" | "orchid" | "doll" | "xmastree" | "pot";

/** 메시지 방식 — 꽃다발: 없음/메모지, 꽃바구니: 없음/리본글씨/블랙보드, 호접난: 블랙보드 */
export type MessageType = "none" | "memo" | "ribbon" | "blackboard";

/**
 * 이 페이지 신청서의 결제 방법 — 계좌이체 / 카드 결제(전화로 카드번호 전달) / PayPal(해외 결제, 수수료 추가).
 * 네이버 예약은 첫 화면에서 따로 안내
 */
export type PaymentMethod = "bank" | "card" | "paypal";

/** 받는 방법 — 매장 픽업 / 배송 (예약 전체에 한 번 고름) */
export type ReceiveMethod = "pickup" | "delivery";

/** 호접난 받는 방법 — 매장 픽업 / 상견례 식당으로 배송. 받는 방법(ReceiveMethod)이 배송이면 식당 배송 */
export type OrchidDeliveryMethod = "pickup" | "restaurant";

/** 호접난 받는 방법 (호접난을 담았을 때만) */
export type OrchidDelivery = {
  method: OrchidDeliveryMethod;
  /** 식당 이름 (한국어) 또는 "기타"로 직접 적은 식당 이름·주소 — 배송이 아니면 "" */
  restaurant: string;
  /** 식당에 예약된 이름 — 배송이 아니면 "", "기타"면 비어 있을 수 있음 */
  reservationName: string;
};

/** 현금영수증 — 계좌이체일 때만 */
/** taxInvoice: 세금계산서 요청 (2026-12-04 사용자 요청 — 현금영수증과 함께 발급할 수 없어 같은 칸에서 고름) */
export type CashReceiptType = "none" | "income" | "expense" | "taxInvoice";

/**
 * 카드 종류 — online: 개인카드, 신청 직후 토스페이먼츠 결제창에서 바로 결제 /
 * keyin: 법인카드 등, 매장이 연락해 카드번호를 받아 키인 결제 (온라인 결제를 안 켰으면 카드는 모두 keyin)
 * store: 매장 결제 — 손님이 예약 후 매장에 와서 단말기로 결제 (2026-12-30 사용자 요청, 기한 지나면 자동 취소)
 */
export type CardKind = "online" | "keyin" | "store";

/** 카드 결제하실 분 — 예약자와 동일 / 다름(연락처 직접 입력). 키인 카드 결제일 때만 */
export type CardPayerType = "same" | "other";

/** 요청할 수 있는 증빙 서류 — 견적서 / 거래명세표 */
export type BusinessDocumentType = "quote" | "statement";

/** 화면에서 고르는 항목 (신청서 입력값과 별개로 상태로 관리) */
export type Selection = {
  /** 상품 id("bouquet-60000") → 수량. 0개인 항목은 두지 않음 */
  quantities: Record<string, number>;
  /** 초콜릿 id("ferrero-1") → 수량. 0개인 항목은 두지 않음 (꽃과 달리 받는 분·메시지 칸이 없음) */
  chocolates: Record<string, number>;
  /** "YYYY-MM-DD" */
  date: string | null;
  /** "HH:00" */
  time: string | null;
};

/** 아직 선택되지 않은 항목 */
/** price = 담은 상품이 고른 날짜(졸업시즌 등)의 최소 금액보다 쌈 */
export type SelectionIssue = "items" | "date" | "price" | "period" | "forEvent" | "time";

/** 받는 분 (픽업이면 비워둘 수 있음 — 예약자가 픽업) */
export type Recipient = {
  name: string;
  phone: string;
  /** 배송지 주소 — 배송일 때만 (호접난은 식당 칸을 씀) */
  address: string;
  /** 상세주소(동·호수 등) — 신청서 따로 칸 (2027-01-01 사용자 요청). 저장할 땐 address 뒤에 붙여 recipientAddress 한 줄로 */
  addressDetail?: string;
};

/** 상품 1개에 들어갈 메시지 */
export type UnitMessage = {
  type: MessageType;
  memo: string;
  ribbonLeft: string;
  ribbonRight: string;
  /** 블랙보드 직접 입력 문구 */
  blackboard: string;
  /** 블랙보드 문구 선택지 id (reservationOptions의 blackboardPresetsByCategory) 또는 "custom"(직접 입력) */
  blackboardPreset: string;
};

/**
 * 특별한 날 무료 토퍼에 넣을 한 칸 — **보내는 분(주시는 분) 이름 또는 팀 이름**.
 * 예전에는 이름·직급(수료식은 수료 과정) 두 칸이었는데, 받는 분 이름·직급을 적는 분이 많아 한 칸으로 합쳤다(2026-09-29).
 */
export type Topper = {
  sender: string;
  /** 수료 과정 — 장기과정 수료식만 (필수, 2026-11-24 사용자 요청). 다른 날은 "" */
  course: string;
};

/**
 * 상품 1개(수량 단위)별 입력값.
 * same* 가 true면 자기 값 대신 앞 상품의 값을 쓴다.
 */
export type UnitDetail = {
  /** 받는 분이 같으면 토퍼(보내는 분 이름·팀)도 앞 상품을 따름 */
  sameRecipient: boolean;
  /** 받는 분 성함·연락처를 예약자와 같게 (배송지는 따로 입력) */
  sameAsOrderer: boolean;
  recipient: Recipient;
  topper: Topper;
  /** 같은 종류의 앞 상품 메시지를 따름 */
  sameMessage: boolean;
  message: UnitMessage;
};

/** 예약 한 건에 담긴 상품 한 줄 (집계) */
export type ReservationItem = {
  productId: string;
  category: ProductCategoryId;
  price: number;
  quantity: number;
};

/** 함께 담은 초콜릿 한 줄 (data/chocolates.ts의 id·금액) */
export type ChocolateOrder = {
  chocolateId: string;
  price: number;
  quantity: number;
};

/** 상품 1개가 누구에게 어떤 메시지로 가는지 ("같음"이 풀린 최종 값) */
export type ReservationDelivery = {
  productId: string;
  category: ProductCategoryId;
  price: number;
  /** 같은 상품 안에서 몇 번째인지 (1부터) */
  unitNo: number;
  recipientName: string;
  recipientPhone: string;
  /** 배송지 주소 — 픽업이거나 호접난이면 "" (호접난은 orchidDelivery의 식당) */
  recipientAddress: string;
  /** 특별한 날 무료 토퍼에 넣을 보내는 분 이름 또는 팀 이름 — 토퍼가 없는 날·상품이면 "" */
  topperSender: string;
  /** 토퍼에 넣을 수료 과정 — 장기과정 수료식만, 그 외 "" */
  topperCourse: string;
} & Omit<UnitMessage, "type"> & { messageType: MessageType };

/**
 * 제출되는 예약 한 건 (여러 종류 상품을 한 번에).
 * 나중에 Supabase에 저장할 때 이 타입을 기준으로 한다.
 */
export type ReservationRequest = {
  items: ReservationItem[];
  /** 상품 1개 단위 받는 분·메시지 */
  deliveries: ReservationDelivery[];
  /** 함께 담은 초콜릿 (없으면 빈 배열) — 받는 분·메시지 없이 수량만 */
  chocolates: ChocolateOrder[];
  /** 꽃 상품 개수 (초콜릿은 빼고 — deliveries 개수와 같아야 함) */
  totalQuantity: number;
  /** 결제할 금액 = 꽃 상품 + 초콜릿 */
  totalPrice: number;
  date: string;
  time: string;
  ordererName: string;
  ordererPhone: string;
  /** 원하는 색감 선택지 id (reservationOptions의 colorOptionIds). 색감을 고르지 않는 주문이면 "" */
  color: string;
  colorOther: string;
  /** 받는 방법 — 매장 픽업 / 배송 */
  receiveMethod: ReceiveMethod;
  /** 특별한 날(인재개발원 승진식) 행사용 꽃인지 — "예"일 때만 무료 토퍼. 특별한 날이 아니면 false */
  forEvent: boolean;
  /**
   * 졸업토퍼 무료 증정 (2026-12-15 사용자 요청) — 졸업 기간(data/reservationOptions graduationTopperPeriod)에 받는 예약에서
   * 손님이 골랐을 때만, 꽃다발·꽃바구니·인형꽃다발마다 하나씩. school = 어느 학교 졸업인지(선택, 비면 ""). 없으면 안 받음
   */
  graduationTopper?: { school: string };
  /** 호접난 받는 방법 — 호접난이 없으면 null */
  orchidDelivery: OrchidDelivery | null;
  paymentMethod: PaymentMethod;
  /** PayPal 결제 요청을 받을 이메일 — PayPal이 아니면 "" */
  paypalEmail: string;
  /** PayPal 결제 금액 (상품 금액 + 수수료) — PayPal이 아니면 0 */
  paypalAmount: number;
  /** 계좌이체가 아니면 "none" */
  cashReceiptType: CashReceiptType;
  /** 소득공제: 휴대폰 번호 / 지출증빙: 사업자등록번호 / 세금계산서: 사업자등록번호 또는 고유번호 */
  cashReceiptNumber: string;
  /** 세금계산서 상호(기관명) — 세금계산서가 아니면 없음 */
  taxInvoiceCompany?: string;
  /** 세금계산서 받을 이메일 — 세금계산서가 아니면 없음 */
  taxInvoiceEmail?: string;
  /**
   * 견적서·거래명세표에 적을 상품명 (손님·관리자가 고침, 2026-12-04 사용자 요청) — 서류 줄 순서(상품 → 초콜릿·옵션)대로,
   * 빈 칸은 원래 이름. 없으면 전부 원래 이름
   */
  documentItemNames?: string[];
  /** 카드 결제일 때 개인카드(온라인)/법인카드(키인) — 카드가 아니면 "keyin" */
  cardKind: CardKind;
  /**
   * 토스페이먼츠 온라인 결제로 받는 예약인지 (서버가 정함) — 계좌이체(예약마다 전용 입금 계좌) 또는 개인카드.
   * 온라인 결제를 켜기 전 예약·법인카드·PayPal은 false
   */
  tossPayment: boolean;
  /** 키인 카드 결제가 아니면 "same" */
  cardPayer: CardPayerType;
  /** 예약자와 다를 때 적은 결제하실 분 성함·연락처 */
  cardPayerContact: string;
  /** 요청한 서류 (필요 없으면 빈 배열) */
  documents: BusinessDocumentType[];
  /** 서류에 적을 공급받는 자 상호·기관명 */
  documentCompany: string;
  /** 공급받는 자 사업자등록번호 (선택) */
  documentBusinessNumber: string;
  /** 제출 시각 (ISO) — 서류 작성일 */
  submittedAt: string;
  /** [필수] 개인정보 수집·이용 동의 */
  privacyAgreed: boolean;
  /**
   * [선택] 할인·이벤트 광고 문자 수신 동의 (2026-11-30 사용자 요청 — 정보통신망법상 광고 문자는 따로 동의가 필요).
   * 예전 예약·네이버·매장 예약은 없음(= 동의 안 함)
   */
  marketingAgreed?: boolean;
  /** 고객이 신청서를 본 화면 언어 (주문 내용은 한국어·옵션 코드로 저장) */
  locale: Locale;
  /**
   * 네이버 예약에서 옮겨 온 예약 (관리자 "네이버 예약 넣기", 2026-11-26 사용자 요청) — 사이트 신청이면 없음.
   * 결제는 네이버에서 끝났고 자동 문자는 보내지 않음(사용자 결정)
   */
  naver?: NaverBookingInfo;
  /**
   * 기업 후불 — 선입금 없이 진행하고 세금계산서(계산서)로 청구 (관리자가 켬, 2026-12-04 사용자 요청).
   * 켜면 상태는 "입금·결제 확인"으로 진행, 자동 취소 안 함, 확인 문자는 "예약 완료되었습니다"
   */
  postpaid?: PostpaidBilling;
  /**
   * 배송비 확인 (관리자가 체크, 2026-12-29 사용자 요청) — 무료배송 기준 미달 배송 예약에 매장이 배송비를 따로 받았는지.
   * 규칙은 lib/deliveryFee. 없으면 아직 확인 전
   */
  deliveryFee?: DeliveryFeeRecord;
  /**
   * 기사님께 부탁한 배송 (관리자가 체크, 2026-12-29 사용자 요청) — 카카오퀵 비용을 적어 3.3% 원천징수 후 정산.
   * 규칙은 lib/courierSettlement. 없으면 매장이 직접 배송
   */
  courier?: CourierRecord;
  /**
   * 카카오퀵 배송비 (2026-12-29 사용자 요청) — 신청 때 서버가 계산해 totalPrice에 더한 값. 규칙은 lib/deliveryQuote.
   * 없으면 배송비 자동 계산 안 함(픽업·행사 꽃·기능 꺼짐·계산 실패 → 예전처럼 매장이 확인)
   */
  deliveryQuote?: DeliveryQuote;
  /** 손님 후기 (2026-12-30 사용자 요청) — 전달 완료된 예약에 예약자가 예약 조회 화면에서 한 번 씀. 규칙은 lib/review */
  review?: CustomerReview;
};

/** 손님 후기 */
export type CustomerReview = {
  /** 별점 1~5 */
  rating: number;
  text: string;
  createdAt: string;
  /** 관리자가 첫 화면 '손님 후기'에 보이기로 한 시각 — 없으면 안 보임 */
  shownAt?: string | null;
};

/** 카카오퀵 배송비 계산 결과 */
export type DeliveryQuote = {
  /** 카카오퀵 기사님이 매장에서 꽃을 가져가는 시간 "13:00" (받는 날 같은 날) */
  pickupTime: string;
  /** 배송비 합계 (무료면 0) — totalPrice에 들어 있음 */
  fee: number;
  /** 배송지마다 */
  legs: {
    address: string;
    /** 이 배송지 배송비 (무료면 0) */
    fee: number;
    /** 무료·새순 부담 전 배송비 — 카카오퀵 금액, pricing "table"이면 새순 요금표 금액 (무료여도 참고로) */
    quickPrice: number;
    /** 매장에서 직선거리(km, 소수 첫째 자리) — 새순 요금표로 계산했을 때 */
    km?: number;
    /** 무료배송 기준 지역 (data/reservationOptions deliveryFreeRules id) — 해당 없으면 null */
    freeRule: "institute" | "nearby" | "jeonju" | null;
    /** 새순이 대신 낸 배송비 — 이 배송지 꽃 10만원 이상이면 1.5만원까지 (2027-01-01 사용자 요청). 없으면 0 */
    storeCovered?: number;
  }[];
  /** 어떻게 계산했나 — "table": 새순 요금표(거리·평일/주말, 2027-01-01 사용자 결정), 없으면 카카오퀵 금액 (예전 기록) */
  pricing?: "table";
  /** 14일보다 먼 예약이라 지금 시각 기준 예상 금액인지 */
  estimated: boolean;
  /** 카카오 시험 서버 금액인지 (운영 연동 전) */
  sandbox: boolean;
  quotedAt: string;
};

/** 기사님께 부탁한 배송 기록 */
export type CourierRecord = {
  /** 부탁한 기사님 (lib/drivers, 2027-01-01 사용자 요청) — 없으면 처음 등록한 기사님(기사님이 한 명일 때 기록) */
  driverId?: string;
  /** 기사님께 부탁 체크한 시각 */
  requestedAt: string;
  /** 카카오퀵 비용(원) — 아직 안 적었으면 null */
  cost: number | null;
  /** cost를 카카오퀵으로 자동 계산했으면 그 기록 (2027-01-01 사용자 요청) — 관리자가 손으로 다른 값을 저장하면 지움 */
  costQuote?: CourierCostQuote;
  /** 기사님께 전할 특이사항 (기사님 화면 /driver 에 보임, 2026-12-29 사용자 요청) */
  note?: string;
  /** 기사님 답 (기사님 화면에서 수락·거절, 2026-12-29 사용자 요청) — 없으면 아직 답 전. 수락해야 최종 결정 */
  answer?: "accepted" | "declined";
  answeredAt?: string;
  /** 예전 문자 요청 접수 기록 — 매장 폰 발송 여부는 이 값으로 확인할 수 없음 */
  notifiedAt?: string;
  /** 기사님께 요청 문자를 매장 폰에서 실제로 보낸 것이 확인된 시각 */
  smsSentAt?: string;
  /** 요청 문자를 못 보냈거나 발송을 확인하지 못한 이유 — 보내지면 지움 (2027-01-03) */
  smsError?: string;
  /** 요청 문자를 다시 보내기 시작한 시각 — 없으면 requestedAt에 처음 보낸 것 (2027-01-03) */
  smsStartedAt?: string;
  /** 기사님이 배송 완료 사진을 처음 올려 주문자에게 배송 완료 문자를 보낸(보내기 시작한) 시각 — 한 번만 (2026-12-30 사용자 요청) */
  deliveredSmsAt?: string;
  /** 기사님께 배송비(실지급)를 드린 시각 — 정산 화면에서 날짜마다 [지급 완료] (2026-12-30 사용자 요청) */
  paidAt?: string;
};

/** 기사님 요금 자동 계산 기록 */
export type CourierCostQuote = {
  /** 계산한 금액 (원) */
  cost: number;
  /** 카카오퀵 픽업 시각 "13:00" */
  pickupTime: string;
  /** customer = 손님이 신청 때 받은 카카오퀵 금액 / kakao = 관리자 화면에서 새로 조회 */
  source: "customer" | "kakao";
  /** 지난 예약·14일보다 먼 예약이라 지금 시각 기준 금액인지 */
  estimated: boolean;
  /** 카카오 시험 서버 금액인지 (운영 연동 전 — 실제 금액과 다를 수 있음) */
  sandbox: boolean;
  /** 계산한 배송지 수 */
  legs: number;
  /** 배송지 2곳 이상이면 따로 부를 때 합계 — cost보다 크면 경유 요금, 같으면 따로 부르는 게 더 쌈, 없으면 예전 기록(곳마다 합계) (2027-01-02 사용자 요청) */
  separateCost?: number;
  quotedAt: string;
};

/** 배송비 확인 기록 */
export type DeliveryFeeRecord = {
  /** 배송비 입금 확인 시각 */
  paidAt: string | null;
  /** 매장이 "무료배송"으로 표시한 시각 */
  freeAt: string | null;
};

/** 기업 후불 청구 기록 */
export type PostpaidBilling = {
  /** 미리 받은 금액 (없으면 0) */
  paidAmount: number;
  /** 세금계산서(계산서) 발행 금액 */
  invoiceAmount: number;
  /** 계산서 받을 이메일 */
  invoiceEmail: string;
  /** 계산서 발행 완료 시각 */
  invoiceIssuedAt: string | null;
  /** 남은 돈(미수금)을 다 받은 시각 */
  settledAt: string | null;
};

/** 네이버 예약에서 옮겨 온 정보 */
export type NaverBookingInfo = {
  /** 네이버 예약번호 — 같은 예약을 두 번 넣지 않게 확인 */
  bookingNumber: string;
  /** 손님이 네이버에서 실제로 낸 금액 (쿠폰 뺀 금액) */
  paidAmount: number;
  /** 네이버 결제수단 — "네이버페이 머니" 등 */
  paymentLabel: string;
  /** 네이버 요청사항 원문 */
  requestNote: string;
};

/** 토스페이먼츠 결제 상태 (Payment 객체 status 그대로) */
export type TossPaymentStatus =
  | "READY"
  | "IN_PROGRESS"
  | "WAITING_FOR_DEPOSIT"
  | "DONE"
  | "CANCELED"
  | "PARTIAL_CANCELED"
  | "ABORTED"
  | "EXPIRED";

/**
 * 예약에 붙은 토스페이먼츠 결제 기록 (reservations.payment 칸) — 토스에서 받은 값만 저장.
 * 카드번호 등 카드 정보는 매장 서버로 오지 않음
 */
export type TossPaymentRecord = {
  /** 토스에 보낸 주문번호 (예약 id + "_" + 시도 번호) — 결제창을 다시 열 때마다 새로 만듦 */
  orderId: string;
  /** 결제 승인 뒤 토스가 준 결제 키 — 결제창을 닫았으면 null */
  paymentKey: string | null;
  status: TossPaymentStatus;
  /** 토스가 준 결제수단 이름 (카드·가상계좌·간편결제 등, 한국어) */
  method: string | null;
  /** 결제(발급)한 금액 */
  amount: number;
  /** 결제 완료(입금 완료) 시각 */
  approvedAt: string | null;
  /** 가상계좌 — 계좌이체 예약일 때만 */
  virtualAccount: {
    /** 은행 두 자리 코드 (data/tossBanks.ts) */
    bankCode: string;
    accountNumber: string;
    /** 입금 기한 (한국 시각 yyyy-MM-ddTHH:mm:ss) */
    dueDate: string;
  } | null;
  /** 현금영수증 — 손님이 결제창에서 신청했고 발급됐을 때 */
  cashReceipt: { type: string; issueNumber: string; receiptUrl: string } | null;
  /** 카드 매출전표·입금 명세서 주소 */
  receiptUrl: string | null;
  /** 결제를 취소(환불)한 시각 */
  canceledAt: string | null;
  updatedAt: string;
};

/** 관리자 페이지 예약 진행 상태 */
export type ReservationStatus = "received" | "confirmed" | "made" | "delivered" | "canceled";

/**
 * 손님이 예약 조회 화면에서 취소한 기록.
 * - paid=false: "아직 입금(결제) 안 했어요" → 바로 취소됨 (매장은 실제로 입금이 없는지만 확인)
 * - paid=true: "이미 입금(결제)했어요" 또는 입금 확인된 예약 → 취소 요청, 매장이 환불 후 관리자에서 "취소"로 마무리
 * 환불 계좌는 paid=true + 계좌이체일 때만 (카드·PayPal은 결제 취소로 환불하므로 빈 값)
 */
export type CancelRequest = {
  requestedAt: string;
  /** 손님이 입금(결제)했다고 답했는지 */
  paid: boolean;
  refundBank: string;
  refundAccount: string;
  refundHolder: string;
};

/** DB에 저장된 예약 한 건 */
export type StoredReservation = {
  id: string;
  createdAt: string;
  status: ReservationStatus;
  adminMemo: string;
  request: ReservationRequest;
  /** 손님 취소 요청 — 없으면 null */
  cancelRequest: CancelRequest | null;
  /** 매장이 예약 전 안내 문자를 보냈다고 표시한 시각 (ISO) — 안 보냈으면 null */
  reminderSentAt: string | null;
  /** 매장이 현금영수증을 발급했다고 표시한 시각 (ISO) — 안 했으면 null. 관리자 전용 */
  cashReceiptIssuedAt: string | null;
  /** 취소 뒤 매장이 환불을 마쳤다고 표시한 시각 (ISO) — 안 했으면 null/없음. 관리자 전용 (2026-12-02) */
  refundCompletedAt?: string | null;
  /** 토스페이먼츠 결제 기록 — 온라인 결제가 아니면 null */
  payment: TossPaymentRecord | null;
};

/** 손님 화면에 보여줄 온라인 결제 상태 (결제 키 등 매장용 값은 뺌) */
export type CustomerPaymentView = Pick<TossPaymentRecord, "status" | "amount" | "virtualAccount" | "receiptUrl">;

/** 손님 예약 조회 화면에 보내는 내용 (매장 메모 등 매장 전용 정보는 뺌) */
export type CustomerReservationView = {
  /** 예약 id — 서류 PDF 받기에 씀 (이름+연락처 확인 뒤에만 내려감) */
  id: string;
  receiptNumber: string;
  status: ReservationStatus;
  /** 취소 요청을 보냈으면 요청 시각 */
  cancelRequestedAt: string | null;
  request: ReservationRequest;
  /** 온라인 결제 상태 — 온라인 결제가 아니면 null */
  payment: CustomerPaymentView | null;
  /** 계좌이체 입금 기한(ISO) — 지나면 자동 취소 (lib/autoCancel). 대상이 아니면 null */
  paymentDeadline: string | null;
};

/** 신청서 input의 name 목록 (받는 분·메시지는 상태로 관리하므로 제외) */
export type ReservationFormField =
  | "ordererName"
  | "ordererPhone"
  | "color"
  | "colorOther"
  | "receiveMethod"
  | "forEvent"
  | "graduationTopper"
  | "graduationSchool"
  | "orchidRestaurant"
  | "orchidRestaurantOther"
  | "orchidReservationName"
  | "paymentMethod"
  | "paypalEmail"
  | "cashReceiptType"
  | "cashReceiptNumber"
  | "taxInvoiceCompany"
  | "taxInvoiceEmail"
  | "cardKind"
  | "cardPayer"
  | "cardPayerContact"
  | "documents"
  | "documentCompany"
  | "documentBusinessNumber"
  | "privacyConsent"
  | "marketingConsent";
