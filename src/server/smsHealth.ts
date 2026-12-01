import "server-only";

import { buildSmsGateAlert, findSmsGateProblems } from "@/lib/smsGateHealth";
import { sendTelegramMessage } from "./notify";
import { getSmsGateStatus } from "./sms";

/**
 * 매장 폰(SMS Gate)이 멈췄으면 매장 텔레그램으로 알림 — 자동 문자 실행(10분마다)에서 부름 (2026-12-01 사용자 요청).
 * 규칙·문구는 lib/smsGateHealth. 실패해도 예외를 던지지 않음
 */
export async function checkSmsGateHealth(now: Date = new Date()) {
  try {
    const status = await getSmsGateStatus();
    if (!status) return { alerted: false };
    const text = buildSmsGateAlert(findSmsGateProblems(status.messages, now), status.lastSeen);
    if (!text) return { alerted: false };
    await sendTelegramMessage(text);
    return { alerted: true };
  } catch (error) {
    console.error("[sms-health] 확인 실패", error instanceof Error ? error.name : "unknown");
    return { alerted: false };
  }
}
