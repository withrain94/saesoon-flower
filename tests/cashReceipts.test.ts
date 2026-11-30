import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildNtsCashReceiptRows, cashReceiptMonthKey, groupCashReceiptsByMonth } from "@/lib/cashReceipts";
import type { StoredReservation } from "@/types/reservation";

const make = (createdAt: string, totalPrice: number, extra: Partial<StoredReservation> = {}) =>
  ({
    id: createdAt,
    createdAt,
    status: "received",
    cashReceiptIssuedAt: null,
    request: { totalPrice },
    ...extra,
  }) as StoredReservation;

describe("현금영수증 달별 모음 (lib/cashReceipts)", () => {
  it("접수 달은 한국 시각 기준 (UTC 9월 30일 밤 = 한국 10월 1일)", () => {
    assert.equal(cashReceiptMonthKey("2026-09-30T15:30:00.000Z"), "2026-10");
    assert.equal(cashReceiptMonthKey("2026-09-30T14:30:00.000Z"), "2026-09");
  });

  it("최근 달부터, 합계·발급 대기는 취소 제외", () => {
    const months = groupCashReceiptsByMonth([
      make("2026-10-05T01:00:00.000Z", 70000),
      make("2026-10-03T01:00:00.000Z", 50000, { cashReceiptIssuedAt: "2026-10-04T01:00:00.000Z" }),
      make("2026-10-02T01:00:00.000Z", 90000, { status: "canceled" }),
      make("2026-09-20T01:00:00.000Z", 60000),
    ]);
    assert.deepEqual(months.map((month) => month.monthKey), ["2026-10", "2026-09"]);
    assert.equal(months[0].reservations.length, 3);
    assert.equal(months[0].totalPrice, 120000);
    assert.equal(months[0].pendingCount, 1);
    assert.equal(months[1].pendingCount, 1);
  });
});

describe("예약일 기준 · 국세청 일괄발급 줄 (lib/cashReceipts)", () => {
  const reservation = (over: Record<string, unknown> = {}, request: Record<string, unknown> = {}) =>
    ({
      id: "c06760c6-0000-0000-0000-000000000000",
      createdAt: "2026-11-27T08:55:00.000Z",
      status: "confirmed",
      cashReceiptIssuedAt: null,
      ...over,
      request: {
        date: "2026-12-05",
        time: "17:00",
        ordererName: "홍길동",
        totalPrice: 80000,
        items: [{ productId: "bouquet-80000", category: "bouquet", price: 80000, quantity: 1 }],
        chocolates: [],
        cashReceiptType: "income",
        cashReceiptNumber: "010-1234-5678",
        tossPayment: false,
        ...request,
      },
    }) as unknown as StoredReservation;

  it("예약일 기준이면 받는 날의 달로 묶음", () => {
    assert.deepEqual(groupCashReceiptsByMonth([reservation()], "date").map((m) => m.monthKey), ["2026-12"]);
    assert.deepEqual(groupCashReceiptsByMonth([reservation()], "created").map((m) => m.monthKey), ["2026-11"]);
  });

  it("꽃만이면 면세 한 줄(부가세 0), 지출증빙은 용도 1", () => {
    assert.deepEqual(buildNtsCashReceiptRows([reservation()]), [
      { purpose: 0, number: "010-1234-5678", total: 80000, supply: 80000, vat: 0, memo: "새순 C06760C6 12/5 홍길동" },
    ]);
    const expense = buildNtsCashReceiptRows([reservation({}, { cashReceiptType: "expense", cashReceiptNumber: "102-16-53653" })]);
    assert.equal(expense[0].purpose, 1);
  });

  it("초콜릿이 있으면 과세 금액만 따로 한 줄 — 국세청 계산식(부가세 = 내림 총액×10/110)", () => {
    const rows = buildNtsCashReceiptRows([
      reservation({}, { totalPrice: 83000, chocolates: [{ chocolateId: "ferrero1", price: 3000, quantity: 1 }] }),
    ]);
    assert.deepEqual(
      rows.map((row) => [row.total, row.supply, row.vat]),
      [
        [80000, 80000, 0],
        [3000, 2728, 272],
      ],
    );
  });

  it("입금 전·취소·발급 완료·온라인 결제(토스 자동 발급)·신청 안 함은 빼기", () => {
    assert.equal(
      buildNtsCashReceiptRows([
        reservation({ status: "received" }),
        reservation({ status: "canceled" }),
        reservation({ cashReceiptIssuedAt: "2026-11-28T00:00:00.000Z" }),
        reservation({}, { tossPayment: true }),
        reservation({}, { cashReceiptType: "none" }),
      ]).length,
      0,
    );
  });
});
