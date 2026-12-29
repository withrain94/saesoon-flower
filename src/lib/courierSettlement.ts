import type { ReservationRequest, ReservationStatus } from "@/types/reservation";

/**
 * 기사님께 부탁한 배송 정산 (2026-12-29 사용자 요청).
 * 배송 예약에 관리자가 "기사님께 부탁"을 체크하고 카카오퀵 비용을 적으면,
 * 받는 날(배송한 날)별로 카카오퀵 비용 합계 → 3.3% 원천징수를 빼고 실지급 금액을 정리한다.
 * 저장은 request.courier (SQL 없음).
 */

/**
 * 3.3% 원천징수 (사용자 선택 "원천징수 방식") — 소득세 3%와 지방소득세(소득세의 10% = 0.3%)를 각각 10원 미만 버림.
 * 예: 15,000원 → 소득세 450 + 지방세 40 = 490원 → 실지급 14,510원. 실지급도 10원 미만 버림(12,345원 → 11,940원)
 */
export function withholding(amount: number) {
  const safe = Math.max(0, Math.round(amount));
  const incomeTax = Math.floor((safe * 0.03) / 10) * 10;
  const localTax = Math.floor((incomeTax * 0.1) / 10) * 10;
  const tax = incomeTax + localTax;
  // 실지급도 10원 미만 버림 (2026-12-29 사용자 요청 "실지급도 10원 미만 떼고")
  return { amount: safe, incomeTax, localTax, tax, net: Math.floor((safe - tax) / 10) * 10 };
}

/** 카카오퀵 비용 입력값 검사 — 원 단위 0 ~ 1,000,000 */
export const COURIER_COST_MAX = 1_000_000;

export function parseCourierCost(text: string): number | null {
  const digits = text.replace(/[^\d]/g, "");
  if (!digits) return null;
  const value = Number(digits);
  return Number.isFinite(value) && value <= COURIER_COST_MAX ? value : null;
}

type CourierReservation = {
  id: string;
  status: ReservationStatus;
  request: Pick<ReservationRequest, "date" | "time" | "ordererName" | "receiveMethod" | "courier" | "deliveries">;
};

export type CourierDay<T extends CourierReservation = CourierReservation> = {
  date: string;
  reservations: T[];
  /** 카카오퀵 비용 합계 */
  cost: number;
  /** 비용을 아직 안 적은 예약 수 */
  missingCost: number;
  incomeTax: number;
  localTax: number;
  tax: number;
  /** 그날 실지급 금액 */
  net: number;
  /** 기사님께 드렸는지 — all: 다 드림 / none: 아직 / partial: 드린 뒤 새 배송이 생김(다시 확인) */
  paid: "all" | "none" | "partial";
  /** 드린 시각 (가장 최근) */
  paidAt: string | null;
};

/** 기사님께 부탁한 배송 예약인지 — 기사님이 거절한 건 빼고 (2026-12-29 수락·거절 추가) */
export function isCourierRequested(request: Pick<ReservationRequest, "receiveMethod" | "courier">) {
  return request.receiveMethod === "delivery" && Boolean(request.courier?.requestedAt) && request.courier?.answer !== "declined";
}

/**
 * 한 달(YYYY-MM)의 일자별 정산 — 받는 날 기준.
 * 원천징수는 하루에 한 번 지급한다고 보고 그날 합계에서 계산 (일자별 실지급 = 그날 합계 − 3.3%).
 * 달 합계는 일자별 값을 더함 (실지급 합계가 실제로 보낸 돈과 같게)
 */
export function buildCourierMonth<T extends CourierReservation>(reservations: T[], month: string) {
  const days = new Map<string, T[]>();
  for (const reservation of reservations) {
    if (!isCourierRequested(reservation.request)) continue;
    if (!reservation.request.date.startsWith(`${month}-`)) continue;
    const list = days.get(reservation.request.date) ?? [];
    list.push(reservation);
    days.set(reservation.request.date, list);
  }
  const rows: CourierDay<T>[] = [...days]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, list]) => {
      const sorted = [...list].sort((a, b) => a.request.time.localeCompare(b.request.time));
      const cost = sorted.reduce((sum, r) => sum + (r.request.courier?.cost ?? 0), 0);
      const missingCost = sorted.filter((r) => r.request.courier?.cost == null).length;
      const { incomeTax, localTax, tax, net } = withholding(cost);
      const paidTimes = sorted.map((r) => r.request.courier?.paidAt).filter((at): at is string => Boolean(at));
      const paid: CourierDay["paid"] = paidTimes.length === 0 ? "none" : paidTimes.length === sorted.length ? "all" : "partial";
      const paidAt = paidTimes.length > 0 ? [...paidTimes].sort().at(-1)! : null;
      return { date, reservations: sorted, cost, missingCost, incomeTax, localTax, tax, net, paid, paidAt };
    });
  const total = rows.reduce(
    (sum, row) => ({
      count: sum.count + row.reservations.length,
      cost: sum.cost + row.cost,
      incomeTax: sum.incomeTax + row.incomeTax,
      localTax: sum.localTax + row.localTax,
      tax: sum.tax + row.tax,
      net: sum.net + row.net,
      missingCost: sum.missingCost + row.missingCost,
      // 다 드린 날만 "드림", 아직·일부는 "드릴 돈"으로
      paidNet: sum.paidNet + (row.paid === "all" ? row.net : 0),
      unpaidNet: sum.unpaidNet + (row.paid === "all" ? 0 : row.net),
      unpaidDays: sum.unpaidDays + (row.paid === "all" ? 0 : 1),
    }),
    { count: 0, cost: 0, incomeTax: 0, localTax: 0, tax: 0, net: 0, missingCost: 0, paidNet: 0, unpaidNet: 0, unpaidDays: 0 },
  );
  return { days: rows, total };
}

/** 정산 화면 달 목록 — 기사님 배송이 있는 달 + 이번 달, 최근 달이 앞 */
export function courierMonths(reservations: CourierReservation[], currentMonth: string) {
  const months = new Set<string>([currentMonth]);
  for (const reservation of reservations) {
    if (isCourierRequested(reservation.request)) months.add(reservation.request.date.slice(0, 7));
  }
  return [...months].sort((a, b) => b.localeCompare(a));
}
