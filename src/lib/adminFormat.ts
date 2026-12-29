import type { ChocolateId } from "@/data/chocolates";
import { getEventOn } from "@/data/events";
import { findBlackboardPreset } from "@/data/reservationOptions";
import { localeOptions } from "@/i18n";
import { ko } from "@/i18n/ko";
import { parseDateKey } from "@/lib/date";
import { describeGraduationTopper } from "@/lib/graduationTopper";
import { getSavedItemName } from "@/lib/selection";
import { outstandingAmount } from "@/lib/postpaid";
import { getSlotHour, SHOP_TIME_ZONE } from "@/lib/time";
import type { Locale } from "@/types/i18n";
import type { ProductCategoryId, ReservationDelivery, ReservationRequest } from "@/types/reservation";

/**
 * 관리자 화면용 한국어 표시 — 고객이 어떤 언어로 신청했든 매장은 한국어로 봄.
 * 이름·선택지 문구는 한국어 언어 파일(i18n/ko.ts)을 그대로 씀.
 */

/** 고객이 신청서를 본 언어 이름 (언어 탭과 같은 목록) */
export const localeNames = Object.fromEntries(
  localeOptions.map((option) => [option.code, option.label]),
) as Record<Locale, string>;

/** "2026-10-08" → "10월 8일(목)" */
export function formatAdminDate(dateKey: string) {
  const date = parseDateKey(dateKey);
  return ko.format.dateLong(date.getMonth() + 1, date.getDate(), date.getDay());
}

/** "09:00" → "오전 9:00" */
export function formatAdminTime(slot: string) {
  return ko.format.time(getSlotHour(slot));
}

