import { PAYPAL_FEE_RATE } from "@/data/reservationOptions";
import type { ReservationRequest } from "@/types/reservation";

/** PayPal 수수료 (원, 반올림) */
export function getPaypalFee(totalPrice: number) {
  return Math.round(totalPrice * PAYPAL_FEE_RATE);
}

/** PayPal 결제 금액 = 상품 금액 + 수수료 */
export function getPaypalAmount(totalPrice: number) {
  return totalPrice + getPaypalFee(totalPrice);
}

/** 화면 표시용 수수료 퍼센트 (0.1 → 10) */
export const PAYPAL_FEE_PERCENT = Math.round(PAYPAL_FEE_RATE * 100);

/** 매장 결제 — 손님이 예약 후 매장에 와서 단말기로 결제 (2026-12-30 사용자 요청). 기한이 지나면 계좌이체처럼 자동 취소 */
export function isStorePayment(request: Pick<ReservationRequest, "paymentMethod" | "cardKind">) {
  return request.paymentMethod === "card" && request.cardKind === "store";
}
