import { bookingSourceOf } from "@/lib/customerStats";
import { addDaysToKey, parseDateKey, toDateKey } from "@/lib/date";
import { deliveryFeeOf } from "@/lib/deliveryQuote";
import type { PosDay, PosSalesData } from "@/lib/posSales";
import type { StoredReservation } from "@/types/reservation";

/**
 * 통합 매출 분석 (2026-12-14 사용자 요청) — 페이히어 포스(키오스크·카운터) + 사이트·매장 예약 + 네이버 예약.
 * 화면은 app/admin/sales. 순수 함수.
 *
 * 두 번 세지 않기:
 * - 사이트·매장 예약 중 **카드 결제(토스 온라인 결제 제외)** 는 매장이 페이히어 단말기로 결제하므로 포스 매출에 이미 들어 있다고 보고 뺌.
 * - 네이버 예약은 네이버에서 결제하므로 포스에 없음 → 더함 (손님이 실제로 낸 금액).
 * 예약 매출의 날짜 = 꽃 받는 날. 취소·입금 전(접수) 예약은 뺌.
 * 카카오퀵 배송비(신청 때 함께 결제, request.deliveryQuote)는 퀵 회사에 그대로 내는 돈이라 **매출에서 빼고 따로** 모음
 * (2026-12-30 사용자 요청 A안 — 세무 처리는 세무사 확인). 네이버 예약에는 퀵 배송비가 없음.
 */

export type SourceId = "kiosk" | "counter" | "site" | "naver";

export const sourceLabels: Record<SourceId, string> = {
  kiosk: "포스 · 키오스크",
  counter: "포스 · 카운터",
  site: "사이트·매장 예약",
  naver: "네이버 예약",
};

export const sourceOrder: SourceId[] = ["kiosk", "counter", "site", "naver"];

export type DaySales = Record<SourceId, number>;

const emptySales = (): DaySales => ({ kiosk: 0, counter: 0, site: 0, naver: 0 });

export const totalOf = (sales: DaySales) => sales.kiosk + sales.counter + sales.site + sales.naver;

/** 포스 하루 → 키오스크 / 카운터(셀러 등 키오스크가 아닌 채널) */
function posSplit(day: PosDay) {
  const kiosk = day.channels["키오스크"] ?? 0;
  return { kiosk, counter: day.sales - kiosk };
}

/** 예약 하나가 통합 매출에 들어가는 방법 — null이면 안 셈 */
export function reservationSale(reservation: StoredReservation): { source: "site" | "naver"; amount: number } | "pos" | null {
  if (reservation.status === "canceled" || reservation.status === "received") return null;
  const request = reservation.request;
  if (bookingSourceOf(reservation) === "naver") {
    return { source: "naver", amount: request.naver?.paidAmount || request.totalPrice };
  }
  if (request.paymentMethod === "card" && !request.tossPayment) return "pos";
  return { source: "site", amount: request.totalPrice - deliveryFeeOf(request) };
}

/** 매출에서 빼고 따로 모은 카카오퀵 배송비 — 취소·입금 전은 뺌. 0이면 null */
export function reservationDeliveryFee(reservation: StoredReservation): number | null {
  if (reservation.status === "canceled" || reservation.status === "received") return null;
  if (bookingSourceOf(reservation) === "naver") return null;
  const fee = deliveryFeeOf(reservation.request);
  return fee > 0 ? fee : null;
}

/** 배송비 모음 — 날짜(받는 날)별 금액 */
export type DeliveryFeeBook = {
  /** 날짜 → 배송비 합계·건수 */
  days: Map<string, { amount: number; count: number }>;
  /** 그중 매장 단말기(포스)로 결제한 카드 예약에 든 배송비 — 포스 매출에는 들어 있음 */
  inPos: { count: number; amount: number };
};

/** from~to(포함) 배송비 합계 */
export function sumDeliveryFees(book: DeliveryFeeBook, from: string, to: string) {
  const out = { amount: 0, count: 0 };
  for (const [date, day] of book.days) {
    if (date < from || date > to) continue;
    out.amount += day.amount;
    out.count += day.count;
  }
  return out;
}

export type SalesBook = {
  /** 날짜 → 경로별 매출 */
  days: Map<string, DaySales>;
  pos: PosSalesData;
  /** 포스 매출이 들어 있는 기간 — 이 밖의 날은 포스 매출을 모름 */
  posFirst: string | null;
  posLast: string | null;
  /** 포스로 결제했다고 보고 뺀 카드 예약 (건수·금액) */
  cardInPos: { count: number; amount: number };
  /** 매출에서 뺀 카카오퀵 배송비 (2026-12-30) */
  deliveryFees: DeliveryFeeBook;
};

