import { BOOKING_SITE_URL } from "@/data/siteAddress";
import { formatAdminItemName } from "@/lib/adminFormat";
import { addDaysToKey } from "@/lib/date";
import type { CustomerReview, ReservationRequest, StoredReservation } from "@/types/reservation";

/**
 * 손님 후기 (2026-12-30 사용자 요청)
 * - 쓸 수 있는 예약: "전달 완료" 예약 (받는 날 다음 날 자동으로 전달 완료 — lib/autoStatus), 한 예약에 한 번
 * - 쓰는 곳: 예약 조회 화면(/check) — 예약자 성함·연락처로 조회한 뒤 [후기 쓰기]
 * - 알림: 전달 완료된 예약자에게 받는 날 다음 날 오전 10시~밤 9시 사이 후기 부탁 문자 한 번 (lib/autoSms "reviewRequest")
 * - 공개: 관리자가 /admin/reviews 에서 고른 후기만 첫 화면 '손님 후기'에 (이름은 "김○○"처럼 가림)
 */

export const REVIEW_TEXT_MIN = 5;
export const REVIEW_TEXT_MAX = 500;

/** 이 날짜(받는 날) 이후 예약에만 후기 부탁 문자 (기능이 생기기 전 예약에는 안 보냄) */
export const REVIEW_SMS_FROM_DATE = "2026-12-30";
/** 후기 부탁 문자 보내는 시간 (받는 날 다음 날, 한국 시각) */
export const REVIEW_SMS_FROM_HOUR = 10;
export const REVIEW_SMS_UNTIL_HOUR = 21;

/** 후기를 쓸 수 있는 예약인가 */
export function canWriteReview(reservation: Pick<StoredReservation, "status" | "request">) {
  return reservation.status === "delivered" && !reservation.request.review;
}

export type ReviewError = "rating" | "tooShort" | "tooLong";

/** 손님이 쓴 후기 검사 → 저장할 값 */
export function buildReview(
  input: { rating: unknown; text: unknown },
  now: Date,
): { ok: true; review: CustomerReview } | { ok: false; error: ReviewError } {
  const rating = Math.round(Number(input.rating));
  if (!(rating >= 1 && rating <= 5)) return { ok: false, error: "rating" };
  const text = String(input.text ?? "")
    .replace(/\r\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  if (text.length < REVIEW_TEXT_MIN) return { ok: false, error: "tooShort" };
  if (text.length > REVIEW_TEXT_MAX) return { ok: false, error: "tooLong" };
  return { ok: true, review: { rating, text, createdAt: now.toISOString(), shownAt: null } };
}

/** 공개용 이름 — "김래인" → "김○○", "John Smith" → "J○○" */
export function maskReviewerName(name: string) {
  const trimmed = name.trim();
  return trimmed ? `${Array.from(trimmed)[0]}○○` : "고객";
}

/** 첫 화면에 보일 후기 한 건 (개인정보 없이) */
export type PublicReview = {
  id: string;
  name: string;
  rating: number;
  text: string;
  /** "꽃다발 · 2026. 12." 처럼 상품 종류 + 받은 달 */
  meta: string;
};

export function toPublicReview(reservation: Pick<StoredReservation, "id" | "request">): PublicReview | null {
  const { request } = reservation;
  if (!request.review?.shownAt) return null;
  const firstItem = request.items[0];
  // "꽃다발 6만원" → "꽃다발" (금액은 빼고 종류만)
  const kind = firstItem ? formatAdminItemName(firstItem).replace(/\s*[\d.,]+\s*만?원$/, "") : "";
  const [year, month] = request.date.split("-");
  return {
    id: reservation.id.slice(0, 8),
    name: maskReviewerName(request.ordererName),
    rating: request.review.rating,
    text: request.review.text,
    meta: [kind, year && month ? `${year}. ${Number(month)}.` : ""].filter(Boolean).join(" · "),
  };
}

/** "★★★★☆" */
export function ratingStars(rating: number) {
  const full = Math.max(0, Math.min(5, Math.round(rating)));
  return "★".repeat(full) + "☆".repeat(5 - full);
}

/** 후기 부탁 문자를 보낼 예약인가 — 전달 완료 + 후기 전 + 네이버 예약 아님 + 기능 생긴 뒤 받는 날 */
export function wantsReviewSms(reservation: Pick<StoredReservation, "status" | "request">) {
  const { request } = reservation;
  return (
    reservation.status === "delivered" &&
    !request.review &&
    !request.naver &&
    request.date >= REVIEW_SMS_FROM_DATE
  );
}

/** 후기 부탁 문자를 보낼 때 — 받는 날 다음 날 10시 ~ 21시 */
export function reviewSmsWindow(request: Pick<ReservationRequest, "date">) {
  const next = addDaysToKey(request.date, 1);
  const at = (hour: number) => new Date(`${next}T${String(hour).padStart(2, "0")}:00:00+09:00`);
  return { from: at(REVIEW_SMS_FROM_HOUR), until: at(REVIEW_SMS_UNTIL_HOUR) };
}

export function reviewRequestSmsText(ordererName: string) {
  return [
    `[새순] ${ordererName}님, 새순 꽃은 잘 전해졌나요? 🌷`,
    "받으신 분의 반응이나 꽃은 어떠셨는지 짧은 후기를 남겨 주시면 큰 힘이 됩니다.",
    `후기 쓰기: ${BOOKING_SITE_URL}/check (예약자 성함·연락처로 조회 → [후기 쓰기])`,
    "감사합니다.",
  ].join("\n");
}

/** 매장 텔레그램 — 새 후기 */
export function buildReviewNotice(
  reservation: Pick<StoredReservation, "id" | "request">,
  review: CustomerReview,
  adminUrl: string,
) {
  return [
    `⭐ 새 후기가 들어왔어요 ${ratingStars(review.rating)}`,
    `${reservation.request.ordererName} · ${reservation.request.date} · 접수번호 ${reservation.id.slice(0, 8).toUpperCase()}`,
    "",
    review.text,
    "",
    `첫 화면에 보이려면: ${adminUrl}`,
  ].join("\n");
}
