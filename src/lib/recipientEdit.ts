import { getEventOn } from "@/data/events";
import {
  BLACKBOARD_CUSTOM,
  blackboardPresetsByCategory,
  messageOptionsByCategory,
  orchidRestaurants,
  PHONE_PATTERN,
} from "@/data/reservationOptions";
import { ko } from "@/i18n/ko";
import { describeDeliveryMessage, describeDeliveryName, formatAdminDate, formatAdminTime } from "@/lib/adminFormat";
import { addDaysToKey } from "@/lib/date";
import { formatReceiptNumber } from "@/lib/format";
import { getSlotHour, isRedDay, type Now } from "@/lib/time";
import { needsDeliveryAddress } from "@/lib/units";
import type { MessageType, OrchidDelivery, ReservationDelivery, ReservationRequest, ReservationStatus } from "@/types/reservation";

/**
 * 손님이 예약 조회 화면에서 받는 분 정보(성함·연락처·배송지, 호접난 식당)를 고치는 규칙 (2026-11-24 사용자 요청)
 * + 보내는 분 정보(예약자 성함·연락처, 행사 날 토퍼의 보내는 분)도 (2026-12-02 사용자 요청).
 * 화면(components/lookup)과 서버 함수(server/actions/lookup)가 같이 씀. 날짜·시간·상품·금액·메시지는 고칠 수 없음.
 *
 * 고칠 수 있는 기한 (사용자 결정):
 * - 토·일·공휴일 예약 → 그 전 마지막 평일 오후 5시 전까지 (토·일은 금요일, 2026-12-23 사용자 요청으로 공휴일도)
 * - 오전 9시 이전(9시 포함) 예약 → 전날 오후 5시 전까지
 * - 그 외 → 예약 시간 3시간 전까지 (2026-12-20 사용자 요청으로 2 → 3, 당일 예약 기한과 같게)
 */

/** 9시 예약도 "9시 이전"에 넣음 (예약 마감 규칙이 다음날 9시까지 막는 것과 같게) */
const EARLY_LAST_HOUR = 9;
const CLOSE_HOUR = 17;
const LEAD_HOURS = 3;

/** 고칠 수 있는 마지막 시각 (한국 시각) — 이 시각 "전"까지 */
export function getRecipientEditDeadline(dateKey: string, slot: string): { dateKey: string; hour: number } {
  if (isRedDay(dateKey)) {
    let before = addDaysToKey(dateKey, -1);
    while (isRedDay(before)) before = addDaysToKey(before, -1);
    return { dateKey: before, hour: CLOSE_HOUR };
  }
  const hour = getSlotHour(slot);
  if (hour <= EARLY_LAST_HOUR) return { dateKey: addDaysToKey(dateKey, -1), hour: CLOSE_HOUR };
  return { dateKey, hour: hour - LEAD_HOURS };
}

/** 지금(한국 시각) 손님이 받는 분 정보를 고칠 수 있는지 — 취소·전달 완료·취소 요청 중이면 안 됨 */
export function canEditRecipients(
  reservation: { status: ReservationStatus; cancelRequested: boolean; date: string; time: string },
  now: Now,
) {
  if (reservation.status === "canceled" || reservation.status === "delivered" || reservation.cancelRequested) return false;
  const deadline = getRecipientEditDeadline(reservation.date, reservation.time);
  if (now.dateKey !== deadline.dateKey) return now.dateKey < deadline.dateKey;
  return now.minutes < deadline.hour * 60;
}

export type RecipientEditInput = {
  /** 받는 날짜·시간 — 관리자 화면에서만 보냄 (없으면 그대로, 2026-12-02 사용자 요청). 예약 마감 규칙은 보지 않음 */
  schedule?: { date: string; time: string };
  /** 예약자(보내는 분) — 없으면 그대로 */
  orderer?: { name: string; phone: string };
  /** request.deliveries와 같은 순서·개수. topperSender는 토퍼를 넣는 상품만 (없으면 그대로) */
  deliveries: {
    recipientName: string;
    recipientPhone: string;
    recipientAddress: string;
    topperSender?: string;
    /** 장기과정 수료식 토퍼의 수료 과정 — 관리자 화면에서만 보냄 (없으면 그대로) */
    topperCourse?: string;
    /** 메시지 — 관리자 화면에서만 보냄 (없으면 그대로, 2026-12-02 사용자 요청) */
    message?: MessageEdit;
  }[];
  /** 호접난 식당 배송일 때만 */
  orchid: { restaurant: string; reservationName: string } | null;
};

export type MessageEdit = {
  messageType: MessageType;
  memo: string;
  ribbonLeft: string;
  ribbonRight: string;
  blackboard: string;
  /** 블랙보드 문구 선택지 id 또는 BLACKBOARD_CUSTOM(직접 입력) */
  blackboardPreset: string;
};

