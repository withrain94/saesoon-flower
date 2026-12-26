import { addDaysToKey, parseDateKey } from "@/lib/date";
import type { PosSalesData } from "@/lib/posSales";
import { reservationSale } from "@/lib/salesAnalysis";
import type { StoredReservation } from "@/types/reservation";

/**
 * 시간대 분석 (2026-12-26 사용자 요청) — 요일·시간대별 손님 수·매출, 가장 붐비는 때·한가한 때.
 * 화면은 app/admin/traffic. 순수 함수.
 *
 * 손님 = 아래 셋을 시간대(0~23시)마다 셈
 * - 포스 결제: 페이히어 결제 1건 = 매장 손님 1명 (결제 시각, 환불 제외). 시간대별 건수는 2026-12-26부터 저장 —
 *   그 전에 올린 날은 건수를 몰라(posCountMissingDays) 손님 수에서 빠짐(매출은 있음)
 * - 예약 픽업: 받는 시간에 매장에 찾으러 옴
 * - 예약 배송: 매장 손님은 아니지만 그 시간에 꽃이 나감(따로 보여 줌)
 * 예약은 취소·입금 전(접수) 제외. 예약 매출은 통합 매출과 같은 기준(reservationSale) — 카드(포스 단말기) 결제 예약은
 * 포스 매출에 이미 있어서 예약 매출로 다시 안 셈(손님 수는 셈).
 */

export const HOURS = Array.from({ length: 24 }, (_, h) => h);
/** 월요일부터 */
export const WEEKDAY_LABELS = ["월", "화", "수", "목", "금", "토", "일"];

/** 한가한 때를 찾을 시간 범위 — 24시 무인 매장이라 새벽·이른 아침은 늘 한가하므로 뺌 (9시 ~ 21시대) */
export const QUIET_FROM_HOUR = 9;
export const QUIET_TO_HOUR = 21;

export type TrafficSource = "pos" | "pickup" | "delivery";
export const trafficSourceLabels: Record<TrafficSource, string> = {
  pos: "매장 결제(포스)",
  pickup: "예약 픽업",
  delivery: "예약 배송",
};
export const trafficSources: TrafficSource[] = ["pos", "pickup", "delivery"];

export type Slot = Record<TrafficSource, { customers: number; sales: number }>;

const emptySlot = (): Slot => ({
  pos: { customers: 0, sales: 0 },
  pickup: { customers: 0, sales: 0 },
  delivery: { customers: 0, sales: 0 },
});

export type TrafficDay = { date: string; weekday: number; slot: Slot; posCountKnown: boolean };

export type TrafficBook = {
  from: string;
  to: string;
  days: TrafficDay[];
  /** [요일 0=월][시] 기간 합계 */
  grid: Slot[][];
  /** 요일마다 기간 안 날 수 (평균 낼 때 나눔) */
  weekdayDays: number[];
  /** 포스 매출은 있는데 시간대별 건수가 없는 날 수 (엑셀을 다시 올리면 생김) */
  posCountMissingDays: number;
};

/** 0=월 … 6=일 */
export const weekdayOf = (date: string) => (parseDateKey(date).getDay() + 6) % 7;

function hourOf(time: string) {
  const hour = Number(time.slice(0, 2));
  return Number.isInteger(hour) && hour >= 0 && hour < 24 ? hour : null;
}

export function buildTrafficBook(pos: PosSalesData, reservations: StoredReservation[], from: string, to: string): TrafficBook {
  const grid = Array.from({ length: 7 }, () => HOURS.map(() => emptySlot()));
  const weekdayDays = Array.from({ length: 7 }, () => 0);
  const byDate = new Map<string, TrafficDay>();
  for (let date = from; date <= to; date = addDaysToKey(date, 1)) {
    const weekday = weekdayOf(date);
    weekdayDays[weekday] += 1;
    byDate.set(date, { date, weekday, slot: emptySlot(), posCountKnown: true });
  }

  let posCountMissingDays = 0;
  for (const [date, posDay] of Object.entries(pos.days)) {
    const day = byDate.get(date);
    if (!day) continue;
    const counts = posDay.hourCounts;
    if (!counts && posDay.count > 0) {
      posCountMissingDays += 1;
      day.posCountKnown = false;
    }
    for (const hour of HOURS) {
      const sales = posDay.hours[hour] ?? 0;
      const customers = counts?.[hour] ?? 0;
      grid[day.weekday][hour].pos.sales += sales;
      grid[day.weekday][hour].pos.customers += customers;
    }
    day.slot.pos.sales += posDay.sales;
    day.slot.pos.customers += counts ? counts.reduce((s, n) => s + n, 0) : 0;
  }

  for (const reservation of reservations) {
    const sale = reservationSale(reservation);
    if (!sale) continue;
    const request = reservation.request;
    const day = byDate.get(request.date);
    const hour = hourOf(request.time ?? "");
    if (!day || hour === null) continue;
    const source: TrafficSource = request.receiveMethod === "delivery" ? "delivery" : "pickup";
    const amount = sale === "pos" ? 0 : sale.amount;
    grid[day.weekday][hour][source].customers += 1;
    grid[day.weekday][hour][source].sales += amount;
    day.slot[source].customers += 1;
    day.slot[source].sales += amount;
  }

  return { from, to, days: [...byDate.values()], grid, weekdayDays, posCountMissingDays };
}

