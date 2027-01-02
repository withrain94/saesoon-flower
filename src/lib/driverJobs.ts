import { describeChocolates, describeDeliveryAddress, describeDeliveryMessage, formatAdminDate, formatAdminTime } from "@/lib/adminFormat";
import { phoneDigits } from "@/lib/customerLookup";
import { courierDriverId } from "@/lib/drivers";
import { formatReceiptNumber } from "@/lib/format";
import { isCourierRequested } from "@/lib/courierSettlement";
import { addDaysToKey } from "@/lib/date";
import { getSavedItemKindName } from "@/lib/selection";
import type { CourierRecord, ReservationStatus, StoredReservation } from "@/types/reservation";

/**
 * 기사님 화면(/driver, 2026-12-29 사용자 요청) — "기사님께 부탁"한 배송만, **가격 없이**
 * 품목·날짜·몇 시까지·특이사항·메시지·보내는 분 연락처·받는 분 연락처·주소.
 */

/** 기사님 특이사항 최대 글자 수 */
export const DRIVER_NOTE_MAX = 300;

/** 기사님 문자 결과를 기다리는 시간 — 매장 폰 확인은 최대 40초라 넉넉히 */
export const DRIVER_SMS_WAIT_MS = 90_000;

export type DriverStop = {
  /** 이 받는 분께 가는 품목 (금액 없이) — "꽃바구니 ×2" */
  items: string[];
  /** 이 받는 분 꽃에 들어가는 메시지 — "리본 · 왼쪽 …" (메시지 없음은 빼고, 같은 문구는 한 번, 2026-12-29 사용자 요청) */
  messages: string[];
  recipientName: string;
  recipientPhone: string;
  address: string;
};

/** 기사님 답 — waiting(답 전) · accepted(수락 = 최종 결정) · declined(거절) */
export type CourierAnswer = "waiting" | "accepted" | "declined";

export function courierAnswer(courier: CourierRecord | undefined): CourierAnswer {
  return courier?.answer ?? "waiting";
}

/** 제작 완료 문자는 배송을 수락한 기사님에게만 보냄. */
export function canSendDriverReadySms(status: ReservationStatus, request: Pick<StoredReservation["request"], "receiveMethod" | "courier">) {
  return status === "made" && request.receiveMethod === "delivery" && courierAnswer(request.courier) === "accepted";
}

export type DriverReadySmsStatus = { state: "sending" | "sent" | "failed"; updatedAt: string };

export type DriverJob = {
  id: string;
  /** 기사님 답 — 거절한 건 목록에 안 나옴 */
  answer: Exclude<CourierAnswer, "declined">;
  receipt: string;
  dateKey: string;
  /** "12월 30일(수)" */
  dateLabel: string;
  /** "오전 10:00까지" */
  until: string;
  note: string;
  ordererName: string;
  ordererPhone: string;
  /** 초콜릿·쇼핑백 등 함께 가는 것 — 없으면 "" */
  extras: string;
  stops: DriverStop[];
};

/** 기사님께 보일 예약인지 — 기사님께 부탁 + 기사님이 거절 안 함 + 배송 + 취소 아님 + 받는 날이 fromDateKey 이후 */
export function isDriverJob(reservation: StoredReservation, fromDateKey: string) {
  return (
    Boolean(reservation.request.courier) &&
    courierAnswer(reservation.request.courier) !== "declined" &&
    reservation.request.receiveMethod === "delivery" &&
    reservation.status !== "canceled" &&
    reservation.request.date >= fromDateKey
  );
}

