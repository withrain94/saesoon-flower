import { getEventOn } from "@/data/events";
import {
  allSlots,
  MAX_DAYS_AHEAD,
  ORDER_CLOSE_HOUR,
  orderCloseHourOverrides,
  ORDER_OPEN_HOUR,
  SAME_DAY_LEAD_HOURS,
  noSameDayDates,
  publicHolidays,
  weekendRuleDates,
  WEEKEND_ORDER_OPEN_HOUR,
  fullCloseDates,
  closedDates,
  closedUntilHours,
} from "@/data/reservationOptions";
import { ko, type Messages } from "@/i18n/ko";
import { addDaysToKey, parseDateKey, toDateKey } from "@/lib/date";

/** 현재 시각 정보 (브라우저 기준) */
export type Now = {
  dateKey: string;
  /** 자정부터 지난 분 */
  minutes: number;
};

export function toNow(date: Date): Now {
  return { dateKey: toDateKey(date), minutes: date.getHours() * 60 + date.getMinutes() };
}

/** 매장 기준 시간대 — 서버(Vercel, UTC)에서 예약 가능 여부를 다시 검사할 때 사용 */
export const SHOP_TIME_ZONE = "Asia/Seoul";

/** 특정 시간대 기준의 현재 날짜·시각 (서버 시계가 UTC여도 한국 시간으로 계산) */
export function toNowInTimeZone(date: Date, timeZone: string = SHOP_TIME_ZONE): Now {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(date)
      .map((part) => [part.type, part.value]),
  );
  return {
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
  };
}

/** "15:00" → 15 */
export function getSlotHour(slot: string) {
  return Number(slot.slice(0, 2));
}

/** "15:00" → "오후 3:00" (언어별) */
export function formatTimeLabel(slot: string, t: Messages = ko) {
  return t.format.time(getSlotHour(slot));
}

/** 날짜 + 자정부터 지난 분 */
type Moment = { dateKey: string; minutes: number };

function isAfter(a: Moment, b: Moment) {
  return a.dateKey > b.dateKey || (a.dateKey === b.dateKey && a.minutes > b.minutes);
}

/** 공휴일(publicHolidays)인지 */
export function isPublicHoliday(dateKey: string) {
  return publicHolidays.includes(dateKey);
}

/** 토·일·공휴일(빨간날)·토·일 규칙 적용 날(weekendRuleDates)인지 — 토·일 마감 규칙을 같이 씀 (2026-12-23 사용자 요청) */
export function isRedDay(dateKey: string) {
  const day = parseDateKey(dateKey).getDay();
  return day === 0 || day === 6 || isPublicHoliday(dateKey) || weekendRuleDates.includes(dateKey);
}

/** 그 날짜의 예약 마감이 풀리는 시각(시) — 평일 ORDER_OPEN_HOUR(9시), 토·일·공휴일 WEEKEND_ORDER_OPEN_HOUR(12시) */
export function getOrderOpenHour(dateKey: string) {
  return isRedDay(dateKey) ? WEEKEND_ORDER_OPEN_HOUR : ORDER_OPEN_HOUR;
}

/**
 * 예약 마감 중(오후 ORDER_CLOSE_HOUR시 ~ 다음날 오전 ORDER_OPEN_HOUR시, 토·일은 낮 12시)이면 막히는 마지막 시각.
 * 이 시각까지(포함)의 시간대는 고를 수 없음. 마감 중이 아니면 null.
 */
/** 그날 다음날 아침 예약을 마감하는 시각(시) — 평소 ORDER_CLOSE_HOUR(오후 5시), 바꾼 날은 orderCloseHourOverrides */
export function getOrderCloseHour(dateKey: string) {
  return orderCloseHourOverrides[dateKey] ?? ORDER_CLOSE_HOUR;
}

export function getBlockedUntil(now: Now): Moment | null {
  if (now.minutes >= getOrderCloseHour(now.dateKey) * 60) {
    const tomorrow = addDaysToKey(now.dateKey, 1);
    return { dateKey: tomorrow, minutes: getOrderOpenHour(tomorrow) * 60 };
  }
  const open = getOrderOpenHour(now.dateKey) * 60;
  if (now.minutes < open) return { dateKey: now.dateKey, minutes: open };
  return null;
}

/** 그 날짜가 당일 예약을 받지 않는 날(noSameDayDates)인지 */
export function isNoSameDayDate(dateKey: string) {
  return noSameDayDates.includes(dateKey);
}

/** 지금 안내할 "당일 예약 불가" 날짜 — 오늘부터 예약 가능한 마지막 날까지, 이어진 날은 한 묶음(12/30~1/7) */
export function getUpcomingNoSameDayRanges(now: Now) {
  const last = getLastBookableDate(now);
  const dates = [...noSameDayDates].filter((dateKey) => now.dateKey <= dateKey && dateKey <= last).sort();
  const ranges: { start: string; end: string }[] = [];
  for (const dateKey of dates) {
    const previous = ranges.at(-1);
    if (previous && addDaysToKey(previous.end, 1) === dateKey) previous.end = dateKey;
    else ranges.push({ start: dateKey, end: dateKey });
  }
  return ranges;
}

