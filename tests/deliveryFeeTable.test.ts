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

describe("기사님 경유 요금", () => {
  it("카카오퀵 경유 요금 조회 3건과 비슷하게", async () => {
    const { stopoverCostOf } = await import("@/lib/deliveryQuote");
    // 매장에서 동쪽으로 직선 위 점 — 거리(km)만 맞춤 (경도 1도 ≈ 88.3km at 35.8°)
    const shop = { latitude: 35.83, longitude: 127.06 };
    const at = (km: number) => ({ latitude: 35.83, longitude: 127.06 + km / (111.32 * Math.cos((35.83 * Math.PI) / 180)) });
    // 같은 방향 가까운 곳 + 먼 곳 → 먼 곳 금액 + 4,500 (돌아가는 길 없음)
    const sameWay = stopoverCostOf(shop, [{ point: at(1.6), price: 10800 }, { point: at(9.5), price: 15500 }]);
    assert.equal(sameWay.cost, 20000);
    assert.equal(sameWay.separate, 26300);
    assert.deepEqual(sameWay.order, [0, 1]);
    // 반대 방향: 12,700 + 돌아가는 10km×700 + 4,500 = 24,200 (따로 25,400보다 쌈)
    const opposite = stopoverCostOf(shop, [{ point: at(5), price: 12700 }, { point: at(-5), price: 12700 }]);
    assert.equal(opposite.cost, 24200);
    // 경유가 따로보다 비싸면 따로 부른 합계 (카카오: 전주역+익산은 따로가 200원 쌈)
    const pricey = stopoverCostOf(shop, [{ point: at(1), price: 3000 }, { point: at(-1), price: 3000 }]);
    assert.equal(pricey.cost, 6000);
    // 한 곳이면 그대로
    assert.equal(stopoverCostOf(shop, [{ point: at(3), price: 11000 }]).cost, 11000);
  });
});
