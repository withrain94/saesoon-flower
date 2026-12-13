import { getEventOn, specialEvents, type SpecialEvent } from "@/data/events";
import { storeOnlyProducts } from "@/data/products";
import { ko } from "@/i18n/ko";
import { formatAdminItemName } from "@/lib/adminFormat";
import { bookingSourceOf } from "@/lib/customerStats";
import { addDaysToKey, parseDateKey } from "@/lib/date";
import type { ProductCategoryId, StoredReservation } from "@/types/reservation";

/**
 * 관리자 "예약 예상" (2026-12-14 사용자 요청) — 고른 날짜에 예약이 최종 몇 건·꽃 몇 개 들어올지.
 * 화면은 app/admin/forecast. 취소 예약은 뺌.
 *
 * 방법: 비슷한 지난 날(기준 날)에 "받는 날 며칠 전까지 사이트 예약이 몇 건 있었고 최종 몇 건이 됐나"를 보고
 *   지금 사이트 예약 수 × (기준 날 최종 ÷ 같은 시점 예약) 으로 사이트 최종을 셈.
 *   네이버·매장 예약은 매장이 나중에 한꺼번에 넣어 손님이 언제 예약했는지 몰라 → 기준 날의 "전체 ÷ 사이트" 비율을 곱함.
 * 기준 날: 인재개발원 행사 날 → 지난 인재개발원 행사(같은 종류가 2번 이상이면 같은 종류만) /
 *   다른 특별한 날(빼빼로데이 등) → 지난 같은 종류 날 (없으면 평소 날) /
 *   평소 날 → 최근 60일 안 특별한 날이 아닌 같은 요일 종류(평일·주말) 날 중 예약이 있던 날.
 */

const DAY_MS = 86_400_000;
/** 네이버 예약을 사이트에 넣기 시작한 날 — 이 전 날짜는 네이버 예약이 빠져 있어 "전체 ÷ 사이트" 비율에서 뺌 */
export const NAVER_IMPORT_START = "2026-11-26";
/** 평소 날 기준으로 볼 최근 기간 */
const ORDINARY_LOOKBACK_DAYS = 60;
/** 예약 시점 표 — 받는 날 며칠 전 */
export const LEAD_DAYS = [14, 7, 5, 4, 3, 2, 1, 0] as const;

const storeOnlyIds = new Set(storeOnlyProducts.map((product) => product.id));

export const isInstituteEvent = (event: SpecialEvent | undefined) =>
  event?.kind === "institutePromotion" || event?.kind === "instituteLongCourse";

export function eventName(event: SpecialEvent) {
  return ko.events[event.kind].shortTitle(event.term);
}

/** 받는 날 0시(한국 시각) */
const dayStartMs = (dateKey: string) => Date.parse(`${dateKey}T00:00:00+09:00`);

/** 손님이 예약한 시각 — 신청서 제출 시각, 없으면 저장 시각 */
function submittedMs(reservation: StoredReservation) {
  const submitted = Date.parse(reservation.request.submittedAt ?? "");
  return Number.isNaN(submitted) ? Date.parse(reservation.createdAt) : submitted;
}

const isWeekend = (dateKey: string) => [0, 6].includes(parseDateKey(dateKey).getDay());

export type ProductCount = { productId: string; label: string; category: ProductCategoryId; count: number };

/** 하루치 예약 요약 */
export type DaySummary = {
  date: string;
  /** 취소 제외 예약 수 */
  orders: number;
  siteOrders: number;
  flowers: number;
  /** 사이트 예약마다 받는 날 0시보다 몇 일 앞서 예약했나 (당일 예약은 0 이하) */
  siteLeadDays: number[];
  products: ProductCount[];
};

export function summarizeDay(date: string, reservations: StoredReservation[]): DaySummary {
  const day = reservations.filter((r) => r.request.date === date && r.status !== "canceled");
  const start = dayStartMs(date);
  const site = day.filter((r) => bookingSourceOf(r) === "site");
  const products = new Map<string, ProductCount>();
  let flowers = 0;
  for (const reservation of day) {
    for (const item of reservation.request.items) {
      flowers += item.quantity;
      const row = products.get(item.productId) ?? {
        productId: item.productId,
        label: formatAdminItemName(item),
        category: item.category,
        count: 0,
      };
      row.count += item.quantity;
      products.set(item.productId, row);
    }
  }
  return {
    date,
    orders: day.length,
    siteOrders: site.length,
    flowers,
    siteLeadDays: site.map((r) => (start - submittedMs(r)) / DAY_MS),
    products: [...products.values()].sort((a, b) => b.count - a.count),
  };
}