/** ISO 시각 → "9. 14. 오후 6:50" (한국 시각) */
export function formatAdminDateTime(iso: string) {
  return new Intl.DateTimeFormat("ko-KR", {
    timeZone: SHOP_TIME_ZONE,
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(iso));
}

/** "꽃다발 6만원" — 금액이 같은 상품이 여러 개인 종류는 상품 이름으로 ("치이카와 꽃다발 8만원") */
export function formatAdminItemName(item: { productId: string; category: ProductCategoryId; price: number }) {
  return getSavedItemName(item, ko);
}

/** 예약 목록 한 줄 요약 — "꽃다발 6만원 ×2 · 호접난 12만원" */
export function summarizeItems(request: ReservationRequest) {
  return request.items
    .map((item) => {
      const name = formatAdminItemName(item);
      return item.quantity > 1 ? `${name} ×${item.quantity}` : name;
    })
    .join(" · ");
}

/** 함께 담은 초콜릿·쇼핑백·인형 — "해피히포 1개 ×2 · 페레로로쉐 10개 · 꽃다발 쇼핑백 · 치이카와 인형" (없으면 "") */
export function describeChocolates(request: ReservationRequest) {
  return (request.chocolates ?? [])
    .map((chocolate) => {
      const name = ko.chocolate.items[chocolate.chocolateId as ChocolateId]?.name ?? chocolate.chocolateId;
      return chocolate.quantity > 1 ? `${name} ×${chocolate.quantity}` : name;
    })
    .join(" · ");
}

/** 메시지 — 블랙보드 "알아서 써주세요"는 매장에서 작성한다고 표시 */
export function describeDeliveryMessage(delivery: ReservationDelivery) {
  const { message } = ko;
  switch (delivery.messageType) {
    case "none":
      return message.describeNone;
    case "memo":
      return message.describeMemo(delivery.memo);
    case "ribbon":
      return message.describeRibbon(delivery.ribbonLeft, delivery.ribbonRight);
    case "blackboard": {
      const preset = findBlackboardPreset(delivery.category, delivery.blackboardPreset);
      if (preset && !preset.text) return `블랙보드 · ${ko.blackboardPresets[preset.id]} (매장에서 작성)`;
      return message.describeBlackboard(delivery.blackboard);
    }
  }
}

/** 상품 1개 이름 — "꽃다발 6만원 (1/2)" (같은 상품이 1개면 번호 없이) */
export function describeDeliveryName(request: ReservationRequest, delivery: ReservationDelivery) {
  const name = formatAdminItemName(delivery);
  const quantity = request.items.find((item) => item.productId === delivery.productId)?.quantity ?? 1;
  return quantity > 1 ? ko.format.unitName(name, delivery.unitNo, quantity) : name;
}

/** 특별한 날 예약이면 행사용 꽃인지 — "예 (무료 토퍼)" / "아니요 (일반 예약)". 특별한 날이 아니면 null */
export function describeForEvent(request: ReservationRequest) {
  if (!getEventOn(request.date)) return null;
  return request.forEvent ? "예 (무료 토퍼)" : "아니요 (일반 예약)";
}

/** 받는 방법 — "매장에서 픽업" / "배송" */
export function describeReceiveMethod(request: ReservationRequest) {
  return ko.receive.methods[request.receiveMethod].label;
}

/** 토퍼 — "총무과 일동" / 수료식이면 "수료 과정 고위정책과정 · 보내는 분 총무과 일동". 토퍼가 없으면 null */
export function describeDeliveryTopper(delivery: ReservationDelivery) {
  if (!delivery.topperCourse) return delivery.topperSender || null;
  return [`수료 과정 ${delivery.topperCourse}`, `보내는 분 ${delivery.topperSender || "미입력"}`].join(" · ");
}

/** 상품 1개의 배송지 — 꽃다발·꽃바구니는 적은 주소, 호접난은 배송 식당. 픽업이면 null */
export function describeDeliveryAddress(request: ReservationRequest, delivery: ReservationDelivery) {
  if (request.receiveMethod !== "delivery") return null;
  if (delivery.category === "orchid") return describeOrchidDelivery(request);
  return delivery.recipientAddress || null;
}

/** 받는 분 — 비었으면 픽업은 "예약자가 픽업", 배송(호접난 식당 등)은 "입력 안 함" */
export function describeDeliveryRecipient(request: ReservationRequest, delivery: ReservationDelivery) {
  const text = [delivery.recipientName, delivery.recipientPhone].filter(Boolean).join(" · ");
  return text || (request.receiveMethod === "delivery" ? "입력 안 함" : ko.recipient.describeEmpty);
}

/**
 * 결제 방법 한 줄 — "계좌이체 · 현금영수증 소득공제 010-…" / "카드 결제 · 결제하실 분 …" / "PayPal 66,000원 · 이메일"
 */
/** 세금계산서 요청 한 줄 — "세금계산서 요청 · 상호 · 사업자번호 · 이메일" (2026-12-04 사용자 요청) */
export function describeTaxInvoice(request: Pick<ReservationRequest, "cashReceiptNumber" | "taxInvoiceCompany" | "taxInvoiceEmail">) {
  return ["세금계산서 요청", request.taxInvoiceCompany, request.cashReceiptNumber, request.taxInvoiceEmail].filter(Boolean).join(" · ");
}

export function describePayment(request: ReservationRequest) {
  // 네이버 예약에서 옮겨 온 예약 — 결제는 네이버에서 끝남
  if (request.naver) {
    const { naver } = request;
    const paid = [naver.paymentLabel, naver.paidAmount ? ko.format.price(naver.paidAmount) : "", "결제완료"]
      .filter(Boolean)
      .join(" ");
    return `네이버 예약 · ${paid} · 예약번호 ${naver.bookingNumber}`;
  }
  // 기업 후불 — 선입금 없이 진행, 세금계산서로 청구 (2026-12-04 사용자 요청)
  if (request.postpaid) {
    const { postpaid } = request;
    const left = outstandingAmount(request);
    return [
      "기업 후불(세금계산서)",
      postpaid.paidAmount ? `받은 금액 ${ko.format.price(postpaid.paidAmount)}` : "",
      left > 0 ? `미수 ${ko.format.price(left)}` : "미수 없음",
      postpaid.invoiceIssuedAt ? `계산서 ${ko.format.price(postpaid.invoiceAmount)} 발행 완료` : "계산서 발행 전",
    ]
      .filter(Boolean)
      .join(" · ");
  }
  const { payment } = ko;
  const label = payment.methods[request.paymentMethod].label;
  switch (request.paymentMethod) {
    case "bank":
      if (request.tossPayment) return `${label} · 예약 전용 계좌(입금되면 자동 확인)`;
      if (request.cashReceiptType === "taxInvoice") return `${label} · ${describeTaxInvoice(request)}`;
      return request.cashReceiptType === "none"
        ? label
        : `${label} · 현금영수증 ${payment.cashReceiptOptions[request.cashReceiptType]} ${request.cashReceiptNumber}`;
    case "card":
      if (request.tossPayment) return `${label} · 개인카드 온라인 결제`;
      if (request.cardKind === "store") return `${label} · 매장 결제(손님이 매장에 와서 단말기)`;
      return request.cardPayer === "other"
        ? `${label} · 키인(전화) · 결제하실 분 ${request.cardPayerContact}`
        : `${label} · 키인(전화)`;
    case "paypal":
      return `${label} ${ko.format.price(request.paypalAmount)} · ${request.paypalEmail}`;
  }
}

/**
 * 원하는 색감 — 색감을 고르지 않는 주문이면 null.
 * 졸업토퍼를 받으면 뒤에 "🎓 졸업토퍼 N개 · 학교: …"를 붙임 (2026-12-15 — 텔레그램·관리자·노션 색감 칸·백업·인쇄에 같이 보이게)
 */
export function describeColor(request: ReservationRequest) {
  const topper = describeGraduationTopper(request);
  if (!request.color) return topper;
  const label = ko.color.options[request.color as keyof typeof ko.color.options] ?? request.color;
  const color = request.colorOther ? `${label} · ${request.colorOther}` : label;
  return topper ? `${color} · ${topper}` : color;
}

/** 호접난 받는 방법 — 호접난이 없으면 null */
export function describeOrchidDelivery(request: ReservationRequest) {
  const delivery = request.orchidDelivery;
  if (!delivery) return null;
  return delivery.method === "restaurant"
    ? ko.orchidDelivery.describeRestaurant(delivery.restaurant, delivery.reservationName)
    : ko.orchidDelivery.describePickup;
}
