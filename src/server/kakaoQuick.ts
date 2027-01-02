import "server-only";

import crypto from "node:crypto";
import { businessInfo } from "@/data/shop";
import { isInstitutionAddress } from "@/lib/deliveryFee";
import {
  classifyFreeRule,
  courierPickupTime,
  courierWishTime,
  distanceKm,
  legFeeOf,
  nightExtraOf,
  tableFeeOf,
  quickCostFromQuote,
  stopoverCostOf,
  quoteAddresses,
  type GeocodedPlace,
} from "@/lib/deliveryQuote";
import type { Now } from "@/lib/time";
import type { CourierCostQuote, DeliveryQuote, ReservationRequest } from "@/types/reservation";
import { getKakaoQuickEnv } from "./env";

/**
 * 카카오퀵 배송비 조회 (2026-12-29 사용자 요청).
 * 1) 카카오 로컬 API(KAKAO_REST_API_KEY)로 주소 → 좌표·지역  2) 카카오 T 퀵 API 가격 조회(소형차 = 승용차, 픽업 희망 시각 기준).
 * 규칙(무료 지역·저녁 할증·픽업 시간)은 lib/deliveryQuote. 값은 로그에 남기지 않음(주소는 개인정보)
 */

const TIMEOUT_MS = 6000;
const GEOCODE_TTL_MS = 24 * 60 * 60 * 1000;
const PRICE_TTL_MS = 10 * 60 * 1000;

const geocodeCache = new Map<string, { at: number; place: GeocodedPlace | null }>();
const priceCache = new Map<string, { at: number; price: number }>();

type LocalAddressDoc = {
  x: string;
  y: string;
  address_name: string;
  address?: { region_2depth_name: string; region_3depth_name: string; region_3depth_h_name?: string } | null;
  road_address?: { address_name: string; building_name?: string; region_2depth_name: string; region_3depth_name: string } | null;
};

