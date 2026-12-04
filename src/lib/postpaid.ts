import type { PostpaidBilling, ReservationRequest, StoredReservation } from "@/types/reservation";

/**
 * 기업 후불(선입금 없이 진행 + 세금계산서 청구) 규칙 한 곳 (2026-12-04 사용자 요청 — 기업 예약은 선입금을 받지 않음).
 * 미수금 = 합계 − 미리 받은 금액 (다 받음 표시면 0)
 */
export function outstandingAmount(request: Pick<ReservationRequest, "totalPrice" | "postpaid">) {
  const billing = request.postpaid;
  if (!billing || billing.settledAt) return 0;
  return Math.max(0, request.totalPrice - billing.paidAmount);
}

/** 관리자 화면에서 받은 값 → 저장할 기록 (잘못되면 오류 문구) */
export type PostpaidInput = {
  paidAmount: number;
  invoiceAmount: number;
  invoiceEmail: string;
  invoiceIssued: boolean;
  settled: boolean;
};

export function applyPostpaidInput(
  previous: PostpaidBilling | undefined,
  input: PostpaidInput,
  totalPrice: number,
  now: Date,
): { billing: PostpaidBilling } | { error: string } {
  const paidAmount = Math.round(Number(input.paidAmount));
  const invoiceAmount = Math.round(Number(input.invoiceAmount));
  const invoiceEmail = String(input.invoiceEmail ?? "").trim().slice(0, 200);
  if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > totalPrice) {
    return { error: `미리 받은 금액은 0원 ~ ${totalPrice.toLocaleString("ko-KR")}원 사이로 적어 주세요.` };
  }
  if (!Number.isFinite(invoiceAmount) || invoiceAmount < 0 || invoiceAmount > 100_000_000) {
    return { error: "계산서 금액을 다시 확인해 주세요." };
  }
  if (invoiceEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(invoiceEmail)) {
    return { error: "계산서 받을 이메일 모양이 맞지 않아요." };
  }
  const stamp = now.toISOString();
  return {
    billing: {
      paidAmount,
      invoiceAmount,
      invoiceEmail,
      invoiceIssuedAt: input.invoiceIssued ? (previous?.invoiceIssuedAt ?? stamp) : null,
      settledAt: input.settled ? (previous?.settledAt ?? stamp) : null,
    },
  };
}

/** 노션 결제 칸 앞·목록 표시용 짧은 글 */
export function postpaidMark(request: Pick<ReservationRequest, "totalPrice" | "postpaid">) {
  if (!request.postpaid) return null;
  const left = outstandingAmount(request);
  return left > 0 ? `[후불·미수 ${left.toLocaleString("ko-KR")}원]` : "[후불 정산 완료]";
}

/** 미수금 화면에 보일 예약인가 — 취소 제외, 미수가 남았거나 계산서를 아직 안 냈으면 */
export function needsPostpaidFollowUp(reservation: Pick<StoredReservation, "status" | "request">) {
  const billing = reservation.request.postpaid;
  if (!billing || reservation.status === "canceled") return false;
  return outstandingAmount(reservation.request) > 0 || !billing.invoiceIssuedAt;
}
