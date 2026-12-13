import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildForecast, pickReferenceDates, pooledMultiplier, summarizeDay } from "@/lib/reservationForecast";
import type { ReservationRequest, StoredReservation } from "@/types/reservation";

let seq = 0;
/** date 받는 날, daysBefore = 받는 날 0시보다 며칠 앞서 접수, naver면 네이버 예약 */
function reservation(date: string, daysBefore: number, { naver = false, canceled = false, productId = "bouquet-60000" } = {}) {
  seq += 1;
  const submittedAt = new Date(Date.parse(`${date}T00:00:00+09:00`) - daysBefore * 86_400_000).toISOString();
  const [category, price] = productId.split("-");
  const request = {
    items: [{ productId, category, price: Number(price), quantity: 1 }],
    date,
    time: "08:00",
    submittedAt,
    ...(naver ? { naver: { bookingNumber: String(seq) } } : {}),
  } as unknown as ReservationRequest;
  return {
    id: `id-${seq}`,
    createdAt: submittedAt,
    status: canceled ? "canceled" : "confirmed",
    adminMemo: "",
    request,
  } as unknown as StoredReservation;
}

/** 지난 승진식: 5일 전 사이트 2건 + 1일 전 8건 = 사이트 10건 */
function pastEvent(date: string) {
  return [
    ...Array.from({ length: 2 }, () => reservation(date, 5)),
    ...Array.from({ length: 8 }, () => reservation(date, 1, { productId: "basket-80000" })),
  ];
}

describe("예약 예상", () => {
  it("인재개발원 승진식은 지난 승진식과 비교", () => {
    const picked = pickReferenceDates("2026-12-18", "2026-12-14", []);
    assert.equal(picked.kind, "institute");
    assert.deepEqual(picked.dates, ["2026-10-08", "2026-10-23", "2026-12-04"]);
  });

  it("배수 = 최종 ÷ 그 시점 예약, 취소는 뺌", () => {
    const rows = [...pastEvent("2026-10-08"), reservation("2026-10-08", 6, { canceled: true })];
    const day = summarizeDay("2026-10-08", rows);
    assert.equal(day.orders, 10);
    assert.equal(pooledMultiplier([day], 3), 5);
    assert.equal(pooledMultiplier([day], 0), 1);
    assert.equal(pooledMultiplier([day], 10), null);
  });

  it("지금 사이트 예약 × 배수 × 네이버 포함 비율", () => {
    const rows = [
      ...pastEvent("2026-10-08"),
      ...pastEvent("2026-10-23"),
      ...pastEvent("2026-12-04"),
      // 12/4는 네이버 10건 더 (네이버를 넣기 시작한 뒤라 전체 ÷ 사이트 = 2)
      ...Array.from({ length: 10 }, () => reservation("2026-12-04", 0, { naver: true })),
      reservation("2026-12-18", 4),
      reservation("2026-12-18", 4, { naver: true }),
    ];
    const now = new Date("2026-12-14T12:00:00+09:00"); // 12/18 0시까지 3.5일
    const forecast = buildForecast("2026-12-18", now, "2026-12-14", rows);
    assert.equal(forecast.multiplier, 5);
    assert.equal(forecast.allSourcesRatio, 2);
    assert.equal(forecast.orders?.mid, 10);
    assert.equal(forecast.finished, false);
    // 상품 비율: 12/4 기준 꽃다발 6만 12 : 꽃바구니 8만 8
    const basket = forecast.products.find((row) => row.productId === "basket-80000");
    assert.ok(basket && basket.forecast > 0);
  });

  it("지난 날짜는 예상 대신 실제 결과", () => {
    const rows = pastEvent("2026-12-04");
    const forecast = buildForecast("2026-12-04", new Date("2026-12-14T12:00:00+09:00"), "2026-12-14", rows);
    assert.equal(forecast.finished, true);
    assert.equal(forecast.orders, null);
    assert.equal(forecast.current.orders, 10);
  });

  it("평소 날은 특별한 날이 아닌 최근 날과 비교", () => {
    const rows = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-07", "2026-12-08"].map((date) =>
      reservation(date, 2),
    );
    const picked = pickReferenceDates("2026-12-15", "2026-12-14", rows);
    assert.equal(picked.kind, "ordinary");
    assert.ok(!picked.dates.includes("2026-12-04")); // 승진식 날은 뺌
    assert.ok(picked.dates.includes("2026-12-08"));
  });
});
