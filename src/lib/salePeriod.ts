import { getCategory, type ProductCategory } from "@/data/products";
import { categoryReceiptPauses } from "@/data/reservationOptions";
import { ko, type Messages } from "@/i18n/ko";
import type { Now } from "@/lib/time";
import type { ProductCategoryId } from "@/types/reservation";

/**
 * 기간 한정 종류(크리스마스 식물트리 등 — data/products의 lastDate) 규칙. 화면·서버가 같이 씀.
 * 받는 날이 lastDate(포함)까지만 예약된다.
 * 오늘(한국 시각)이 lastDate를 지나도 탭·입구 카드는 그대로 두고 "판매 종료"로만 보여줌
 * (2026-12-12 사용자 요청 — 토스 카드사 심사 중 상품 종류가 바뀌면 반려되므로)
 */

/** 판매가 끝난 종류인지 (오늘이 lastDate를 지남) — now가 없으면(서버 렌더링 중) 아직 판매 중으로 봄 */
export function isSaleEnded(category: ProductCategory, now: Now | null) {
  return Boolean(category.lastDate && now !== null && now.dateKey > category.lastDate);
}

/** 판매 종료 안내 문구 — 판매 중이면 null */
export function getSaleEndedText(categoryId: ProductCategoryId, now: Now | null, t: Messages = ko) {
  const category = getCategory(categoryId);
  if (!category.lastDate || !isSaleEnded(category, now)) return null;
  return t.salePeriod.ended(...monthDayOf(category.lastDate));
}

/** 종류별로 받지 않는 기간의 안내 — 상품·장바구니·서버가 같은 규칙을 사용. */
export function getReceiptPauseNoticeText(category: ProductCategoryId, date: string | null, t: Messages = ko) {
  const pause = categoryReceiptPauses[category];
  if (!pause || date === null || date < pause.start || date >= pause.resumes) return null;
  return t.salePeriod.receiptResumes(t.categories[category].name, ...monthDayOf(pause.resumes));
}

/** 그 날짜에 받을 수 있는 종류인지 */
export function isCategoryBookableOn(categoryId: ProductCategoryId, dateKey: string) {
  const lastDate = getCategory(categoryId).lastDate;
  return !lastDate || dateKey <= lastDate;
}

/** 담은 상품 중 그 날짜에 받을 수 없는 것 */
export function getOutOfSalePeriod<T extends { category: ProductCategoryId }>(items: T[], dateKey: string | null) {
  return dateKey === null ? [] : items.filter((item) => !isCategoryBookableOn(item.category, dateKey));
}

/** "2026-12-28" → [12, 28] */
export function monthDayOf(dateKey: string): [number, number] {
  const [, month, day] = dateKey.split("-").map(Number);
  return [month, day];
}

/** 상품 칸 안내 — 고른 날짜가 판매 기간 밖이면 문구, 아니면 null */
export function getSalePeriodNoticeText(categoryId: ProductCategoryId, dateKey: string | null, t: Messages = ko) {
  const pauseText = getReceiptPauseNoticeText(categoryId, dateKey, t);
  if (pauseText) return pauseText;
  const lastDate = getCategory(categoryId).lastDate;
  if (!lastDate || dateKey === null || dateKey <= lastDate) return null;
  return t.salePeriod.blocked(...monthDayOf(lastDate));
}
