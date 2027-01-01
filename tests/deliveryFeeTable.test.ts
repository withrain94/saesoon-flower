import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { describeDeliveryQuote, distanceKm, quickCostFromQuote, tableFeeOf } from "@/lib/deliveryQuote";
import type { DeliveryQuote } from "@/types/reservation";

// 새순 배송비표 (2027-01-01 사용자 결정 B안) — 평일 / 토·일·공휴일 +4,000원
describe("새순 배송비표", () => {
  const weekday = "2027-01-04"; // 월
  const saturday = "2027-01-09";
  const holiday = "2027-02-08"; // 설날 연휴(월) — publicHolidays

  it("거리 칸마다 금액", () => {
    assert.equal(tableFeeOf(0.6, weekday), 8000);
    assert.equal(tableFeeOf(2, weekday), 8000);
    assert.equal(tableFeeOf(2.04, weekday), 8000, "소수 첫째 자리로 반올림해 2.0km");
    assert.equal(tableFeeOf(2.1, weekday), 11000);
    assert.equal(tableFeeOf(4.8, weekday), 11000);
    assert.equal(tableFeeOf(9.5, weekday), 13000);
    assert.equal(tableFeeOf(11.8, weekday), 15000);
    assert.equal(tableFeeOf(16.6, weekday), 18000);
  });

  it("17km 넘으면 1km마다 1,100원 (올림)", () => {
    assert.equal(tableFeeOf(17.1, weekday), 19100);
    assert.equal(tableFeeOf(18, weekday), 19100);
    assert.equal(tableFeeOf(32.4, weekday), 18000 + 16 * 1100);
  });

  it("토·일·공휴일은 +4,000원", () => {
    assert.equal(tableFeeOf(1.2, saturday), 12000);
    assert.equal(tableFeeOf(9.5, saturday), 17000);
    assert.equal(tableFeeOf(1.2, holiday), 12000);
  });

  it("직선거리 — 매장 ↔ 전주역 약 9.5km", () => {
    const shop = { latitude: 35.8206, longitude: 127.0717 };
    assert.equal(distanceKm(shop, shop), 0);
    assert.ok(distanceKm(shop, { latitude: 35.8499, longitude: 127.1614 }) > 8);
  });

  it("요금표 배송비는 기사님 카카오퀵 요금으로 쓰지 않음", () => {
    const quote: DeliveryQuote = {
      pickupTime: "13:00",
      fee: 13000,
      legs: [{ address: "전주역", fee: 13000, quickPrice: 13000, km: 9.5, freeRule: "jeonju" }],
      pricing: "table",
      estimated: false,
      sandbox: false,
      quotedAt: "",
    };
    assert.equal(quickCostFromQuote(quote), null);
    assert.equal(quickCostFromQuote({ ...quote, pricing: undefined }), 13000, "예전 카카오퀵 기록은 그대로");
    assert.equal(describeDeliveryQuote(quote), "새순 배송비표(9.5km) · 배송비 13,000원(결제에 포함)");
  });
});

describe("저녁·아침 할증", () => {
  it("18·19시 +2,000, 8시 이전 +4,000, 낮은 0", async () => {
    const { nightExtraOf } = await import("@/lib/deliveryQuote");
    assert.equal(nightExtraOf("18:00"), 2000);
    assert.equal(nightExtraOf("19:00"), 2000);
    assert.equal(nightExtraOf("08:00"), 4000);
    assert.equal(nightExtraOf("09:00"), 0);
    assert.equal(nightExtraOf("17:00"), 0);
  });
});
