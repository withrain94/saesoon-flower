import { ko } from "@/i18n/ko";
import type { ProductCategoryId, StoredReservation } from "@/types/reservation";

/**
 * 관리자 목록 품목 고르기 (2026-12-02 사용자 요청 — 꽃다발 따로, 꽃바구니 따로).
 * 주소 ?item=basket 처럼. 그 종류 상품이 하나라도 든 예약만 보이고, 날짜마다 그 종류 상품 개수를 셈
 */

/** 탭 순서 — 꽃바구니·꽃다발이 먼저 (노션 표와 같은 순서) */
const ITEM_ORDER: ProductCategoryId[] = ["basket", "bouquet", "doll", "orchid", "pot", "xmastree"];

export function parseItemFilter(value: string | string[] | undefined): ProductCategoryId | null {
  return typeof value === "string" && (ITEM_ORDER as string[]).includes(value) ? (value as ProductCategoryId) : null;
}

/** 이 예약에 든 그 종류 상품 개수 */
export function countItems(reservation: StoredReservation, category: ProductCategoryId) {
  return reservation.request.items
    .filter((item) => item.category === category)
    .reduce((sum, item) => sum + item.quantity, 0);
}

/** 탭 목록 — 꽃바구니·꽃다발은 늘 보이고, 나머지는 지금 목록에 있을 때만. count = 그 종류가 든 예약 수 */
export function itemFilterTabs(reservations: StoredReservation[]) {
  return ITEM_ORDER.map((id) => ({
    id,
    label: ko.categories[id].name,
    count: reservations.filter((reservation) => countItems(reservation, id) > 0).length,
  })).filter((tab) => tab.id === "basket" || tab.id === "bouquet" || tab.count > 0);
}

/** 제작이 끝난 예약인지 — 제작 완료·전달 완료 (취소도 아래로) */
export function isMadeOrDone(reservation: StoredReservation) {
  return reservation.status === "made" || reservation.status === "delivered" || reservation.status === "canceled";
}

/**
 * 품목을 골랐을 때 (2026-12-03 사용자 요청) — 날짜 안에서 제작 전 예약을 위로, 제작 완료·전달 완료(·취소)는 아래로.
 * 같은 묶음 안은 원래 목록 순서(시간 순) 그대로
 */
export function sortMadeLast(reservations: StoredReservation[]) {
  return [...reservations.filter((r) => !isMadeOrDone(r)), ...reservations.filter(isMadeOrDone)];
}

/** 받는 방법 고르기 (2026-12-27 사용자 요청 — 배송과 픽업 따로 보기). 주소 ?receive=pickup|delivery */
export type ReceiveFilter = "pickup" | "delivery";

export function parseReceiveFilter(value: string | string[] | undefined): ReceiveFilter | null {
  return value === "pickup" || value === "delivery" ? value : null;
}

/** 예전 예약(받는 방법 없음)은 픽업으로 봄 — 신청서 기본값과 같음 */
export function receiveOf(reservation: StoredReservation): ReceiveFilter {
  return reservation.request.receiveMethod === "delivery" ? "delivery" : "pickup";
}

export function receiveFilterTabs(reservations: StoredReservation[]) {
  return (["pickup", "delivery"] as const).map((id) => ({
    id,
    label: id === "pickup" ? "🏪 픽업" : "🚚 배송",
    count: reservations.filter((reservation) => receiveOf(reservation) === id).length,
  }));
}