export function buildSalesBook(pos: PosSalesData, reservations: StoredReservation[]): SalesBook {
  const days = new Map<string, DaySales>();
  const dayOf = (date: string) => {
    let sales = days.get(date);
    if (!sales) {
      sales = emptySales();
      days.set(date, sales);
    }
    return sales;
  };
  for (const [date, day] of Object.entries(pos.days)) {
    const { kiosk, counter } = posSplit(day);
    const sales = dayOf(date);
    sales.kiosk += kiosk;
    sales.counter += counter;
  }
  const cardInPos = { count: 0, amount: 0 };
  const deliveryFees: DeliveryFeeBook = { days: new Map(), inPos: { count: 0, amount: 0 } };
  for (const reservation of reservations) {
    const sale = reservationSale(reservation);
    if (!sale) continue;
    const fee = reservationDeliveryFee(reservation);
    if (fee) {
      const day = deliveryFees.days.get(reservation.request.date) ?? { amount: 0, count: 0 };
      day.amount += fee;
      day.count += 1;
      deliveryFees.days.set(reservation.request.date, day);
      if (sale === "pos") {
        deliveryFees.inPos.count += 1;
        deliveryFees.inPos.amount += fee;
      }
    }
    if (sale === "pos") {
      cardInPos.count += 1;
      cardInPos.amount += reservation.request.totalPrice;
      continue;
    }
    dayOf(reservation.request.date)[sale.source] += sale.amount;
  }
  const posDates = Object.keys(pos.days).sort();
  return {
    days,
    pos,
    posFirst: posDates[0] ?? null,
    posLast: posDates[posDates.length - 1] ?? null,
    cardInPos,
    deliveryFees,
  };
}

/** from~to(포함) 경로별 합계 */
export function sumRange(book: SalesBook, from: string, to: string): DaySales {
  const out = emptySales();
  if (from > to) return out;
  for (let date = from; date <= to; date = addDaysToKey(date, 1)) {
    const sales = book.days.get(date);
    if (!sales) continue;
    for (const id of sourceOrder) out[id] += sales[id];
  }
  return out;
}

