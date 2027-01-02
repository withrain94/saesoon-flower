import { deliveryFreeRules } from "@/data/reservationOptions";
import { addDaysToKey } from "@/lib/date";
import { isInstitutionAddress, isNightDelivery } from "@/lib/deliveryFee";
import { getPaypalAmount } from "@/lib/payment";
import { isRedDay, type Now } from "@/lib/time";
import type { DeliveryQuote, ReservationRequest } from "@/types/reservation";

/**
 * 카카오퀵 배송비 규칙 (2026-12-29 사용자 요청) — 손님이 신청서에서 배송비를 보고 예약할 때 꽃값과 함께 결제.
 * - 소형차(카카오 "승용차") 기준, 금액은 **받는 시간이 아니라 픽업 시간** 기준
 * - 픽업 시간 = 카카오퀵 기사님이 매장에서 꽃을 가져가는 시간 — 받는 시간보다 최소 1시간 전 (손님이 고름)
 * - 무료배송 기준을 넘으면 0원 (주소의 지역으로 자동 판단 — 사용자 선택). 저녁 6시~아침 8시는 기준과 관계없이 카카오퀵 금액
 *   (기관·학교·인재개발원 행사 꽃은 제외 — lib/deliveryFee의 할증 규칙과 같음)
 * - 받는 분 배송지마다 한 번씩 (같은 주소는 한 번). 호접난(식당 배송)·인재개발원 행사 꽃(매장이 직접 전달)은 빼고
 * 카카오 API 호출은 server/kakaoQuick, 화면은 components/reservation/DeliveryQuoteField
 */

/**
 * 새순 배송비 요금표 (2027-01-01 사용자 결정 — 카카오퀵 비즈니스 소형차·오전 10시 예약 금액을 조회해 천 원 단위로 올리고 칸마다 +1,000원).
 * 카카오퀵 운영 연동 승인 전이라 손님 배송비는 이 표로 계산. 기사님 정산은 따로 카카오퀵 금액(관리자 기사님 칸).
 * 거리 = 매장 ↔ 배송지 지도상 직선거리. 토·일·공휴일(isRedDay)은 +4,000원
 */
export const SAESOON_FEE_TABLE = [
  { maxKm: 2, fee: 8000 },
  { maxKm: 5, fee: 11000 },
  { maxKm: 10, fee: 13000 },
  { maxKm: 13, fee: 15000 },
  { maxKm: 17, fee: 18000 },
] as const;
/** 17km 넘으면 1km마다 */
export const FEE_PER_KM_BEYOND = 1100;
/** 토·일·공휴일 더하는 금액 */
export const RED_DAY_EXTRA = 4000;

/**
 * 저녁·아침 할증 (2027-01-01 사용자 요청 "저녁 할증 붙여") — 카카오퀵 소형차 전주역 평일 조회: 10시 픽업 11,900 / 17·18시 13,100(+1,200) / 7시 15,700(+3,800).
 * 받는 시간 18·19시 +2,000원, 아침 8시 이전 +4,000원 (lib/deliveryFee isNightDelivery와 같은 시간대, 기관·학교 배송은 없음)
 */
export const NIGHT_EXTRA_EVENING = 2000;
export const NIGHT_EXTRA_MORNING = 4000;
export function nightExtraOf(receiveTime: string) {
  const hour = Number(receiveTime.split(":")[0]);
  if (!Number.isFinite(hour)) return 0;
  if (hour >= 18) return NIGHT_EXTRA_EVENING;
  if (hour <= 8) return NIGHT_EXTRA_MORNING;
  return 0;
}

/** 두 지점 사이 직선거리(km) */
export function distanceKm(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.latitude - a.latitude) * rad;
  const dLng = (b.longitude - a.longitude) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/**
 * 기사님 경유 요금 (2027-01-02 사용자 요청 "두 군데 주소를 한 기사님이 가는 경우 경유요금으로") — 한 예약 안 배송지 2곳 이상, 기사님 정산에만.
 * 카카오퀵 PC 접수 화면 경유 요금(소형차·일반, 2027-01-02 조회)을 맞춘 식:
 *   마지막 배송지 바로 가는 금액 + (돌아가는 직선거리 km × 700원) + 경유 1곳마다 4,500원
 *   예) 매장→만성중앙로→전주역 20,100 / →도청→전주역 20,900 / →전주역→익산 35,300 (식으로는 20,000·20,980·35,160)
 * 순서는 가장 싼 순서(카카오도 "저렴한 최단 경로" 자동), 따로 부르는 게 더 싸면 따로 부른 합계. 100원 단위 올림
 */
export const STOPOVER_EXTRA = 4500;
export const STOPOVER_PER_KM = 700;
const STOPOVER_MAX_STOPS = 6;