/**
 * 메시지 고치기 — 그 종류에서 고를 수 있는 방식만, 글자 수는 신청서 검사와 같게.
 * 블랙보드 선택지(호접난 등)는 고른 문구를 그대로 적고, "알아서"면 비움
 */
function applyMessageEdit(delivery: ReservationDelivery, value: unknown): Pick<ReservationDelivery, keyof MessageEdit> | null {
  if (value === undefined) return null;
  const m = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
  const types = messageOptionsByCategory[delivery.category];
  const messageType = types.find((type) => type === m.messageType);
  if (!messageType) return null;
  let blackboard = messageType === "blackboard" ? str(m.blackboard, 100) : "";
  let blackboardPreset = "";
  if (messageType === "blackboard") {
    const presets = blackboardPresetsByCategory[delivery.category];
    const preset = presets?.find((item) => item.id === m.blackboardPreset);
    if (preset) {
      blackboardPreset = preset.id;
      blackboard = preset.text;
    } else {
      blackboardPreset = BLACKBOARD_CUSTOM;
    }
  }
  return {
    messageType,
    memo: messageType === "memo" ? str(m.memo, 500) : "",
    ribbonLeft: messageType === "ribbon" ? str(m.ribbonLeft, 50) : "",
    ribbonRight: messageType === "ribbon" ? str(m.ribbonRight, 50) : "",
    blackboard,
    blackboardPreset,
  };
}

export type RecipientEditError =
  | "ordererName"
  | "ordererPhone"
  | "recipientName"
  | "recipientPhone"
  | "recipientAddress"
  | "orchidRestaurant"
  | "orchidReservationName"
  | "topperCourse"
  | "schedule"
  | "unchanged"
  | "invalid";

const PHONE = new RegExp(`^(?:${PHONE_PATTERN})$`);
const str = (value: unknown, max: number) => (typeof value === "string" ? value.trim().slice(0, max) : "");

/** 토퍼를 넣는 상품인지 — 특별한 날 + 행사 꽃 "예" + 토퍼 넣는 종류 (신청서와 같은 조건) */
export function hasTopper(request: ReservationRequest, delivery: ReservationDelivery) {
  const event = getEventOn(request.date);
  return Boolean(event && request.forEvent && event.topperCategories.includes(delivery.category));
}

/** 고친 값을 신청서 검사와 같은 규칙으로 확인하고, 받는 분 칸만 바꾼 예약 내용을 돌려줌 */
export function applyRecipientEdit(
  request: ReservationRequest,
  input: unknown,
): { ok: true; request: ReservationRequest } | { ok: false; code: RecipientEditError } {
  const raw = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const rawDeliveries = Array.isArray(raw.deliveries) ? raw.deliveries : [];
  if (rawDeliveries.length !== request.deliveries.length) return { ok: false, code: "invalid" };

  let { date, time } = request;
  if (raw.schedule !== undefined) {
    const schedule = (typeof raw.schedule === "object" && raw.schedule !== null ? raw.schedule : {}) as Record<string, unknown>;
    date = str(schedule.date, 10);
    time = str(schedule.time, 5);
    const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && addDaysToKey(date, 0) === date && /^([01]\d|2[0-3]):00$/.test(time);
    if (!valid) return { ok: false, code: "schedule" };
  }

  let { ordererName, ordererPhone } = request;
  if (raw.orderer !== undefined) {
    const orderer = (typeof raw.orderer === "object" && raw.orderer !== null ? raw.orderer : {}) as Record<string, unknown>;
    ordererName = str(orderer.name, 50);
    ordererPhone = str(orderer.phone, 25);
    if (!ordererName) return { ok: false, code: "ordererName" };
    if (!PHONE.test(ordererPhone)) return { ok: false, code: "ordererPhone" };
  }

  const deliveries = [];
  for (const [index, delivery] of request.deliveries.entries()) {
    const d = (rawDeliveries[index] ?? {}) as Record<string, unknown>;
    const recipientName = str(d.recipientName, 50);
    const recipientPhone = str(d.recipientPhone, 25);
    const needsAddress = needsDeliveryAddress(request.receiveMethod, delivery.category);
    const recipientAddress = needsAddress ? str(d.recipientAddress, 200) : "";
    if (recipientPhone && !PHONE.test(recipientPhone)) return { ok: false, code: "recipientPhone" };
    if (needsAddress && !recipientName) return { ok: false, code: "recipientName" };
    if (needsAddress && !recipientPhone) return { ok: false, code: "recipientPhone" };
    if (needsAddress && !recipientAddress) return { ok: false, code: "recipientAddress" };
    const topperSender =
      hasTopper(request, delivery) && d.topperSender !== undefined ? str(d.topperSender, 40) : delivery.topperSender;
    const asksCourse = hasTopper(request, delivery) && Boolean(getEventOn(request.date)?.topperAsksCourse);
    const topperCourse = asksCourse && d.topperCourse !== undefined ? str(d.topperCourse, 40) : delivery.topperCourse;
    if (asksCourse && d.topperCourse !== undefined && !topperCourse) return { ok: false, code: "topperCourse" };
    const message = d.message === undefined ? null : applyMessageEdit(delivery, d.message);
    if (d.message !== undefined && !message) return { ok: false, code: "invalid" };
    deliveries.push({ ...delivery, recipientName, recipientPhone, recipientAddress, topperSender, topperCourse, ...message });
  }

  let orchidDelivery: OrchidDelivery | null = request.orchidDelivery;
  if (orchidDelivery?.method === "restaurant") {
    const rawOrchid = (raw.orchid ?? {}) as Record<string, unknown>;
    const restaurant = str(rawOrchid.restaurant, 200);
    const reservationName = str(rawOrchid.reservationName, 50);
    if (!restaurant) return { ok: false, code: "orchidRestaurant" };
    if (orchidRestaurants.some((name) => name === restaurant) && !reservationName) {
      return { ok: false, code: "orchidReservationName" };
    }
    orchidDelivery = { ...orchidDelivery, restaurant, reservationName };
  }

  const next = { ...request, date, time, ordererName, ordererPhone, deliveries, orchidDelivery };
  if (describeRecipientChanges(request, next).length === 0) return { ok: false, code: "unchanged" };
  return { ok: true, request: next };
}