export function buildDriverJob(reservation: StoredReservation): DriverJob {
  const { request } = reservation;
  // 같은 받는 분(이름+연락처+주소)에게 가는 꽃은 한 곳으로 모음
  const stops: (DriverStop & { counts: Map<string, number> })[] = [];
  for (const delivery of request.deliveries) {
    const address = describeDeliveryAddress(request, delivery) ?? "";
    const key = [delivery.recipientName.trim(), phoneDigits(delivery.recipientPhone), address.trim()].join("|");
    let stop = stops.find((candidate) => [candidate.recipientName.trim(), phoneDigits(candidate.recipientPhone), candidate.address.trim()].join("|") === key);
    if (!stop) {
      stop = { items: [], messages: [], recipientName: delivery.recipientName, recipientPhone: delivery.recipientPhone, address, counts: new Map() };
      stops.push(stop);
    }
    // 상품 이름의 금액("꽃다발 6만원")도 빼고 종류만 (2026-12-29 사용자 요청: 기사님 화면에 가격 안 보이게)
    const name = getSavedItemKindName(delivery);
    stop.counts.set(name, (stop.counts.get(name) ?? 0) + 1);
    if (delivery.messageType !== "none") {
      const message = describeDeliveryMessage(delivery);
      if (message && !stop.messages.includes(message)) stop.messages.push(message);
    }
  }
  const answer = courierAnswer(request.courier);
  return {
    id: reservation.id,
    answer: answer === "declined" ? "waiting" : answer,
    receipt: formatReceiptNumber(reservation.id),
    dateKey: request.date,
    dateLabel: formatAdminDate(request.date),
    until: `${formatAdminTime(request.time)}까지`,
    note: request.courier?.note?.trim() ?? "",
    ordererName: request.ordererName,
    ordererPhone: request.ordererPhone,
    extras: describeChocolates(request),
    stops: stops.map(({ counts, ...stop }) => ({
      ...stop,
      items: [...counts].map(([name, count]) => (count > 1 ? `${name} ×${count}` : name)),
    })),
  };
}

/** 기사님 화면 목록 — 그 기사님께 부탁한 배송만, 받는 날·시간 순 */
export function buildDriverJobs(reservations: StoredReservation[], fromDateKey: string, driverId: string): DriverJob[] {
  return reservations
    .filter((reservation) => isDriverJob(reservation, fromDateKey) && courierDriverId(reservation.request.courier) === driverId)
    .sort((a, b) => (a.request.date + a.request.time).localeCompare(b.request.date + b.request.time))
    .map(buildDriverJob);
}

/** 기사님 번호 확인 — 휴대폰 번호(숫자 10~11자리)만 저장 */
export function normalizeDriverPhone(text: string): string | null {
  const digits = phoneDigits(text);
  return /^01\d{8,9}$/.test(digits) ? digits : null;
}

/** "01012345678" → "010-1234-5678" */
export function formatDriverPhone(digits: string) {
  return digits.length === 11 ? `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7)}` : digits;
}

/**
 * 기사님께 보내는 새 배송 요청 문자 (2026-12-29 사용자 요청) — 가격·손님 연락처 없이 날짜·시간·품목·배송지 + 수락 화면 주소
 */