type Point = { latitude: number; longitude: number };

export function stopoverCostOf(shop: Point, stops: { point: Point; price: number }[]): { cost: number; separate: number; order: number[] } {
  const separate = stops.reduce((sum, stop) => sum + stop.price, 0);
  const all = stops.map((_, index) => index);
  if (stops.length < 2 || stops.length > STOPOVER_MAX_STOPS) return { cost: separate, separate, order: all };
  let best = { cost: separate, order: all };
  for (const order of permutations(all)) {
    let km = 0;
    let from = shop;
    for (const index of order) {
      km += distanceKm(from, stops[index].point);
      from = stops[index].point;
    }
    const last = stops[order[order.length - 1]];
    const detour = Math.max(0, km - distanceKm(shop, last.point));
    const raw = last.price + detour * STOPOVER_PER_KM + STOPOVER_EXTRA * (order.length - 1);
    const cost = Math.ceil(Math.round(raw) / 100) * 100;
    if (cost < best.cost) best = { cost, order };
  }
  return { ...best, separate };
}

function permutations(items: number[]): number[][] {
  if (items.length <= 1) return [items];
  return items.flatMap((item, index) => permutations([...items.slice(0, index), ...items.slice(index + 1)]).map((rest) => [item, ...rest]));
}

/** 요금표 금액 — km는 소수 첫째 자리로 반올림해 비교 (화면에 보이는 거리와 같게) */
export function tableFeeOf(km: number, date: string) {
  const rounded = Math.round(km * 10) / 10;
  const last = SAESOON_FEE_TABLE[SAESOON_FEE_TABLE.length - 1];
  const row = SAESOON_FEE_TABLE.find((item) => rounded <= item.maxKm);
  const base = row ? row.fee : last.fee + Math.ceil(rounded - last.maxKm) * FEE_PER_KM_BEYOND;
  return base + (isRedDay(date) ? RED_DAY_EXTRA : 0);
}

export type FreeRuleId = (typeof deliveryFreeRules)[number]["id"];

/** 픽업 시간 고르기 — 받는 시간보다 몇 분 전 (맨 앞이 기본: 1시간 전) */
export const PICKUP_OFFSETS_MINUTES = [60, 90, 120, 180] as const;

/** 카카오퀵 픽업 예약은 지금부터 14일 뒤까지만 — 더 먼 예약은 지금 기준 예상 금액 (카카오 FAQ) */
export const QUICK_MAX_DAYS_AHEAD = 14;
/** 카카오퀵 픽업은 지금부터 20분 뒤부터 (카카오 FAQ) — 여유를 두고 30분 */
export const QUICK_MIN_LEAD_MINUTES = 30;

const toMinutes = (time: string) => {
  const [hour, minute] = time.split(":").map(Number);
  return hour * 60 + minute;
};
const toTime = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;

/** 받는 시간 → 고를 수 있는 픽업 시간들 (자정 전으로 넘어가는 건 뺌) */
export function pickupTimeOptions(receiveTime: string) {
  const receive = toMinutes(receiveTime);
  return PICKUP_OFFSETS_MINUTES.filter((offset) => receive - offset >= 0).map((offset) => ({
    time: toTime(receive - offset),
    minutesBefore: offset,
  }));
}

/** 이 픽업 시간을 고를 수 있는지 — 받는 시간 1~3시간 전 목록 안 + 지금부터 30분 뒤 이후 */
export function isPickupTimeAllowed(date: string, receiveTime: string, pickupTime: string, now: Now) {
  if (!pickupTimeOptions(receiveTime).some((option) => option.time === pickupTime)) return false;
  if (date > now.dateKey) return true;
  if (date < now.dateKey) return false;
  return toMinutes(pickupTime) >= now.minutes + QUICK_MIN_LEAD_MINUTES;
}

/** 카카오퀵에 보낼 픽업 희망 시각 (한국 시각) — 14일보다 멀면 null (지금 기준 예상 금액) */
export function pickupWishTime(date: string, pickupTime: string, now: Now) {
  if (date > addDaysToKey(now.dateKey, QUICK_MAX_DAYS_AHEAD - 1)) return null;
  return `${date}T${pickupTime}:00+09:00`;
}

/** 배송비를 계산할 배송지들 — 꽃다발·꽃바구니 등(호접난 빼고)의 받는 분 주소, 같은 주소는 한 번 */
export function quoteAddresses(deliveries: Pick<ReservationRequest["deliveries"][number], "category" | "recipientAddress">[]) {
  const seen = new Map<string, string>();
  for (const delivery of deliveries) {
    if (delivery.category === "orchid") continue;
    const address = delivery.recipientAddress.trim();
    const key = address.replace(/\s/g, "");
    if (key && !seen.has(key)) seen.set(key, address);
  }
  return [...seen.values()];
}