const show = (value: string) => value || "(비움)";

/** 바뀐 칸 목록 (텔레그램 알림용, 한국어) */
export function describeRecipientChanges(before: ReservationRequest, after: ReservationRequest) {
  const lines: string[] = [];
  if (before.date !== after.date || before.time !== after.time) {
    lines.push(`• 받는 날짜·시간: ${formatAdminDate(before.date)} ${formatAdminTime(before.time)} → ${formatAdminDate(after.date)} ${formatAdminTime(after.time)}`);
  }
  if (before.ordererName !== after.ordererName) lines.push(`• 예약자(보내는 분) 성함: ${show(before.ordererName)} → ${show(after.ordererName)}`);
  if (before.ordererPhone !== after.ordererPhone) lines.push(`• 예약자(보내는 분) 연락처: ${show(before.ordererPhone)} → ${show(after.ordererPhone)}`);
  before.deliveries.forEach((old, index) => {
    const next = after.deliveries[index];
    if (!next) return;
    const fields = [
      ["성함", old.recipientName, next.recipientName],
      ["연락처", old.recipientPhone, next.recipientPhone],
      ["배송지", old.recipientAddress, next.recipientAddress],
      ["토퍼 보내는 분", old.topperSender, next.topperSender],
      ["토퍼 수료 과정", old.topperCourse, next.topperCourse],
      ["메시지", describeDeliveryMessage(old), describeDeliveryMessage(next)],
    ].filter(([, a, b]) => a !== b);
    if (fields.length === 0) return;
    lines.push(`• ${describeDeliveryName(before, old)}`);
    for (const [label, a, b] of fields) lines.push(`   ${label}: ${show(a)} → ${show(b)}`);
  });
  const oldOrchid = before.orchidDelivery;
  const newOrchid = after.orchidDelivery;
  if (oldOrchid && newOrchid) {
    if (oldOrchid.restaurant !== newOrchid.restaurant) {
      lines.push(`• 호접난 식당: ${show(oldOrchid.restaurant)} → ${show(newOrchid.restaurant)}`);
    }
    if (oldOrchid.reservationName !== newOrchid.reservationName) {
      lines.push(`• 식당 예약 이름: ${show(oldOrchid.reservationName)} → ${show(newOrchid.reservationName)}`);
    }
  }
  return lines;
}

/** 손님이 받는 분 정보를 고쳤을 때 매장 텔레그램 알림 (한국어) */
export function buildRecipientEditNotice(
  id: string,
  before: ReservationRequest,
  after: ReservationRequest,
  status: ReservationStatus,
  adminUrl: string | null,
) {
  return [
    `✏️ 손님이 예약 정보(보내는 분·받는 분)를 고쳤어요 · 접수번호 ${formatReceiptNumber(id)}`,
    `📅 ${formatAdminDate(before.date)} ${formatAdminTime(before.time)} · ${ko.receive.methods[before.receiveMethod].label}`,
    `👤 ${before.ordererName} · ${before.ordererPhone}`,
    ...describeRecipientChanges(before, after),
    ...(status === "made" ? ["⚠️ 이미 제작 완료로 표시된 예약이에요 — 바뀐 내용을 확인해 주세요."] : []),
    ...(adminUrl ? [`관리자: ${adminUrl}`] : []),
  ].join("\n");
}
