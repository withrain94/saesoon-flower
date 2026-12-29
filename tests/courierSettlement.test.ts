import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildCourierMonth, courierMonths, parseCourierCost, withholding } from "@/lib/courierSettlement";
import type { ReservationRequest, ReservationStatus } from "@/types/reservation";

let seq = 0;
function delivery(date: string, time: string, cost: number | null, opts: { courier?: boolean; pickup?: boolean; status?: ReservationStatus } = {}) {
  seq += 1;
  const request = {
    date,
    time,
    ordererName: `손님${seq}`,
    receiveMethod: opts.pickup ? "pickup" : "delivery",
    deliveries: [],
    courier: opts.courier === false ? undefined : { requestedAt: "2026-12-01T00:00:00.000Z", cost },
  } as unknown as Pick<ReservationRequest, "date" | "time" | "ordererName" | "receiveMethod" | "courier" | "deliveries">;
  return { id: `id-${seq}`, status: opts.status ?? "confirmed", request };
}

describe("기사님 배송 정산 — 3.3% 원천징수", () => {
  it("소득세 3%·지방세 0.3%를 각각 10원 미만 버림", () => {
    assert.deepEqual(withholding(15000), { amount: 15000, incomeTax: 450, localTax: 40, tax: 490, net: 14510 });
    assert.deepEqual(withholding(23400), { amount: 23400, incomeTax: 700, localTax: 70, tax: 770, net: 22630 });
    assert.equal(withholding(0).net, 0);
    // 실지급도 10원 미만 버림: 12,345 − (370 + 30) = 11,945 → 11,940
    assert.equal(withholding(12345).net, 11940);
  });

  it("비용 입력 읽기 — 쉼표·원 허용, 숫자 없으면 null", () => {
    assert.equal(parseCourierCost("15,000원"), 15000);
    assert.equal(parseCourierCost(""), null);
    assert.equal(parseCourierCost("abc"), null);
    assert.equal(parseCourierCost("99999999"), null);
  });

  it("받는 날 기준 일자별 합계에서 원천징수, 달 합계는 일자별을 더함", () => {
    const list = [
      delivery("2026-12-05", "15:00", 15000),
      delivery("2026-12-05", "10:00", 12000),
      delivery("2026-12-07", "11:00", null),
      delivery("2026-12-07", "12:00", 8000, { courier: false }),
      delivery("2026-12-08", "12:00", 9000, { pickup: true }),
      delivery("2026-11-30", "12:00", 20000),
    ];
    const { days, total } = buildCourierMonth(list, "2026-12");
    assert.deepEqual(
      days.map((d) => [d.date, d.reservations.length, d.cost, d.tax, d.net, d.missingCost]),
      [
        ["2026-12-05", 2, 27000, 890, 26110],
        ["2026-12-07", 1, 0, 0, 0],
      ].map((row, i) => [...row, i === 1 ? 1 : 0]),
    );
    assert.equal(days[0].reservations[0].request.time, "10:00");
    assert.deepEqual(total, { count: 3, cost: 27000, incomeTax: 810, localTax: 80, tax: 890, net: 26110, missingCost: 1, paidNet: 0, unpaidNet: 26110, unpaidDays: 2 });
  });

  it("달 목록 — 이번 달 + 기사님 배송이 있는 달, 최근 달이 앞", () => {
    assert.deepEqual(courierMonths([delivery("2026-10-02", "10:00", 1000), delivery("2026-12-02", "10:00", 1000)], "2027-01"), [
      "2027-01",
      "2026-12",
      "2026-10",
    ]);
  });
});

describe("기사님 배송비 지급 완료", () => {
  it("날짜마다 다 드림 / 아직 / 일부(드린 뒤 추가) + 드린 돈·드릴 돈", () => {
    const paid = (d: ReturnType<typeof delivery>) => {
      d.request.courier = { ...d.request.courier!, paidAt: "2026-12-06T01:00:00.000Z" };
      return d;
    };
    const list = [
      paid(delivery("2026-12-05", "10:00", 15000)),
      paid(delivery("2026-12-05", "12:00", 15000)),
      paid(delivery("2026-12-06", "10:00", 15000)),
      delivery("2026-12-06", "12:00", 15000),
      delivery("2026-12-07", "12:00", 15000),
    ];
    const { days, total } = buildCourierMonth(list, "2026-12");
    assert.deepEqual(days.map((d) => d.paid), ["all", "partial", "none"]);
    assert.equal(days[0].paidAt, "2026-12-06T01:00:00.000Z");
    assert.equal(total.paidNet, days[0].net);
    assert.equal(total.unpaidNet, days[1].net + days[2].net);
    assert.equal(total.unpaidDays, 2);
  });
});