/** 배송비 계산이 필요한 예약인지 — 배송 + 행사 꽃 아님 + 계산할 주소가 있음 */
export function needsDeliveryQuote(
  request: Pick<ReservationRequest, "receiveMethod" | "forEvent"> & {
    deliveries: Pick<ReservationRequest["deliveries"][number], "category" | "recipientAddress">[];
  },
) {
  return request.receiveMethod === "delivery" && !request.forEvent && quoteAddresses(request.deliveries).length > 0;
}

/** 카카오 주소 검색 결과에서 쓰는 값 */
export type GeocodedPlace = {
  latitude: number;
  longitude: number;
  /** 시·군·구 — "전주시 덕진구", "완주군" */
  region2: string;
  /** 법정동·읍면 — "만성동", "이서면" */
  region3: string;
  /** 행정동 — "혁신동" (없으면 "") */
  region3h: string;
  /** 도로명 주소 (없으면 지번) */
  roadAddress: string;
  /** 건물 이름 (없으면 "") */
  buildingName: string;
};

const NEARBY_AREAS = ["이서면", "만성동", "중동", "혁신동"];

/**
 * 주소의 무료배송 지역 — 기관(인재개발원·농촌진흥청 등)·기지로 77: 5만원 / 이서면·혁신도시·만성동: 7만원 / 전주: 10만원 / 그 밖: 없음.
 * 손님이 적은 주소 글자 + 카카오가 찾은 건물 이름을 같이 봄
 */
export function classifyFreeRule(place: GeocodedPlace, typedAddress: string): FreeRuleId | null {
  const text = `${typedAddress} ${place.roadAddress} ${place.buildingName}`;
  const compact = text.replace(/\s/g, "");
  // 법정동은 "이서면 상개리"처럼 리까지 붙어 옴 → 첫 낱말만
  const nearby = NEARBY_AREAS.includes(place.region3.split(" ")[0]) || NEARBY_AREAS.includes(place.region3h);
  const jeonju = place.region2.startsWith("전주");
  if (compact.includes("기지로77")) return "institute";
  if (/인재개발원|진흥청|농업과학원/.test(compact)) return "institute";
  if (nearby && isInstitutionAddress(text)) return "institute";
  if (nearby) return "nearby";
  if (jeonju) return "jeonju";
  return null;
}

/**
 * 이 배송지는 무료인지 — 지역 기준 금액 이상이고, 저녁·새벽(18~8시) 배송이 아니거나 기관·학교면.
 * 전주 10만원 기준은 배송지 한 곳 기준(그 배송지로 가는 꽃 금액, 2027-01-01 사용자 요청) — addressTotal
 */
export function isFreeLeg(input: {
  rule: FreeRuleId | null;
  orderTotal: number;
  /** 이 배송지로 가는 꽃 금액 (없으면 orderTotal) */
  addressTotal?: number;
  receiveTime: string;
  institution: boolean;
}) {
  if (!input.rule) return false;
  const minPrice = deliveryFreeRules.find((rule) => rule.id === input.rule)?.minPrice ?? Infinity;
  const total = input.rule === "jeonju" ? (input.addressTotal ?? input.orderTotal) : input.orderTotal;
  if (total < minPrice) return false;
  return !isNightDelivery(input.receiveTime) || input.institution;
}

/** 새순이 배송비를 대신 내는 기준 (2027-01-01 사용자 요청) — 배송지 한 곳에 꽃 10만원 이상이면 배송비 1.5만원까지 새순 부담 */
export const STORE_COVER_MIN_TOTAL = 100000;
export const STORE_COVER_MAX = 15000;

/**
 * 배송지 한 곳의 손님 배송비 — 무료 지역이면 0, 아니면 카카오퀵 금액에서 새순 부담(10만원 이상이면 1.5만원까지)을 뺀 값.
 * 거리가 멀거나 저녁 배송이어도 같음 (저녁 배송도 적용 — 사용자 결정)
 */
export function legFeeOf(input: Parameters<typeof isFreeLeg>[0] & { quickPrice: number }): { fee: number; storeCovered: number } {
  if (isFreeLeg(input)) return { fee: 0, storeCovered: 0 };
  const total = input.addressTotal ?? input.orderTotal;
  const storeCovered = total >= STORE_COVER_MIN_TOTAL ? Math.min(input.quickPrice, STORE_COVER_MAX) : 0;
  return { fee: input.quickPrice - storeCovered, storeCovered };
}

/**
 * quoteAddresses와 같은 순서로 배송지마다 꽃 금액 — 배송지가 한 곳이면 예약 전체 금액(초콜릿 등 포함), 여러 곳이면 그 배송지 꽃 금액만
 */