/** 예약할 수 있는 마지막 날짜 — 오늘(한국 날짜)부터 MAX_DAYS_AHEAD일 뒤 */
export function getLastBookableDate(now: Now) {
  return addDaysToKey(now.dateKey, MAX_DAYS_AHEAD);
}

/**
 * 누구의 시간대를 볼지 — 인재개발원 행사 날(토퍼 있는 날)은 행사 꽃과 일반 예약의 시간이 다름 (2026-12-15 사용자 요청:
 * 일반 손님도 그날 평소 시간으로 받음. 그전엔 그날 모든 손님이 아침 8시만이라 헤맴)
 * - event: 행사 꽃 → 그날 정해진 시간(event.slots)
 * - regular: 일반 예약 → 평소 시간(allSlots)
 * - any: 둘 중 하나라도 (달력에서 날짜를 고를 수 있는지)
 * 토퍼 없는 특별한 날(빼빼로데이 등)은 셋 다 그날 정해진 시간.
 */
export type SlotAudience = "event" | "regular" | "any";

/** "행사 꽃인가요?" 답 → 시간대 종류 (null = 아직 안 고름 → 행사 시간) */
export function slotAudienceOf(forEvent: boolean | null): SlotAudience {
  return forEvent === false ? "regular" : "event";
}

/** 그날 "행사 꽃인가요?"를 묻는지 — 인재개발원 승진식·수료식처럼 토퍼가 있는 날 */
export function asksForEventOn(dateKey: string | null) {
  return dateKey !== null && (getEventOn(dateKey)?.topperCategories.length ?? 0) > 0;
}

/** 그 날짜에 고를 수 있는 시간대 — 특별한 날(data/events)은 그날 정해진 시간만, 인재개발원 행사 날 일반 예약은 평소 시간 */
export function getSlotsForDate(dateKey: string, audience: SlotAudience = "event") {
  const event = getEventOn(dateKey);
  if (!event) return allSlots;
  if (audience === "event" || event.topperCategories.length === 0) return event.slots;
  if (audience === "regular") return allSlots;
  return [...allSlots, ...event.slots.filter((slot) => !allSlots.includes(slot))];
}

/**
 * 예약 가능한 시간대인지.
 * - 그 날짜의 시간대(getSlotsForDate)가 아니면: 불가
 * - 지난 날짜·MAX_DAYS_AHEAD일(6주)보다 먼 날짜: 불가
 * - 당일: 현재 시각 + SAME_DAY_LEAD_HOURS 이후 시간대만 가능, 당일 예약 불가 날짜(noSameDayDates)면 당일은 전부 불가
 * - 예약 마감 중: 막히는 마지막 시각(getBlockedUntil)까지의 시간대 불가
 */
export function isSlotBookable(slot: string, dateKey: string, now: Now, audience: SlotAudience = "event") {
  if (!getSlotsForDate(dateKey, audience).includes(slot)) return false;
  if (dateKey < now.dateKey || dateKey > getLastBookableDate(now)) return false;

  const slotMoment: Moment = { dateKey, minutes: getSlotHour(slot) * 60 };
  if (dateKey === now.dateKey && isNoSameDayDate(dateKey)) return false;
  if (dateKey === now.dateKey && slotMoment.minutes < now.minutes + SAME_DAY_LEAD_HOURS * 60) {
    return false;
  }

  // 지금 바로 마감한 날(closedDates)은 전부 불가
  if (closedDates.includes(dateKey)) return false;

  // 그날만 정한 시각까지(포함) 바로 마감 (closedUntilHours)
  const closedUntil = closedUntilHours[dateKey];
  if (closedUntil !== undefined && getSlotHour(slot) <= closedUntil) return false;

  // 하루 전체 마감하는 날(fullCloseDates)은 전날 오후 5시부터 전부 불가
  if (fullCloseDates.includes(dateKey)) {
    const closeDay = addDaysToKey(dateKey, -1);
    const closeAt: Moment = { dateKey: closeDay, minutes: getOrderCloseHour(closeDay) * 60 };
    if (!isAfter(closeAt, { dateKey: now.dateKey, minutes: now.minutes })) return false;
  }

  const blockedUntil = getBlockedUntil(now);
  return blockedUntil === null || isAfter(slotMoment, blockedUntil);
}

/** 해당 날짜에 예약 가능한 시간대가 하나라도 있는지 */
export function hasBookableSlot(dateKey: string, now: Now, audience: SlotAudience = "event") {
  return getSlotsForDate(dateKey, audience).some((slot) => isSlotBookable(slot, dateKey, now, audience));
}
