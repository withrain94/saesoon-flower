import "server-only";

import { formatAdminDate, formatAdminTime } from "@/lib/adminFormat";
import { autoCancelMemoLine, shouldAutoCancel } from "@/lib/autoCancel";
import { toTossPaymentRecord } from "@/lib/tossPayment";
import type { StoredReservation } from "@/types/reservation";
import { getSiteOrigin } from "./env";
import { syncReservationToNotionById } from "./notion";
import { sendTelegramMessage } from "./notify";
import { autoCancelUnpaidReservation, listUnpaidReservations, saveTossPayment } from "./reservations";
import { cancelTossPayment, getTossPaymentByOrderId, syncTossPayment } from "./toss";

/**
 * 토스 예약 — 취소하기 전에 토스에 진짜 상태를 다시 물음 (웹훅을 놓쳤을 수 있어서).
 * 입금(결제)됐으면 '입금·결제 확인'으로 바뀌고 취소 안 함(false). 입금 기다리는 전용 계좌가 남아 있으면 닫음
 * (취소 뒤 입금되지 않게 — 못 닫으면 warnings에 적어 텔레그램). 2026-12-26 토스 라이브 키를 켜며 추가
 */
async function settleTossBeforeCancel(reservation: StoredReservation, warnings: string[]): Promise<boolean> {
  const orderId = reservation.payment?.orderId;
  if (!reservation.request.tossPayment || !orderId) return true;
  const found = await getTossPaymentByOrderId(orderId).catch(() => null);
  const record = found?.ok ? await syncTossPayment(reservation, found.payment) : reservation.payment;
  if (record?.status === "DONE") return false;
  if (record?.status === "WAITING_FOR_DEPOSIT" && record.paymentKey) {
    const result = await cancelTossPayment(record.paymentKey, "입금 기한이 지나 자동 취소").catch(() => null);
    const closed = result?.ok ? toTossPaymentRecord(result.payment, new Date()) : null;
    if (closed) await saveTossPayment(reservation.id, closed).catch(() => {});
    else warnings.push(`· ${reservation.id.slice(0, 8).toUpperCase()} 전용 입금 계좌를 못 닫았어요 — 관리자 상세에서 [결제 취소·환불]을 눌러 주세요.`);
  }
  return true;
}

/**
 * 입금 기한이 지난 계좌이체 예약을 자동 취소 (규칙은 lib/autoCancel, 2026-11-30 사용자 요청).
 * 자동 실행(app/cron/auto-sms)에서 자동 문자보다 먼저 부름 → 같은 실행에서 취소 안내 문자가 나감.
 * 취소하면 매장 메모에 한 줄 남기고, 노션 표 맞추고, 매장 텔레그램에 알림. 여러 번 불러도 같은 결과
 */
export async function autoCancelUnpaidReservations(now: Date = new Date()) {
  const candidates = (await listUnpaidReservations()).filter((reservation) => shouldAutoCancel(reservation, now));
  const canceled: string[] = [];
  const warnings: string[] = [];
  for (const reservation of candidates) {
    if (!(await settleTossBeforeCancel(reservation, warnings))) continue;
    const memoLine = autoCancelMemoLine(reservation);
    const memo = reservation.adminMemo ? `${memoLine}\n${reservation.adminMemo}` : memoLine;
    if (!(await autoCancelUnpaidReservation(reservation.id, memo))) continue;
    const origin = getSiteOrigin();
    canceled.push(
      [
        `· ${formatAdminDate(reservation.request.date)} ${formatAdminTime(reservation.request.time)} ${reservation.request.ordererName} (${reservation.id.slice(0, 8).toUpperCase()}) ${reservation.request.totalPrice.toLocaleString("ko-KR")}원`,
        origin ? `  ${origin}/admin/${reservation.id}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
    );
    await syncReservationToNotionById(reservation.id).catch(() => {});
  }
  if (canceled.length > 0) {
    await sendTelegramMessage(
      `⏰ 입금 기한이 지나 자동 취소했어요 (${canceled.length}건)\n입금하신 분이면 관리자 상세에서 상태를 다시 바꿔 주세요.\n\n${canceled.join("\n")}`,
    ).catch(() => {});
  }
  if (warnings.length > 0) {
    await sendTelegramMessage(`⚠️ 자동 취소한 토스 예약\n${warnings.join("\n")}`).catch(() => {});
  }
  return { canceled: canceled.length };
}
