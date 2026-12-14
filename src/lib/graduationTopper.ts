import { graduationTopperCategories, graduationTopperPeriod } from "@/data/reservationOptions";
import type { Now } from "@/lib/time";
import type { ProductCategoryId, ReservationRequest } from "@/types/reservation";

/**
 * 졸업토퍼 무료 증정 규칙 (2026-12-15 사용자 요청 — 천안 새순 예약 사이트처럼).
 * 화면(상품 목록 체크칸·신청서 학교 칸)·서버 검사·매장 표시가 같이 씀. 기준은 꽃 받는 날짜.
 */

/** 그 날짜에 받는 예약이 졸업토퍼를 받을 수 있는지 */
export function isGraduationTopperDate(dateKey: string | null) {
  return dateKey !== null && graduationTopperPeriod.start <= dateKey && dateKey <= graduationTopperPeriod.end;
}

/** 상품 목록에 체크칸을 보여줄지 — 기간 마지막 날(한국 날짜)까지 */
export function isGraduationTopperOffered(now: Now | null) {
  return now !== null && now.dateKey <= graduationTopperPeriod.end;
}

export function isGraduationTopperCategory(category: ProductCategoryId) {
  return graduationTopperCategories.includes(category);
}

/** 토퍼 개수 = 토퍼를 꽂는 종류의 꽃 개수 */
export function countGraduationToppers(items: { category: ProductCategoryId; quantity: number }[]) {
  return items.filter((item) => isGraduationTopperCategory(item.category)).reduce((sum, item) => sum + item.quantity, 0);
}

/** "12/23~2/26" */
export function graduationTopperPeriodText() {
  const [, sm, sd] = graduationTopperPeriod.start.split("-").map(Number);
  const [, em, ed] = graduationTopperPeriod.end.split("-").map(Number);
  return `${sm}/${sd}~${em}/${ed}`;
}

/** 저장된 예약 → 매장용 한 줄 "🎓 졸업토퍼 3개 · 학교: 전북대학교" (안 받으면 null) */
export function describeGraduationTopper(request: Pick<ReservationRequest, "graduationTopper" | "items">) {
  if (!request.graduationTopper) return null;
  const count = countGraduationToppers(request.items);
  const school = request.graduationTopper.school;
  return `🎓 졸업토퍼 ${count}개 · ${school ? `학교: ${school}` : "학교 안 적음"}`;
}
