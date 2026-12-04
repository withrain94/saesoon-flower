import type { StoredReservation } from "@/types/reservation";

/**
 * 관리자 목록 검색 (2026-12-04 사용자 요청) — 주소 ?q=.
 * 상태·숨김과 상관없이 예약 전체에서 찾음.
 * 찾는 곳: 접수번호 · 예약자/받는 분 성함·연락처 · 배송지 · 토퍼 보내는 분·수료 과정 · 서류 상호 · 네이버 예약번호 · 매장 메모 · 메시지
 * 띄어쓰기·대소문자 무시, 숫자만 적으면(3자리 이상) 하이픈 없이 전화번호·예약번호에서 찾음
 */

const MAX_QUERY_LENGTH = 50;

export function parseSearchQuery(value: string | string[] | undefined) {
  return typeof value === "string" ? value.trim().slice(0, MAX_QUERY_LENGTH) : "";
}

const squash = (text: string) => text.toLowerCase().replace(/\s+/g, "");
const digitsOf = (text: string) => text.replace(/\D/g, "");

/** 한 예약에서 찾을 글자들 */
function searchTexts(reservation: StoredReservation) {
  const { request } = reservation;
  const texts = [
    reservation.id.slice(0, 8), // 접수번호 (id 앞 8자리)
    request.ordererName,
    request.ordererPhone,
    request.documentCompany,
    request.cashReceiptNumber,
    request.taxInvoiceCompany ?? "",
    request.taxInvoiceEmail ?? "",
    request.postpaid?.invoiceEmail ?? "",
    request.cardPayerContact,
    request.paypalEmail,
    request.naver?.bookingNumber ?? "",
    reservation.adminMemo,
  ];
  for (const d of request.deliveries) {
    texts.push(
      d.recipientName,
      d.recipientPhone,
      d.recipientAddress,
      d.topperSender,
      d.topperCourse,
      d.memo,
      d.ribbonLeft,
      d.ribbonRight,
      d.blackboard,
    );
  }
  if (request.orchidDelivery) texts.push(JSON.stringify(request.orchidDelivery));
  return texts.filter(Boolean);
}

/** 숫자끼리 비교할 칸 — 연락처·현금영수증 번호·네이버 예약번호 (접수번호 속 숫자와 섞이지 않게 따로) */
function phoneTexts(reservation: StoredReservation) {
  const { request } = reservation;
  return [
    request.ordererPhone,
    request.cashReceiptNumber,
    request.cardPayerContact,
    request.naver?.bookingNumber ?? "",
    ...request.deliveries.map((d) => d.recipientPhone),
  ].filter(Boolean);
}

export function matchesSearch(reservation: StoredReservation, query: string) {
  const word = squash(query);
  if (!word) return false;
  const texts = searchTexts(reservation);
  if (texts.some((text) => squash(text).includes(word))) return true;
  // 숫자만(하이픈·띄어쓰기 허용) 3자리 이상이면 전화번호를 숫자끼리 비교 — "010-1234 5678" ↔ "01012345678"
  if (/^[\d\s-]+$/.test(query)) {
    const digits = digitsOf(query);
    if (digits.length >= 3) return phoneTexts(reservation).some((text) => digitsOf(text).includes(digits));
  }
  return false;
}

/** 검색 결과 — 받는 날 최근 것이 위 */
export function searchReservations(reservations: StoredReservation[], query: string) {
  return reservations
    .filter((reservation) => matchesSearch(reservation, query))
    .sort((a, b) =>
      a.request.date === b.request.date
        ? a.request.time.localeCompare(b.request.time)
        : b.request.date.localeCompare(a.request.date),
    );
}
