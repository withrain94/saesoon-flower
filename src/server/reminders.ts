import "server-only";

import { addDaysToKey } from "@/lib/date";
import { buildPurchaseCheckReminder } from "@/lib/purchaseInvoices";
import { buildTomorrowReminderMessages } from "@/lib/reminderNotice";
import { toNowInTimeZone } from "@/lib/time";
import { ADMIN_HOME_PATH } from "./auth";
import { getSiteOrigin } from "./env";
import { sendTelegramMessage } from "./notify";
import { listReservationsOnDate } from "./reservations";

/**
 * 매장 텔레그램으로 "내일 예약 목록" 보내기 — 매일 저녁 app/cron/tomorrow-reminders 가 부름.
 * 날짜는 한국 시각 기준 내일. 결과는 개수만 돌려줌 (손님 정보는 응답에 넣지 않음)
 */
export async function sendTomorrowReminderList(now: Date = new Date()) {
  const date = addDaysToKey(toNowInTimeZone(now).dateKey, 1);
  const reservations = await listReservationsOnDate(date);
  const origin = getSiteOrigin();
  const messages = buildTomorrowReminderMessages(date, reservations, origin ? `${origin}${ADMIN_HOME_PATH}` : null);

  let sent = 0;
  for (const message of messages) sent += await sendTelegramMessage(message);
  return { date, reservations: reservations.length, messages: messages.length, sent };
}

/**
 * 매달 11일(한국 날짜) "지난달 매입 계산서 확인" 텔레그램 — 같은 저녁 실행에서 부름. 다른 날은 아무것도 안 보냄.
 * (2026-11-30 사용자 요청. 홈택스 자료는 매장이 직접 내려받아야 해서 알림만)
 */
export async function sendPurchaseCheckReminder(now: Date = new Date()) {
  const origin = getSiteOrigin();
  const text = buildPurchaseCheckReminder(
    toNowInTimeZone(now).dateKey,
    origin ? `${origin}${ADMIN_HOME_PATH}/purchase-invoices` : null,
  );
  return text ? sendTelegramMessage(text) : 0;
}
