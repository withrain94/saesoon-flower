import { businessInfo } from "@/data/shop";
import { toNowInTimeZone } from "@/lib/time";
import { taxFreeAmountOf } from "@/lib/tossPayment";
import type { StoredReservation } from "@/types/reservation";

/**
 * 관리자 "현금영수증" 화면 — 현금영수증을 신청한 예약을 접수한 달(한국 시각)별로 묶음.
 * 발급 대기 = 취소가 아니고 아직 발급 표시가 없는 예약.
 */

/** 접수 시각(ISO) → "2026-10" (한국 시각 기준 달) */
export function cashReceiptMonthKey(createdAt: string) {
  return toNowInTimeZone(new Date(createdAt)).dateKey.slice(0, 7);
}

/** "2026-10" → "2026년 10월" */
export function formatMonthLabel(monthKey: string) {
  const [year, month] = monthKey.split("-");
  return `${year}년 ${Number(month)}월`;
}

export type CashReceiptMonth = {
  monthKey: string;
  reservations: StoredReservation[];
  /** 취소 제외 금액 합계 */
  totalPrice: number;
  /** 취소 제외, 아직 발급 안 한 건수 */
  pendingCount: number;
};

export const needsCashReceipt = (reservation: StoredReservation) =>
  reservation.status !== "canceled" && reservation.cashReceiptIssuedAt === null;

/**
 * 어느 날짜로 달을 나눌지 (2026-11-30 사용자 요청 — 국세청 발급용)
 * - created: 예약을 접수한 날(한국 시각)
 * - date: 꽃을 받는 날(예약일)
 */
export type CashReceiptBasis = "created" | "date";

export const cashReceiptBasisLabels: Record<CashReceiptBasis, string> = {
  created: "접수일 기준",
  date: "예약일(받는 날) 기준",
};

/** 기본은 예약일 기준 — 매장이 국세청 발급을 예약일 기준으로 함 (2026-11-30 사용자 결정) */
export function parseCashReceiptBasis(value: unknown): CashReceiptBasis {
  return value === "created" ? "created" : "date";
}

/** 기준에 맞는 달 "2026-11" */
export function cashReceiptMonthOf(reservation: StoredReservation, basis: CashReceiptBasis) {
  return basis === "date" ? reservation.request.date.slice(0, 7) : cashReceiptMonthKey(reservation.createdAt);
}

/** 달별로 묶기 — 최근 달부터. 접수일 기준은 받은 순서 유지, 예약일 기준은 받는 날·시간 순 */
export function groupCashReceiptsByMonth(
  reservations: StoredReservation[],
  basis: CashReceiptBasis = "created",
): CashReceiptMonth[] {
  const groups = new Map<string, StoredReservation[]>();
  const ordered =
    basis === "date"
      ? [...reservations].sort((a, b) =>
          `${a.request.date} ${a.request.time}`.localeCompare(`${b.request.date} ${b.request.time}`),
        )
      : reservations;
  for (const reservation of ordered) {
    const key = cashReceiptMonthOf(reservation, basis);
    groups.set(key, [...(groups.get(key) ?? []), reservation]);
  }
  return [...groups]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([monthKey, list]) => ({
      monthKey,
      reservations: list,
      totalPrice: list
        .filter((reservation) => reservation.status !== "canceled")
        .reduce((sum, reservation) => sum + reservation.request.totalPrice, 0),
      pendingCount: list.filter(needsCashReceipt).length,
    }));
}

/** 국세청 현금영수증 일괄발급 엑셀 한 줄 (양식 7행부터: 용도구분·발급수단번호·총거래금액·공급가액·부가가치세·메모) */
export type NtsCashReceiptRow = {
  /** 0 소득공제(휴대폰 등) · 1 지출증빙(사업자번호) */
  purpose: 0 | 1;
  /** 숫자와 -만 */
  number: string;
  total: number;
  supply: number;
  vat: number;
  memo: string;
};

/** 국세청 양식 "부가가치세 계산식" 시트와 같은 계산 — 부가세 = 내림(총액 × 10/110), 공급가액 = 총액 − 부가세 */
export function splitVat(total: number) {
  const vat = Math.floor((total * 10) / 110);
  return { supply: total - vat, vat };
}

/**
 * 국세청에 올릴 줄 — 발급 대기(발급 표시 없음) + 입금 확인된(입금·결제 확인·제작 완료·전달 완료) 예약만, 온라인 결제(토스가 자동 발급)는 뺌.
 * 꽃은 면세라 부가세 0, 초콜릿·인형·쇼핑백(과세)이 있으면 그 금액만 따로 한 줄 — 나누는 기준은 견적서(lib/documents)·토스와 같음
 */
export function buildNtsCashReceiptRows(reservations: StoredReservation[]): NtsCashReceiptRow[] {
  const rows: NtsCashReceiptRow[] = [];
  for (const reservation of reservations) {
    const { request } = reservation;
    if (!needsCashReceipt(reservation) || request.tossPayment) continue;
    // 입금 전(접수)은 아직 돈을 받지 않았으니 발급하지 않음
    if (reservation.status === "received") continue;
    if (request.cashReceiptType !== "income" && request.cashReceiptType !== "expense") continue;
    const purpose = request.cashReceiptType === "expense" ? 1 : 0;
    const number = request.cashReceiptNumber.replace(/[^0-9-]/g, "");
    const [, month, day] = request.date.split("-").map(Number);
    const memo = `새순 ${reservation.id.slice(0, 8).toUpperCase()} ${month}/${day} ${request.ordererName}`.slice(0, 60);
    const taxFree = businessInfo.taxType === "taxable" ? 0 : Math.min(taxFreeAmountOf(request), request.totalPrice);
    const taxable = request.totalPrice - taxFree;
    const mixed = taxFree > 0 && taxable > 0;
    if (taxFree > 0) rows.push({ purpose, number, total: taxFree, supply: taxFree, vat: 0, memo: mixed ? `${memo} 꽃(면세)` : memo });
    if (taxable > 0) rows.push({ purpose, number, total: taxable, ...splitVat(taxable), memo: mixed ? `${memo} 과세품` : memo });
  }
  return rows;
}