/** 그 시점(받는 날 leadDays일 전)까지 들어와 있던 사이트 예약 수 */
export const siteCountAt = (day: DaySummary, leadDays: number) => day.siteLeadDays.filter((lead) => lead >= leadDays).length;

export type ReferenceKind = "institute" | "sameEvent" | "ordinary";

/** 기준 날 고르기 */
export function pickReferenceDates(
  target: string,
  today: string,
  reservations: StoredReservation[],
): { kind: ReferenceKind; label: string; dates: string[] } {
  const event = getEventOn(target);
  const past = (e: SpecialEvent) => e.date < today && e.date !== target;

  if (event && isInstituteEvent(event)) {
    const sameKind = specialEvents.filter((e) => e.kind === event.kind && past(e));
    const all = specialEvents.filter((e) => isInstituteEvent(e) && past(e));
    const chosen = sameKind.length >= 2 ? sameKind : all;
    return {
      kind: "institute",
      label: sameKind.length >= 2 ? `지난 ${ko.events[event.kind].calendarLabel}` : "지난 인재개발원 행사",
      dates: chosen.map((e) => e.date),
    };
  }
  if (event) {
    const same = specialEvents.filter((e) => e.kind === event.kind && past(e));
    if (same.length > 0) return { kind: "sameEvent", label: `지난 ${eventName(event)}`, dates: same.map((e) => e.date) };
  }

  const from = addDaysToKey(today, -ORDINARY_LOOKBACK_DAYS);
  const withOrders = new Set(
    reservations.filter((r) => r.status !== "canceled").map((r) => r.request.date),
  );
  const ordinary = [...withOrders]
    .filter((date) => date >= from && date < today && date !== target && !getEventOn(date))
    .sort();
  const sameWeekType = ordinary.filter((date) => isWeekend(date) === isWeekend(target));
  const useSame = sameWeekType.length >= 5;
  return {
    kind: "ordinary",
    label: `최근 ${ORDINARY_LOOKBACK_DAYS}일 평소 ${useSame ? (isWeekend(target) ? "주말" : "평일") : "날"}`,
    dates: useSame ? sameWeekType : ordinary,
  };
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** 기준 날들로 본 "그 시점 사이트 예약 → 최종 사이트 예약" 배수 (모두 합쳐서). 그 시점 예약이 하나도 없으면 null */
export function pooledMultiplier(days: DaySummary[], leadDays: number): number | null {
  const at = sum(days.map((day) => siteCountAt(day, leadDays)));
  return at > 0 ? sum(days.map((day) => day.siteOrders)) / at : null;
}

/** 날마다 배수 (그 시점 예약이 있던 날만) */
export function perDayMultipliers(days: DaySummary[], leadDays: number): number[] {
  return days.flatMap((day) => {
    const at = siteCountAt(day, leadDays);
    return at > 0 ? [day.siteOrders / at] : [];
  });
}

function quantile(sorted: number[], q: number) {
  const pos = (sorted.length - 1) * q;
  const low = Math.floor(pos);
  const high = Math.ceil(pos);
  return sorted[low] + (sorted[high] - sorted[low]) * (pos - low);
}

export type Forecast = {
  target: string;
  event: SpecialEvent | undefined;
  referenceLabel: string;
  references: DaySummary[];
  current: DaySummary;
  /** 지금이 받는 날 0시보다 며칠 앞인지 (지났으면 0 이하) */
  leadNow: number;
  /** 받는 날이 끝났으면 true — 예상 대신 실제 결과 */
  finished: boolean;
  multiplier: number | null;
  /** 배수가 날마다 얼마나 달랐나 (기준 날 5개 이상이면 가운데 절반, 아니면 가장 낮은~높은) */
  multiplierRange: [number, number] | null;
  /** 기준 날의 전체 예약 ÷ 사이트 예약 (네이버·매장 포함 비율) */
  allSourcesRatio: number;
  flowersPerOrder: number;
  /** 사이트 예약이 없거나 기준 날이 모자라면 null */
  orders: { mid: number; low: number; high: number } | null;
  flowers: { mid: number; low: number; high: number } | null;
  /** 기준 날 평균 예약 수 (사이트 예약이 아직 없을 때 참고) */
  referenceAverageOrders: number;
  products: (ProductCount & { forecast: number })[];
};

export function buildForecast(target: string, now: Date, today: string, reservations: StoredReservation[]): Forecast {
  const event = getEventOn(target);
  const picked = pickReferenceDates(target, today, reservations);
  const references = picked.dates.map((date) => summarizeDay(date, reservations)).filter((day) => day.orders > 0);
  const current = summarizeDay(target, reservations);
  const leadNow = (dayStartMs(target) - now.getTime()) / DAY_MS;
  const finished = leadNow <= -1;

  const multiplier = pooledMultiplier(references, leadNow);
  const perDay = perDayMultipliers(references, leadNow).sort((a, b) => a - b);
  const multiplierRange: [number, number] | null =
    perDay.length === 0
      ? null
      : perDay.length >= 5
        ? [quantile(perDay, 0.25), quantile(perDay, 0.75)]
        : [perDay[0], perDay[perDay.length - 1]];

  // 네이버를 넣기 시작한 뒤의 기준 날로만 전체 ÷ 사이트 (그 전 날은 네이버가 빠져 있음)
  const withNaver = references.filter((day) => day.date >= NAVER_IMPORT_START);
  const siteSum = sum(withNaver.map((day) => day.siteOrders));
  const allSourcesRatio = siteSum > 0 ? sum(withNaver.map((day) => day.orders)) / siteSum : 1;
  const recent = withNaver.length > 0 ? withNaver : references;
  const orderSum = sum(recent.map((day) => day.orders));
  const flowersPerOrder = orderSum > 0 ? sum(recent.map((day) => day.flowers)) / orderSum : 1;
  const referenceAverageOrders = references.length > 0 ? sum(references.map((day) => day.orders)) / references.length : 0;

  const project = (ratio: number) => Math.max(current.orders, Math.round(current.siteOrders * ratio * allSourcesRatio));
  const orders =
    finished || multiplier === null || current.siteOrders === 0 || !multiplierRange
      ? null
      : { mid: project(multiplier), low: project(multiplierRange[0]), high: project(multiplierRange[1]) };
  const toFlowers = (count: number) => Math.max(current.flowers, Math.round(count * flowersPerOrder));
  const flowers = orders ? { mid: toFlowers(orders.mid), low: toFlowers(orders.low), high: toFlowers(orders.high) } : null;

  // 상품별: 최근 기준 날의 상품 비율로 나눔 (매장 전용 상품은 단체 주문이라 뺌), 지금 들어온 개수보다 적게 잡지 않음
  const mix = new Map<string, ProductCount>();
  for (const day of recent) {
    for (const row of day.products) {
      if (storeOnlyIds.has(row.productId)) continue;
      const entry = mix.get(row.productId) ?? { ...row, count: 0 };
      entry.count += row.count;
      mix.set(row.productId, entry);
    }
  }
  const mixTotal = sum([...mix.values()].map((row) => row.count));
  const flowerTarget = flowers?.mid ?? current.flowers;
  const productIds = new Set([...mix.keys(), ...current.products.map((row) => row.productId)]);
  const products = [...productIds]
    .map((productId) => {
      const got = current.products.find((row) => row.productId === productId);
      const share = mix.get(productId);
      const base = got ?? { ...share!, count: 0 };
      const expected = share && mixTotal > 0 && flowers ? Math.round((share.count / mixTotal) * flowerTarget) : 0;
      return { ...base, count: got?.count ?? 0, forecast: Math.max(got?.count ?? 0, expected) };
    })
    .filter((row) => row.forecast > 0)
    .sort((a, b) => b.forecast - a.forecast || b.count - a.count);

  return {
    target,
    event,
    referenceLabel: picked.label,
    references,
    current,
    leadNow,
    finished,
    multiplier,
    multiplierRange,
    allSourcesRatio,
    flowersPerOrder,
    orders,
    flowers,
    referenceAverageOrders,
    products,
  };
}

/** 예상 화면의 빠른 날짜 버튼 — 다가오는 특별한 날 (30일 안) */
export function upcomingEventDates(today: string): SpecialEvent[] {
  const until = addDaysToKey(today, 30);
  return specialEvents.filter((event) => event.date >= today && event.date <= until);
}

/** 처음 열 때 고를 날짜 — 30일 안 다가오는 인재개발원 행사, 없으면 내일 */
export function defaultForecastDate(today: string): string {
  return upcomingEventDates(today).find((event) => isInstituteEvent(event))?.date ?? addDaysToKey(today, 1);
}
