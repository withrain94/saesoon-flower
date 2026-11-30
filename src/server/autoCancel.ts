import "server-only";

import { formatAdminDate, formatAdminTime } from "@/lib/adminFormat";
import { autoCancelMemoLine, shouldAutoCancel } from "@/lib/autoCancel";
import { getSiteOrigin } from "./env";
import { syncReservationToNotionById } from "./notion";
import { sendTelegramMessage } from "./notify";
import { autoCancelUnpaidReservation, listUnpaidReservations } from "./reservations";

/**
 * 입금 기한이 지난 계좌이체 예약을 자동 취소 (규칙은 lib/autoCancel, 2026-11-30 사용자 요청).
 * 자동 실행(app/cron/auto-sms)에서 자동 문자보다 먼저 부름 → 같은 실행에서 취소 안내 문자가 나감.
 * 취소하면 매장 메모에 한 줄 남기고, 노션 표 맞추고, 매장 텔레그램에 알림. 여러 번 불러도 같은 결과
 */
export async function autoCancelUnpaidReservations(now: Date = new Date()) {
  const candidates = (await listUnpaidReservations()).filter((reservation) => shouldAutoCancel(reservation, now));
  const canceled: string[] = [];
  for (const reservation of candidates) {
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
  return { canceled: canceled.length };
}