/** 증감률(%) — 비교할 값이 0이면 null */
export function changeRate(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

/** 그 날이 든 주의 월요일 */
export function weekStartOf(date: string) {
  const day = parseDateKey(date).getDay(); // 0 = 일
  return addDaysToKey(date, day === 0 ? -6 : 1 - day);
}

/** 같은 날 1년 전 (2/29 → 2/28) */
export function sameDayLastYear(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(y - 1, m, 0).getDate();
  return `${y - 1}-${String(m).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}

export type Comparison = {
  label: string;
  from: string;
  to: string;
  current: number;
  /** 비교 대상들 */
  versus: { label: string; from: string; to: string; total: number; rate: number | null }[];
};

const compare = (book: SalesBook, label: string, from: string, to: string, versus: { label: string; from: string; to: string }[]): Comparison => {
  const current = totalOf(sumRange(book, from, to));
  return {
    label,
    from,
    to,
    current,
    versus: versus.map((v) => {
      const total = totalOf(sumRange(book, v.from, v.to));
      return { ...v, total, rate: changeRate(current, total) };
    }),
  };
};

/** 주(월~일) — 지난주 / 작년 같은 주(52주 전, 요일 맞춤) 와 비교. 진행 중인 주는 오늘까지만, 비교도 같은 요일까지 */
export function compareWeek(book: SalesBook, weekStart: string, today: string): Comparison {
  const fullEnd = addDaysToKey(weekStart, 6);
  const end = fullEnd < today ? fullEnd : today;
  const length = Math.round((parseDateKey(end).getTime() - parseDateKey(weekStart).getTime()) / 86_400_000);
  const prev = addDaysToKey(weekStart, -7);
  const lastYear = addDaysToKey(weekStart, -364);
  return compare(book, "주", weekStart, end, [
    { label: "지난주", from: prev, to: addDaysToKey(prev, length) },
    { label: "작년 같은 주", from: lastYear, to: addDaysToKey(lastYear, length) },
  ]);
}

/** 달 — 지난달 같은 날짜까지 / 작년 같은 달 같은 날짜까지 */
export function compareMonth(book: SalesBook, monthKey: string, today: string): Comparison {
  const [y, m] = monthKey.split("-").map(Number);
  const from = `${monthKey}-01`;
  const monthEnd = toDateKey(new Date(y, m, 0));
  const to = monthEnd < today ? monthEnd : today;
  const dayCount = Number(to.slice(8));
  const clip = (yy: number, mm: number) => {
    const last = new Date(yy, mm, 0).getDate();
    const key = `${yy}-${String(mm).padStart(2, "0")}`;
    return { from: `${key}-01`, to: `${key}-${String(Math.min(dayCount, last)).padStart(2, "0")}` };
  };
  const prevMonth = m === 1 ? clip(y - 1, 12) : clip(y, m - 1);
  return compare(book, "달", from, to, [
    { label: "지난달", ...prevMonth },
    { label: "작년 같은 달", ...clip(y - 1, m) },
  ]);
}

/** 해 — 작년 같은 기간 (1/1 ~ 같은 날) */
export function compareYear(book: SalesBook, year: number, today: string): Comparison {
  const from = `${year}-01-01`;
  const yearEnd = `${year}-12-31`;
  const to = yearEnd < today ? yearEnd : today;
  return compare(book, "해", from, to, [{ label: "작년 같은 기간", from: `${year - 1}-01-01`, to: sameDayLastYear(to) }]);
}

/** 주 안의 날마다 (이번 주 vs 지난주) — 막대 그래프용 */
export function weekDaily(book: SalesBook, weekStart: string, today: string) {
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDaysToKey(weekStart, i);
    const prevDate = addDaysToKey(date, -7);
    return {
      date,
      current: date <= today ? totalOf(sumRange(book, date, date)) : null,
      previous: totalOf(sumRange(book, prevDate, prevDate)),
    };
  });
}

export type YearSeries = {
  year: number;
  /** 1~12월 합계 — 아직 안 온 달·가게 열기 전 달은 null */
  months: (number | null)[];
  total: number;
  /** 자료가 있는 첫 날·마지막 날 */
  first: string;
  last: string;
};

/** 해마다 달별 매출 (해마다 매출 추이) */
export function yearlyMonthly(book: SalesBook, today: string): YearSeries[] {
  const dates = [...book.days.keys()].filter((d) => d <= today).sort();
  if (dates.length === 0) return [];
  const firstYear = Number(dates[0].slice(0, 4));
  const lastYear = Number(today.slice(0, 4));
  const series: YearSeries[] = [];
  for (let year = firstYear; year <= lastYear; year++) {
    const months: (number | null)[] = Array.from({ length: 12 }, () => null);
    let total = 0;
    let first = "";
    let last = "";
    for (const date of dates) {
      if (!date.startsWith(`${year}-`)) continue;
      const amount = totalOf(book.days.get(date)!);
      const index = Number(date.slice(5, 7)) - 1;
      months[index] = (months[index] ?? 0) + amount;
      total += amount;
      if (!first) first = date;
      last = date;
    }
    // 첫 자료가 있는 달(가게 연 달) 이후, 오늘이 든 달까지는 매출이 없어도 0으로
    for (let i = 0; i < 12; i++) {
      const key = `${year}-${String(i + 1).padStart(2, "0")}`;
      if (months[i] === null && key >= dates[0].slice(0, 7) && key <= today.slice(0, 7)) months[i] = 0;
    }
    if (first) series.push({ year, months, total, first, last });
  }
  return series;
}

export type MonthSources = { month: string; sales: DaySales };

/** 최근 n달 경로별 */
export function recentMonthsBySource(book: SalesBook, today: string, count: number): MonthSources[] {
  const [y, m] = today.split("-").map(Number);
  const out: MonthSources[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const date = new Date(y, m - 1 - i, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const end = toDateKey(new Date(date.getFullYear(), date.getMonth() + 1, 0));
    out.push({ month: key, sales: sumRange(book, `${key}-01`, end < today ? end : today) });
  }
  return out;
}

export type ItemChange = { name: string; current: number; previous: number; diff: number; qty: number };

/** 포스 상품별 이번 기간 vs 비교 기간 매출 (주문 금액 기준) */
export function posItemChanges(pos: PosSalesData, from: string, to: string, prevFrom: string, prevTo: string): ItemChange[] {
  const sum = (a: string, b: string) => {
    const map = new Map<string, [number, number]>();
    for (const [date, day] of Object.entries(pos.days)) {
      if (date < a || date > b) continue;
      for (const [name, [qty, amount]] of Object.entries(day.items)) {
        const prev = map.get(name) ?? [0, 0];
        map.set(name, [prev[0] + qty, prev[1] + amount]);
      }
    }
    return map;
  };
  const now = sum(from, to);
  const before = sum(prevFrom, prevTo);
  const names = new Set([...now.keys(), ...before.keys()]);
  return [...names]
    .map((name) => {
      const current = now.get(name)?.[1] ?? 0;
      const previous = before.get(name)?.[1] ?? 0;
      return { name, current, previous, diff: current - previous, qty: now.get(name)?.[0] ?? 0 };
    })
    .filter((row) => row.current !== 0 || row.previous !== 0);
}

/** 요일별 평균 (최근 n주, 끝난 날만) — 0 = 월 … 6 = 일 */
export function weekdayAverages(book: SalesBook, today: string, weeks: number) {
  const end = addDaysToKey(weekStartOf(today), -1); // 지난주 일요일까지
  const start = addDaysToKey(end, -(weeks * 7) + 1);
  const sums = Array.from({ length: 7 }, () => 0);
  for (let date = start; date <= end; date = addDaysToKey(date, 1)) {
    const index = (parseDateKey(date).getDay() + 6) % 7;
    sums[index] += totalOf(sumRange(book, date, date));
  }
  return { from: start, to: end, averages: sums.map((s) => Math.round(s / weeks)) };
}

/** 시간대별 포스 매출 (기간 합계) */
export function posHours(pos: PosSalesData, from: string, to: string) {
  const hours = Array.from({ length: 24 }, () => 0);
  for (const [date, day] of Object.entries(pos.days)) {
    if (date < from || date > to) continue;
    day.hours.forEach((amount, hour) => (hours[hour] += amount));
  }
  return hours;
}