export function buildDriverRequestSms(job: DriverJob, driverUrl: string) {
  const places = job.stops.map((stop) => stop.address).filter(Boolean);
  return [
    "[새순꽃집] 새 배송 요청이 왔어요",
    `${job.dateLabel} ${job.until}`,
    `품목: ${job.stops.flatMap((stop) => stop.items).join(", ")}`,
    places.length > 0 ? `배송지: ${[...new Set(places)].join(" / ")}` : "",
    `수락·거절: ${driverUrl}`,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * 기사님 배송 잊지 않게 확인 문자 (2027-01-01 사용자 요청) — 기사님이 [수락]한 배송만.
 *  eve: 받는 날 전날 오후 6시~밤 11시 / before3h: 받는 시간 3시간 전~받는 시간 (아침 7시 전이면 7시부터)
 * 이미 배송 완료 사진이 올라왔거나 취소·전달 완료면 안 보냄. kind는 부탁마다 다르게(다시 부탁하면 또 보냄)
 */
export type DriverReminderKind = "eve" | "before3h";

const DRIVER_EVE_FROM_HOUR = 18;
const DRIVER_EVE_UNTIL_HOUR = 23;
const DRIVER_LEAD_HOURS = 3;
const DRIVER_EARLIEST_HOUR = 7;

function kstAt(dateKey: string, hour: number, minute = 0) {
  return new Date(`${dateKey}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+09:00`);
}

function previousDateKey(dateKey: string) {
  const date = new Date(`${dateKey}T12:00:00+09:00`);
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

export function driverReminderLogKind(kind: DriverReminderKind, requestedAt: string) {
  return `driver_remind_${kind}:${requestedAt}`;
}

export function dueDriverReminders(reservation: Pick<StoredReservation, "status" | "request">, now: Date): DriverReminderKind[] {
  const { request } = reservation;
  if (request.receiveMethod !== "delivery" || courierAnswer(request.courier) !== "accepted" || request.courier?.deliveredSmsAt) return [];
  if (reservation.status === "canceled" || reservation.status === "delivered") return [];
  const [hour, minute] = request.time.split(":").map(Number);
  if (!Number.isFinite(hour)) return [];
  const deliveryAt = kstAt(request.date, hour, minute || 0);
  const due: DriverReminderKind[] = [];
  const eve = previousDateKey(request.date);
  if (now >= kstAt(eve, DRIVER_EVE_FROM_HOUR) && now < kstAt(eve, DRIVER_EVE_UNTIL_HOUR)) due.push("eve");
  const leadFrom = new Date(deliveryAt.getTime() - DRIVER_LEAD_HOURS * 60 * 60 * 1000);
  const earliest = kstAt(request.date, DRIVER_EARLIEST_HOUR);
  const from = leadFrom < earliest ? earliest : leadFrom;
  if (now >= from && now < deliveryAt) due.push("before3h");
  return due;
}

export function buildDriverReminderSms(job: DriverJob, kind: DriverReminderKind, driverUrl: string) {
  const places = [...new Set(job.stops.map((stop) => stop.address).filter(Boolean))];
  return [
    kind === "eve" ? "[새순꽃집] 기사님, 내일 배송 잊지 말아 주세요 🙏" : "[새순꽃집] 기사님, 오늘 배송 시간이 다가와요 (약 3시간 전)",
    `배송: ${job.dateLabel} ${job.until} · ${job.receipt}`,
    `품목: ${job.stops.flatMap((stop) => stop.items).join(", ")}`,
    places.length ? `배송지: ${places.join(" / ")}` : "",
    job.note ? `특이사항: ${job.note}` : "",
    "배송하신 뒤 배송 완료 사진을 올려 주세요.",
    `배송 상세: ${driverUrl}`,
  ].filter(Boolean).join("\n");
}

/** 제작 완료 알림: 기사님이 맡은 배송을 구분할 수 있게, 가격·손님 연락처는 제외. */
export function buildDriverReadySms(job: DriverJob, driverUrl: string) {
  const places = [...new Set(job.stops.map((stop) => stop.address).filter(Boolean))];
  return [
    "[새순꽃집] 기사님, 맡으신 배송 건 제작이 끝났어요. 매장에서 픽업하실 수 있어요.",
    `배송: ${job.dateLabel} ${job.until} · ${job.receipt}`,
    places.length ? `배송지: ${places.join(" / ")}` : "",
    `배송 상세: ${driverUrl}`,
  ].filter(Boolean).join("\n");
}

/** 기사님 화면 정산 여부 — 금액 없이 날짜별로 (2027-01-01 사용자 요청) */
export type DriverSettlementDay = {
  dateKey: string;
  /** "12월 30일(수)" */
  dateLabel: string;
  /** 그날 기사님 배송 건수 */
  count: number;
  /** done = 그날 전부 정산 완료 · partial = 일부만 · waiting = 정산 전 */
  state: "done" | "partial" | "waiting";
};

export const DRIVER_SETTLEMENT_DAYS = 31;
/** 정산 여부를 보여 줄 첫 날 — 2026년 12월 기사님 배송은 시범이라 뺌 (2027-01-01 사용자 요청) */
export const DRIVER_SETTLEMENT_START = "2027-01-01";

/**
 * 오늘 전 최근 DRIVER_SETTLEMENT_DAYS일(DRIVER_SETTLEMENT_START부터)의 이 기사님 배송을 날짜별로 묶어 정산(지급 완료) 여부만.
 * 어떤 배송을 세는지는 관리자 정산 화면과 같은 isCourierRequested (거절 빼고, 취소여도 체크돼 있으면 포함)
 */
export function buildDriverSettlementDays(reservations: StoredReservation[], todayKey: string, driverId: string): DriverSettlementDay[] {
  const recentKey = addDaysToKey(todayKey, -DRIVER_SETTLEMENT_DAYS);
  const fromKey = recentKey > DRIVER_SETTLEMENT_START ? recentKey : DRIVER_SETTLEMENT_START;
  const days = new Map<string, { count: number; paid: number }>();
  for (const reservation of reservations) {
    const { request } = reservation;
    if (!isCourierRequested(request) || request.date >= todayKey || request.date < fromKey) continue;
    // 기사님이 여러 명이면 이 기사님 배송만
    if (courierDriverId(request.courier) !== driverId) continue;
    const day = days.get(request.date) ?? { count: 0, paid: 0 };
    day.count += 1;
    if (request.courier?.paidAt) day.paid += 1;
    days.set(request.date, day);
  }
  return [...days]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dateKey, { count, paid }]) => ({
      dateKey,
      dateLabel: formatAdminDate(dateKey),
      count,
      state: paid === count ? "done" : paid > 0 ? "partial" : "waiting",
    }));
}