export type Metric = "customers" | "sales";

/** 매장에 온 손님 기준(포스 + 픽업), 배송 포함 여부 선택 */
export function slotValue(slot: Slot, metric: Metric, withDelivery = false) {
  const value = slot.pos[metric] + slot.pickup[metric];
  return withDelivery ? value + slot.delivery[metric] : value;
}

/** [요일][시] 하루 평균 */
export function averageGrid(book: TrafficBook, metric: Metric, withDelivery = false): number[][] {
  return book.grid.map((row, weekday) =>
    row.map((slot) => (book.weekdayDays[weekday] ? slotValue(slot, metric, withDelivery) / book.weekdayDays[weekday] : 0)),
  );
}

/** 시간대마다 하루 평균 — 경로별 (쌓은 막대용) */
export function hourlyAverages(book: TrafficBook, metric: Metric): Record<TrafficSource, number[]> {
  const days = book.days.length || 1;
  const out = { pos: HOURS.map(() => 0), pickup: HOURS.map(() => 0), delivery: HOURS.map(() => 0) };
  for (const row of book.grid) {
    row.forEach((slot, hour) => {
      for (const source of trafficSources) out[source][hour] += slot[source][metric] / days;
    });
  }
  return out;
}

/** 요일마다 하루 평균 (매장 손님 기준) */
export function weekdayAveragesOf(book: TrafficBook, metric: Metric, withDelivery = false): number[] {
  return book.grid.map((row, weekday) => {
    const total = row.reduce((sum, slot) => sum + slotValue(slot, metric, withDelivery), 0);
    return book.weekdayDays[weekday] ? total / book.weekdayDays[weekday] : 0;
  });
}

export type RankedSlot = { weekday: number; hour: number; value: number };

/** 가장 붐비는 때 (요일·시간대, 하루 평균 큰 순) */
export function busiestSlots(grid: number[][], count = 5): RankedSlot[] {
  const all = grid.flatMap((row, weekday) => row.map((value, hour) => ({ weekday, hour, value })));
  return all.filter((s) => s.value > 0).sort((a, b) => b.value - a.value || a.weekday - b.weekday || a.hour - b.hour).slice(0, count);
}

/** 가장 한가한 때 — 9시~21시대 안에서 작은 순 */
export function quietestSlots(grid: number[][], count = 5): RankedSlot[] {
  const all = grid.flatMap((row, weekday) =>
    row.map((value, hour) => ({ weekday, hour, value })).filter((s) => s.hour >= QUIET_FROM_HOUR && s.hour <= QUIET_TO_HOUR),
  );
  return all.sort((a, b) => a.value - b.value || a.weekday - b.weekday || a.hour - b.hour).slice(0, count);
}

/** 요일마다 가장 붐비는 시간 */
export function peakHourByWeekday(grid: number[][]): ({ hour: number; value: number } | null)[] {
  return grid.map((row) => {
    let best: { hour: number; value: number } | null = null;
    row.forEach((value, hour) => {
      if (value > 0 && (!best || value > best.value)) best = { hour, value };
    });
    return best;
  });
}

/** "오후 3시" */
export function hourLabel(hour: number) {
  if (hour === 0) return "밤 12시";
  if (hour < 6) return `새벽 ${hour}시`;
  if (hour < 12) return `오전 ${hour}시`;
  if (hour === 12) return "낮 12시";
  if (hour < 18) return `오후 ${hour - 12}시`;
  return `저녁 ${hour - 12}시`;
}
