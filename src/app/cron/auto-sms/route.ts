import { timingSafeEqual } from "node:crypto";
import { autoCancelUnpaidReservations } from "@/server/autoCancel";
import { sendDueAutoSms } from "@/server/autoSms";
import { autoDeliverOldReservations } from "@/server/autoStatus";
import { getCronSecret } from "@/server/env";
import { checkSmsGateHealth } from "@/server/smsHealth";
import { sendDueDriverReminders } from "@/server/driverNotify";

/**
 * 자동 문자 — Supabase pg_cron이 10분마다 부름 (schema.sql 2026-11-18 추가 SQL).
 * Authorization: Bearer <CRON_SECRET> 이 맞을 때만 실행. 응답에는 개수만 (손님 정보 없음)
 */
export const maxDuration = 60;

function isAuthorized(request: Request) {
  const secret = getCronSecret();
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) return new Response("Unauthorized", { status: 401 });

  // 받는 날 2일 지난 예약 → 전달 완료 (문자와 따로 — 실패해도 문자는 보냄)
  await autoDeliverOldReservations().catch((error) => {
    console.error("[cron] 자동 전달 완료 실패", error instanceof Error ? error.message : "unknown");
  });

  // 입금 기한 지난 계좌이체 예약 → 자동 취소 (문자보다 먼저 — 같은 실행에서 취소 안내 문자가 나감)
  await autoCancelUnpaidReservations().catch((error) => {
    console.error("[cron] 자동 취소 실패", error instanceof Error ? error.message : "unknown");
  });

  // 매장 폰(SMS Gate)이 멈춰 문자가 쌓여 있으면 텔레그램으로 알림 (예외 안 던짐)
  await checkSmsGateHealth();

  // 기사님 배송 확인 문자 (전날 저녁·3시간 전) — 실패해도 손님 자동 문자는 보냄
  await sendDueDriverReminders().catch((error) => {
    console.error("[cron] 기사님 확인 문자 실패", error instanceof Error ? error.message : "unknown");
  });

  try {
    const result = await sendDueAutoSms();
    return Response.json({ ok: true, ...result }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[cron] 자동 문자 실패", error instanceof Error ? error.message : "unknown");
    return Response.json({ ok: false }, { status: 500, headers: { "Cache-Control": "no-store" } });
  }
}