async function kakaoLocal<T>(path: string, query: string, restKey: string): Promise<T[]> {
  const url = `https://dapi.kakao.com${path}?query=${encodeURIComponent(query)}&size=1`;
  const response = await fetch(url, {
    headers: { Authorization: `KakaoAK ${restKey}` },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`kakao local ${response.status}`);
  const body = (await response.json()) as { documents?: T[] };
  return body.documents ?? [];
}

/** 손님이 적은 주소에서 찾을 만한 앞부분들 — "도로명 12 (동, 건물) 101동 202호" → ["도로명 12", …] */
export function addressCandidates(typed: string) {
  const text = typed.replace(/\s+/g, " ").trim();
  const beforeParen = text.split("(")[0].replace(/,\s*$/, "").trim();
  const road = beforeParen.match(/^(.*?(?:로|길)\s*\d+(?:-\d+)?)(?:\s|,|$)/)?.[1]?.trim();
  const jibun = beforeParen.match(/^(.*?(?:동|리|가)\s*\d+(?:-\d+)?)(?:\s|,|$)/)?.[1]?.trim();
  return [...new Set([road, jibun, beforeParen, text].filter((value): value is string => Boolean(value)))];
}

function toPlace(doc: LocalAddressDoc): GeocodedPlace {
  return {
    latitude: Number(doc.y),
    longitude: Number(doc.x),
    region2: doc.road_address?.region_2depth_name || doc.address?.region_2depth_name || "",
    region3: doc.address?.region_3depth_name || doc.road_address?.region_3depth_name || "",
    region3h: doc.address?.region_3depth_h_name || "",
    roadAddress: doc.road_address?.address_name || doc.address_name,
    buildingName: doc.road_address?.building_name || "",
  };
}

/** 주소 → 좌표·지역 (못 찾으면 null) */
export async function geocodeAddress(typed: string, restKey: string): Promise<GeocodedPlace | null> {
  const cacheKey = typed.replace(/\s/g, "");
  const cached = geocodeCache.get(cacheKey);
  if (cached && Date.now() - cached.at < GEOCODE_TTL_MS) return cached.place;

  let place: GeocodedPlace | null = null;
  for (const candidate of addressCandidates(typed)) {
    const [doc] = await kakaoLocal<LocalAddressDoc>("/v2/local/search/address.json", candidate, restKey);
    if (doc) {
      place = toPlace(doc);
      break;
    }
  }
  if (!place) {
    // 건물·기관 이름만 적은 경우 (예: "농촌진흥청") — 장소 검색으로 주소를 찾고 다시 주소 검색
    const [spot] = await kakaoLocal<{ address_name: string; road_address_name?: string }>(
      "/v2/local/search/keyword.json",
      typed,
      restKey,
    );
    const found = spot?.road_address_name || spot?.address_name;
    if (found) {
      const [doc] = await kakaoLocal<LocalAddressDoc>("/v2/local/search/address.json", found, restKey);
      if (doc) place = toPlace(doc);
    }
  }
  geocodeCache.set(cacheKey, { at: Date.now(), place });
  return place;
}

/** 카카오 T 퀵 API 인증 머리글 — base64(timestamp $$ nonce $$ sha512(timestamp+nonce+apiKey)) (카카오 시작하기 문서) */
function quickAuthorization(apiKey: string) {
  const timestamp = Date.now().toString();
  const nonce = String(crypto.randomInt(100000, 999999));
  const sign = crypto.createHash("sha512").update(timestamp + nonce + apiKey).digest("hex");
  return Buffer.from(`${timestamp}$$${nonce}$$${sign}`).toString("base64");
}

/** 카카오퀵 소형차(승용차) 가격 — wishTime이 null이면 지금 기준 */
async function quickPrice(
  env: NonNullable<ReturnType<typeof getKakaoQuickEnv>>,
  from: GeocodedPlace,
  to: GeocodedPlace,
  wishTime: string | null,
): Promise<number> {
  const cacheKey = [from.latitude, from.longitude, to.latitude, to.longitude, wishTime ?? "now", env.live].join("|");
  const cached = priceCache.get(cacheKey);
  if (cached && Date.now() - cached.at < PRICE_TTL_MS) return cached.price;

  const body = {
    orderType: "QUICK",
    productSize: "M",
    pickup: {
      location: { basicAddress: from.roadAddress, latitude: from.latitude, longitude: from.longitude },
      ...(wishTime ? { wishTime } : {}),
    },
    dropoff: { location: { basicAddress: to.roadAddress, latitude: to.latitude, longitude: to.longitude } },
    fleetOption: { fleet: "PASSENGER_CAR", type: "REQUIRED" },
  };
  const response = await fetch(`${env.baseUrl}/api/v2/orders/price`, {
    method: "POST",
    headers: {
      Authorization: quickAuthorization(env.apiKey),
      vendor: env.vendorId,
      "Content-Type": "application/json",
      accept: "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`kakao quick ${response.status}`);
  const result = (await response.json()) as { totalPrice?: unknown };
  const price = Number(result.totalPrice);
  if (!Number.isInteger(price) || price <= 0 || price > 1_000_000) throw new Error("kakao quick price");
  priceCache.set(cacheKey, { at: Date.now(), price });
  return price;
}

export type DeliveryQuoteResult =
  | { ok: true; quote: DeliveryQuote }
  /** notConfigured: 키 없음 / address: 주소를 못 찾음(어느 주소인지) / failed: 카카오 오류 */
  | { ok: false; reason: "notConfigured" | "failed" }
  | { ok: false; reason: "address"; address: string };

/**
 * 배송지들의 배송비 계산 (무료 지역 판단 포함) — 서버 신청 검사·손님 화면 계산이 같은 함수.
 * 2027-01-01 사용자 결정: 손님 배송비는 새순 요금표(매장 ↔ 배송지 직선거리 + 평일/토·일·공휴일, lib/deliveryQuote tableFeeOf).
 * 카카오 API는 주소 → 좌표만 씀(KAKAO_REST_API_KEY). pickupTime은 관리자 안내용(받는 시간 1시간 전)
 */
export async function computeDeliveryQuote(input: {
  date: string;
  receiveTime: string;
  pickupTime: string;
  addresses: string[];
  /** 꽃·초콜릿 합계 (배송비 빼고) — 무료배송 기준 비교 */
  orderTotal: number;
  /** addresses와 같은 순서로 배송지마다 꽃 금액 (lib/deliveryQuote quoteAddressTotals) — 없으면 orderTotal */
  addressTotals?: number[];
  now: Now;
}): Promise<DeliveryQuoteResult> {
  const env = getKakaoQuickEnv();
  if (!env) return { ok: false, reason: "notConfigured" };
  try {
    const shop = await geocodeAddress(businessInfo.address, env.restKey);
    if (!shop) return { ok: false, reason: "failed" };
    const legs: DeliveryQuote["legs"] = [];
    for (const [index, address] of input.addresses.entries()) {
      const place = await geocodeAddress(address, env.restKey);
      if (!place) return { ok: false, reason: "address", address };
      const freeRule = classifyFreeRule(place, address);
      const km = Math.round(distanceKm(shop, place) * 10) / 10;
      const institution = isInstitutionAddress(`${address} ${place.buildingName}`);
      const baseFee = tableFeeOf(km, input.date) + (institution ? 0 : nightExtraOf(input.receiveTime));
      const { fee, storeCovered } = legFeeOf({
        rule: freeRule,
        orderTotal: input.orderTotal,
        addressTotal: input.addressTotals?.[index],
        receiveTime: input.receiveTime,
        institution,
        quickPrice: baseFee,
      });
      legs.push({ address, fee, quickPrice: baseFee, km, freeRule, storeCovered });
    }
    return {
      ok: true,
      quote: {
        pickupTime: input.pickupTime,
        fee: legs.reduce((sum, leg) => sum + leg.fee, 0),
        legs,
        pricing: "table",
        estimated: false,
        sandbox: false,
        quotedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    console.error("[kakaoQuick] 배송비 조회 실패", error instanceof Error ? error.message : "unknown");
    return { ok: false, reason: "failed" };
  }
}

export type CourierCostResult =
  | { ok: true; quote: CourierCostQuote }
  | { ok: false; reason: "notConfigured" | "failed" | "noAddress" }
  | { ok: false; reason: "address"; address: string };

/**
 * 기사님 카카오퀵 기준 요금 (관리자, 2027-01-01 사용자 요청) — 배송지마다 매장 → 배송지 소형차 카카오퀵 금액의 합.
 * 손님이 신청 때 카카오퀵 금액을 받았으면 그 값(같은 픽업 시간), 아니면 받는 시간 1시간 전 픽업으로 새로 조회.
 * 지난 예약·30분 안·14일보다 먼 예약은 지금 기준 금액. 무료배송과 상관없이 카카오퀵 금액 그대로 (기사님께 드릴 기준)
 */
export async function computeCourierCost(request: ReservationRequest, now: Now): Promise<CourierCostResult> {
  const fromCustomer = quickCostFromQuote(request.deliveryQuote);
  if (fromCustomer !== null && request.deliveryQuote) {
    const quote = request.deliveryQuote;
    return {
      ok: true,
      quote: {
        cost: fromCustomer,
        pickupTime: quote.pickupTime,
        source: "customer",
        estimated: quote.estimated,
        sandbox: quote.sandbox,
        legs: quote.legs.length,
        quotedAt: quote.quotedAt,
      },
    };
  }
  const addresses = quoteAddresses(request.deliveries);
  if (addresses.length === 0) return { ok: false, reason: "noAddress" };
  const env = getKakaoQuickEnv();
  if (!env) return { ok: false, reason: "notConfigured" };
  try {
    // 주소 찾기·요금 조회를 배송지마다 동시에 (빠르게)
    const [shop, ...places] = await Promise.all(
      [businessInfo.address, ...addresses].map((address) => geocodeAddress(address, env.restKey)),
    );
    if (!shop) return { ok: false, reason: "failed" };
    const missing = places.indexOf(null);
    if (missing >= 0) return { ok: false, reason: "address", address: addresses[missing] };
    const pickupTime = courierPickupTime(request.time);
    const wishTime = courierWishTime(request.date, pickupTime, now);
    const stops = await Promise.all(
      places
        .filter((place): place is GeocodedPlace => place !== null)
        .map(async (place) => ({ point: place, price: await quickPrice(env, shop, place, wishTime) })),
    );
    // 한 기사님이 여러 곳을 돌면 경유 요금 (2027-01-02 사용자 요청)
    const { cost, separate } = stopoverCostOf(shop, stops);
    return {
      ok: true,
      quote: {
        cost,
        pickupTime,
        source: "kakao",
        estimated: wishTime === null,
        sandbox: !env.live,
        legs: addresses.length,
        ...(stops.length > 1 ? { separateCost: separate } : {}),
        quotedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    console.error("[kakaoQuick] 기사님 요금 조회 실패", error instanceof Error ? error.message : "unknown");
    return { ok: false, reason: "failed" };
  }
}

/** 관리자 화면 안내 문구 */
export function courierCostErrorText(result: Exclude<CourierCostResult, { ok: true }>) {
  switch (result.reason) {
    case "notConfigured":
      return "카카오퀵 연결 키가 없어 자동 계산을 못 했어요. 요금을 직접 적어 주세요.";
    case "noAddress":
      return "배송지 주소가 없어 자동 계산을 못 했어요. (호접난 식당 배송은 직접 적어 주세요)";
    case "address":
      return `카카오에서 주소를 못 찾았어요: ${result.address} — 주소를 고치거나 요금을 직접 적어 주세요.`;
    default:
      return "카카오퀵 요금을 불러오지 못했어요. 잠시 후 다시 계산하거나 직접 적어 주세요.";
  }
}
