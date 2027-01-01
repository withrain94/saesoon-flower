"use server";

import { courierPickupTime } from "@/lib/deliveryQuote";
import { toNowInTimeZone } from "@/lib/time";
import type { DeliveryQuote } from "@/types/reservation";
import { getKakaoQuickEnv } from "../env";
import { computeDeliveryQuote } from "../kakaoQuick";

/**
 * 손님 신청서 [배송비 계산하기] (2026-12-29 사용자 요청) — 누구나 부를 수 있으므로 값 모양·개수를 확인하고, 1분에 너무 많이 부르면 막음.
 * 여기서 보여준 금액은 안내용 — 실제 결제 금액은 신청 저장 때 서버가 다시 계산(server/actions/reservation)
 */

export type DeliveryQuoteResponse =
  | { ok: true; quote: DeliveryQuote }
  | { ok: false; reason: "notConfigured" | "failed" | "invalid" | "pickup" | "busy" }
  | { ok: false; reason: "address"; address: string };

const WINDOW_MS = 60_000;
const MAX_PER_WINDOW = 60;
let windowStart = 0;
let windowCount = 0;

const isTime = (value: unknown): value is string => typeof value === "string" && /^\d{2}:\d{2}$/.test(value);

export async function quoteDeliveryFee(input: unknown): Promise<DeliveryQuoteResponse> {
  const env = getKakaoQuickEnv();
  const raw = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  // 새순 요금표라 카카오퀵 운영 연동 없이도 모든 손님에게 (2027-01-01 사용자 결정) — 주소 찾기 키만 있으면 됨
  if (!env) return { ok: false, reason: "notConfigured" };

  const { date, time, addresses, orderTotal, addressTotals } = raw;
  if (
    typeof date !== "string" ||
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !isTime(time) ||
    !Array.isArray(addresses) ||
    addresses.length === 0 ||
    addresses.length > 10 ||
    !addresses.every((address) => typeof address === "string" && address.trim().length > 0 && address.length <= 200) ||
    typeof orderTotal !== "number" ||
    !Number.isFinite(orderTotal) ||
    orderTotal < 0 ||
    (addressTotals !== undefined &&
      (!Array.isArray(addressTotals) ||
        addressTotals.length !== addresses.length ||
        !addressTotals.every((total) => typeof total === "number" && Number.isFinite(total) && total >= 0 && total <= orderTotal)))
  ) {
    return { ok: false, reason: "invalid" };
  }
  const now = toNowInTimeZone(new Date());

  const at = Date.now();
  if (at - windowStart > WINDOW_MS) {
    windowStart = at;
    windowCount = 0;
  }
  windowCount += 1;
  if (windowCount > MAX_PER_WINDOW) return { ok: false, reason: "busy" };

  return computeDeliveryQuote({
    date,
    receiveTime: time,
    pickupTime: courierPickupTime(time),
    addresses: addresses as string[],
    orderTotal,
    addressTotals: addressTotals as number[] | undefined,
    now,
  });
}