export function quoteAddressTotals(
  deliveries: Pick<ReservationRequest["deliveries"][number], "category" | "recipientAddress" | "price">[],
  orderTotal: number,
) {
  const addresses = quoteAddresses(deliveries);
  if (addresses.length <= 1) return addresses.map(() => orderTotal);
  const key = (address: string) => address.replace(/\s/g, "");
  return addresses.map((address) =>
    deliveries
      .filter((delivery) => delivery.category !== "orchid" && key(delivery.recipientAddress.trim()) === key(address))
      .reduce((sum, delivery) => sum + delivery.price, 0),
  );
}

/** 손님 화면 배송비 결과가 아직 맞는지 비교하는 값 — 주소·날짜·시간·픽업·금액이 바뀌면 다시 계산 */
export function deliveryQuoteKey(input: {
  addresses: string[];
  date: string | null;
  time: string | null;
  pickupTime: string | null;
  orderTotal: number;
}) {
  return JSON.stringify([input.addresses.map((address) => address.replace(/\s/g, "")), input.date, input.time, input.pickupTime, input.orderTotal]);
}

/** 결제 금액에 더할 배송비 (없으면 0) */
export function deliveryFeeOf(request: Pick<ReservationRequest, "deliveryQuote">) {
  return request.deliveryQuote?.fee ?? 0;
}

/** 관리자·알림용 한 줄 — "새순 배송비표 · 배송비 13,000원(결제에 포함) · 카카오 T 픽업 13:00" */
export function describeDeliveryQuote(quote: DeliveryQuote) {
  if (quote.pricing === "table") {
    const fee = quote.fee > 0 ? `배송비 ${quote.fee.toLocaleString("ko-KR")}원(결제에 포함)` : "무료배송";
    const covered = quote.legs.reduce((sum, leg) => sum + (leg.storeCovered ?? 0), 0);
    const coveredText = covered > 0 ? ` · 새순 부담 ${covered.toLocaleString("ko-KR")}원` : "";
    const km = quote.legs.map((leg) => (leg.km === undefined ? "" : `${leg.km}km`)).filter(Boolean).join("·");
    return `새순 배송비표${km ? `(${km})` : ""} · ${fee}${coveredText}`;
  }
  const fee = quote.fee > 0 ? `배송비 ${quote.fee.toLocaleString("ko-KR")}원(결제에 포함)` : "무료배송";
  const covered = quote.legs.reduce((sum, leg) => sum + (leg.storeCovered ?? 0), 0);
  const coveredText = covered > 0 ? ` · 새순 부담 ${covered.toLocaleString("ko-KR")}원` : "";
  return `카카오퀵(소형차) 픽업 ${quote.pickupTime} · ${fee}${coveredText}${quote.estimated ? " · 14일보다 먼 예약이라 예상 금액" : ""}`;
}

/**
 * 기사님 카카오퀵 기준 요금 자동 계산 (관리자, 2027-01-01 사용자 요청) — 픽업 시간 = 받는 시간 1시간 전 (자정 전으로는 안 넘어감)
 */
export function courierPickupTime(receiveTime: string) {
  return toTime(Math.max(0, toMinutes(receiveTime) - PICKUP_OFFSETS_MINUTES[0]));
}

/** 카카오퀵에 보낼 픽업 시각 — 이미 지났거나 30분 안이거나 14일보다 멀면 null (지금 기준 금액) */
export function courierWishTime(date: string, pickupTime: string, now: Now) {
  if (date < now.dateKey) return null;
  if (date === now.dateKey && toMinutes(pickupTime) < now.minutes + QUICK_MIN_LEAD_MINUTES) return null;
  return pickupWishTime(date, pickupTime, now);
}

/** 손님이 신청 때 받은 카카오퀵 금액 합계 (무료배송이어도 카카오퀵 금액) — 없으면 null.
 * 새순 요금표로 계산한 배송비(pricing "table")는 카카오퀵 금액이 아니라 null → 기사님 요금은 카카오퀵으로 따로 조회 (2027-01-01 사용자 결정) */
export function quickCostFromQuote(quote: DeliveryQuote | undefined) {
  if (!quote || quote.legs.length === 0 || quote.pricing === "table") return null;
  return quote.legs.reduce((sum, leg) => sum + leg.quickPrice, 0);
}

/** 서버가 계산한 배송비를 예약에 붙임 — 합계·PayPal 금액에 더함 */
export function withDeliveryQuote(request: ReservationRequest, quote: DeliveryQuote): ReservationRequest {
  const totalPrice = request.totalPrice + quote.fee;
  return {
    ...request,
    deliveryQuote: quote,
    totalPrice,
    paypalAmount: request.paymentMethod === "paypal" ? getPaypalAmount(totalPrice) : request.paypalAmount,
  };
}
