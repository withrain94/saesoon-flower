import { addDaysToKey } from "@/lib/date";
import type { ReservationRequest, ReservationStatus, StoredReservation } from "@/types/reservation";

/**
 * 진행 상태 자동으로 바꾸기 (2026-11-24 사용자 요청)
 * ① 완성 사진을 올리면 "입금·결제 확인" → "제작 완료" (접수·입금 전이면 그대로 — 입금 확인을 놓치지 않게, 사용자 선택)
 *    꽃이 1개인 예약만 자동. 꽃이 여러 개면 사진으로는 안 바꾸고 관리자가 [전부 완성] 버튼으로 바꿈
 *    (2026-12-04: 4개 예약에 사진 2장을 먼저 올렸더니 전부 제작 완료가 되어 노션 이름표·토퍼 목록에서 2개가 누락됨 →
 *     사진 수 = 꽃 수 규칙을 넣었다가, 2026-12-21 사용자 요청으로 없앰 — 꽃마다 사진을 찍지 않는 단체 예약이 있음)
 * ② 받는 날 다음 날이 되면(2026-12-30 사용자 요청, 그전엔 2일·7일) "입금·결제 확인"·"제작 완료" → "전달 완료" (접수·입금 전, 취소 요청 중인 예약은 그대로)
 */

/** 받는 날에서 며칠 지나면 전달 완료로 바꾸나 */
export const AUTO_DELIVERED_AFTER_DAYS = 1;

/** 예약에 든 꽃 상품 개수 (초콜릿·인형·쇼핑백 빼고) */
export function flowerCount(request: Pick<ReservationRequest, "items">) {
  return request.items.reduce((sum, item) => sum + item.quantity, 0);
}

/** 완성 사진을 올렸을 때 바꿀 상태 — 바꾸지 않으면 null. 꽃이 여러 개면 그대로(관리자가 [전부 완성]으로) */
export function statusAfterCompletionPhoto(status: ReservationStatus, flowers: number): ReservationStatus | null {
  if (flowers > 1) return null;
  return status === "confirmed" ? "made" : null;
}

/** 받는 날이 이 날짜(한국 날짜) 이전·같으면 자동 전달 완료 대상 */
export function autoDeliveredCutoffKey(todayKey: string) {
  return addDaysToKey(todayKey, -AUTO_DELIVERED_AFTER_DAYS);
}

/**
 * 받는 날 다음 날이 되어 "전달 완료"로 바꿀 예약인지 (예: 12/30 받는 예약은 12/31부터).
 * 받는 날짜를 바꾼 예약은 바뀐 날짜 기준 (DB의 받는 날짜가 바뀌므로 저절로 미뤄짐)
 */
export function shouldAutoDeliver(
  reservation: Pick<StoredReservation, "status" | "cancelRequest" | "request">,
  todayKey: string,
): boolean {
  if (reservation.status !== "confirmed" && reservation.status !== "made") return false;
  if (reservation.cancelRequest) return false;
  const date = reservation.request.date;
  return !!date && date <= autoDeliveredCutoffKey(todayKey);
}
