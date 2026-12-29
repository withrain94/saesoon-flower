import { addDaysToKey } from "@/lib/date";
import { isStorePayment } from "@/lib/payment";
import { getSlotHour, toNowInTimeZone } from "@/lib/time";
import type { StoredReservation } from "@/types/reservation";

/**
 * 입금 안 된 계좌이체 예약 자동 취소 (2026-11-30 사용자 요청) — 규칙만. 실행은 server/autoCancel (10분마다 cron/auto-sms).
 * 사용자 결정: 접수 후 24시간 + 받는 시간이 가까우면 받는 시간 3시간 전까지로 당김 / 계좌이체만 / 기능을 켠 뒤 들어온 예약부터.
 * 취소 3시간 전 예약자에게 입금 안내 문자, 취소 뒤 취소 안내 문자(lib/autoSms).
 * 입금 기한이 밤(0~10시)에 걸리면 아침 10시로 미룸 (안내 문자가 밤에 못 가므로) — 10시면 받는 시간에 너무 가까우면 전날 밤 11시로.
 * 빼는 예약: 네이버·매장 예약(📞)·손님 취소 요청 중
 * 토스 온라인 결제(예약 전용 가상계좌·개인카드)도 같은 기한 규칙 (2026-12-26 토스 라이브 키를 켜며 사용자 요청 — 그전엔 뺐음).
 * 가상계좌 입금 기한도 이 기한에 맞춰 만듦(lib/tossPayment의 virtualAccountValidHours)
 */

/** 이때부터 접수된 예약만 자동 취소 (그 전 예약은 매장이 직접 확인 — 사용자 선택) */
export const AUTO_CANCEL_START = "2026-11-30T11:00:00+09:00";

/** 접수 후 입금 기한 */
export const PAYMENT_DEADLINE_HOURS = 24;
/** 받는 시간 이만큼 전에는 입금이 돼 있어야 함 (만들 시간) */
export const DEADLINE_BEFORE_RECEIVE_HOURS = 3;
/** 입금 안내 문자 — 기한 이만큼 전 */
export const PAYMENT_REMINDER_BEFORE_HOURS = 3;
/** 접수 후 이만큼 지나도 입금 전이면 입금 요청 문자 (2026-12-15 사용자 요청) */
export const PAYMENT_REQUEST_AFTER_HOURS = 1;
/** 이때부터 접수된 예약만 접수 1시간 뒤 입금 요청 문자 (2026-12-15 사용자 요청으로 그날 0시부터 — 그날 입금 전 계좌이체 2건에도 보냄) */
export const PAYMENT_REQUEST_START = "2026-12-15T00:00:00+09:00";
/** 접수하고 적어도 이만큼은 기다림 (당일 예약 등 기한이 너무 짧을 때) */
const MIN_WAIT_HOURS = 1;

/** 자동 취소한 예약의 매장 메모 첫 글자 — 취소 안내 문자를 "자동 취소" 문구로 고를 때도 씀 */
export const AUTO_CANCEL_MEMO_MARK = "⏰ 입금 기한이 지나 자동 취소";

/** 매장 예약 넣기로 넣은 예약 (server/actions/store 의 매장 메모) */
const STORE_MEMO_MARK = "📞 매장 예약";

const HOUR = 60 * 60 * 1000;

export type AutoCancelReservation = Pick<StoredReservation, "createdAt" | "status" | "request"> &
  Partial<Pick<StoredReservation, "adminMemo" | "cancelRequest" | "payment">>;

function kst(dateKey: string, hour: number) {
  return new Date(`${dateKey}T${String(hour).padStart(2, "0")}:00:00+09:00`);
}

/** 자동 취소 대상 — 기능 켠 뒤 접수된, 입금 전, 계좌이체 또는 토스 온라인 결제(카드 포함) 손님 신청 */
export function isAutoCancelTarget(reservation: AutoCancelReservation) {
  const { request } = reservation;
  return (
    reservation.status === "received" &&
    // 매장 결제(손님이 매장에 와서 단말기로)도 같은 기한 (2026-12-30 사용자 요청)
    (request.paymentMethod === "bank" || request.tossPayment || isStorePayment(request)) &&
    // 토스 결제는 됐는데 금액이 달라 접수에 머문 예약은 매장이 확인 (자동 취소 안 함)
    reservation.payment?.status !== "DONE" &&
    !request.naver &&
    // 기업 후불(선입금 없이 진행)은 자동 취소 안 함 (2026-12-04 사용자 요청)
    !request.postpaid &&
    !reservation.cancelRequest &&
    !(reservation.adminMemo ?? "").startsWith(STORE_MEMO_MARK) &&
    new Date(reservation.createdAt) >= new Date(AUTO_CANCEL_START)
  );
}

/** 입금 기한 (이 시각이 되면 자동 취소) */
export function paymentDeadline(reservation: AutoCancelReservation): Date {
  const created = new Date(reservation.createdAt).getTime();
  const at = kst(reservation.request.date, getSlotHour(reservation.request.time)).getTime();
  let deadline = Math.min(created + PAYMENT_DEADLINE_HOURS * HOUR, at - DEADLINE_BEFORE_RECEIVE_HOURS * HOUR);

  // 밤 0시~아침 10시 → 그날 아침 10시 (받는 시간 1시간 전보다 늦으면 전날 밤 11시)
  const local = toNowInTimeZone(new Date(deadline));
  if (local.minutes < 10 * 60) {
    const ten = kst(local.dateKey, 10).getTime();
    deadline = ten <= at - HOUR ? ten : kst(addDaysToKey(local.dateKey, -1), 23).getTime();
  }
  return new Date(Math.max(deadline, created + MIN_WAIT_HOURS * HOUR));
}

/** 입금 안내 문자를 보낼 때 — 기한 3시간 전부터 기한까지 (접수가 그보다 늦으면 접수하자마자) */
export function paymentReminderWindow(reservation: AutoCancelReservation) {
  const deadline = paymentDeadline(reservation);
  const from = Math.max(new Date(reservation.createdAt).getTime(), deadline.getTime() - PAYMENT_REMINDER_BEFORE_HOURS * HOUR);
  return { from: new Date(from), until: deadline };
}

/**
 * 접수 1시간 뒤 입금 요청 문자를 보낼 때 — 접수 1시간 뒤부터 기한 안내 문자 때까지.
 * 기한이 짧아 기한 안내 문자가 그보다 먼저 나가는 예약(당일·다음날 이른 예약)은 null (문자가 겹치지 않게)
 */
export function paymentRequestWindow(reservation: AutoCancelReservation) {
  if (new Date(reservation.createdAt) < new Date(PAYMENT_REQUEST_START)) return null;
  const from = new Date(reservation.createdAt).getTime() + PAYMENT_REQUEST_AFTER_HOURS * HOUR;
  const until = paymentReminderWindow(reservation).from.getTime();
  return from < until ? { from: new Date(from), until: new Date(until) } : null;
}

/** 지금 자동 취소할 예약인가 */
export function shouldAutoCancel(reservation: AutoCancelReservation, now: Date) {
  return isAutoCancelTarget(reservation) && now >= paymentDeadline(reservation);
}

/** "12/1 오후 2시" · "12/1 오후 2시 30분" (문자·메모용, 한국 시각) */
export function formatDeadline(deadline: Date) {
  const { dateKey, minutes } = toNowInTimeZone(deadline);
  const [, month, day] = dateKey.split("-").map(Number);
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  // 정오는 "낮 12시" (2026-12-15 사용자 요청)
  const hourText = hour < 12 ? `오전 ${hour === 0 ? 12 : hour}시` : hour === 12 ? "낮 12시" : `오후 ${hour - 12}시`;
  return `${month}/${day} ${hourText}${minute ? ` ${minute}분` : ""}`;
}

/** 손님 화면용 — 입금 기한(ISO)을 한국 시각 날짜·시·분으로 (언어별 문구는 t.format.deadline) */
export function paymentDeadlineParts(deadlineIso: string) {
  const { dateKey, minutes } = toNowInTimeZone(new Date(deadlineIso));
  return { dateKey, hour: Math.floor(minutes / 60), minute: minutes % 60 };
}

/** 자동 취소 때 매장 메모에 붙이는 줄 */
export function autoCancelMemoLine(reservation: AutoCancelReservation) {
  return `${AUTO_CANCEL_MEMO_MARK} (기한 ${formatDeadline(paymentDeadline(reservation))})`;
}

/** 자동 취소된 예약인가 (매장 메모로 알아봄) */
export function wasAutoCanceled(reservation: AutoCancelReservation) {
  return reservation.status === "canceled" && (reservation.adminMemo ?? "").includes(AUTO_CANCEL_MEMO_MARK);
}
