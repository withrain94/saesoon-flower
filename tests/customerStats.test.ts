import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allProducts } from "@/data/products";
import { buildCustomerStats } from "@/lib/customerStats";
import type { ReservationRequest, ReservationStatus, StoredReservation } from "@/types/reservation";

const bouquet = allProducts.find((product) => product.id === "bouquet-60000")!;

let seq = 0;
function reservation({
  phone,
  createdAt,
  date,
  recipientPhone = "",
  status = "confirmed",
  marketingAgreed,
  adminMemo = "",
  naver = false,
}: {
  phone: string;
  createdAt: string;
  date: string;
  recipientPhone?: string;
  status?: ReservationStatus;
  marketingAgreed?: boolean;
  adminMemo?: string;
  naver?: boolean;
}): StoredReservation {
  seq += 1;
  const request = {
    items: [{ productId: bouquet.id, category: bouquet.category, price: bouquet.price, quantity: 1 }],
    deliveries: [{ recipientName: "받음", recipientPhone, category: "bouquet" }],
    chocolates: [],
    totalPrice: 60000,
    date,
    time: "14:00",
    ordererName: `손님${seq}`,
    ordererPhone: phone,
    receiveMethod: "delivery",
    forEvent: false,
    marketingAgreed,
    ...(naver ? { naver: { bookingNumber: String(seq), paidAmount: 0, paymentLabel: "", requestNote: "" } } : {}),
  } as unknown as ReservationRequest;
  return {
    id: `0000000${seq}-0000-0000-0000-000000000000`,
    createdAt,
    status,
    adminMemo,
    request,
    cancelRequest: null,
    reminderSentAt: null,
    cashReceiptIssuedAt: null,
    payment: null,
  } as StoredReservation;
}

describe("고객 분석 (lib/customerStats)", () => {
  const list = [
    reservation({ phone: "010-1111-1111", createdAt: "2026-10-05T10:00:00+09:00", date: "2026-10-07", recipientPhone: "010-3333-3333" }),
    reservation({ phone: "01011111111", createdAt: "2026-11-02T10:00:00+09:00", date: "2026-11-03", marketingAgreed: true, naver: true }),
    reservation({ phone: "010-2222-2222", createdAt: "2026-11-10T10:00:00+09:00", date: "2026-11-12" }),
    // 꽃을 받은 분이 나중에 직접 예약
    reservation({ phone: "010-3333-3333", createdAt: "2026-11-20T10:00:00+09:00", date: "2026-11-21", adminMemo: "📞 매장 예약 (관리자가 넣음)" }),
    reservation({ phone: "010-4444-4444", createdAt: "2026-11-21T10:00:00+09:00", date: "2026-11-22", status: "canceled" }),
  ];
  const stats = buildCustomerStats(list);

  it("취소 빼고, 번호 모양이 달라도 같은 고객", () => {
    assert.equal(stats.reservations, 4);
    assert.equal(stats.customers, 3);
    assert.equal(stats.repeatCustomers, 1);
    assert.equal(stats.repeatList[0].orders, 2);
    assert.equal(stats.repeatList[0].total, 120000);
    assert.deepEqual(stats.repeatList[0].sources, ["site", "naver"]);
  });

  it("달마다 신규·재구매", () => {
    const november = stats.months.find((month) => month.monthKey === "2026-11")!;
    assert.deepEqual([november.newCustomers, november.returningCustomers, november.repeatOrders], [2, 1, 1]);
    const october = stats.months.find((month) => month.monthKey === "2026-10")!;
    assert.deepEqual([october.newCustomers, october.returningCustomers], [1, 0]);
  });

  it("경로·문자 동의·받은 분 → 직접 예약", () => {
    assert.deepEqual(
      stats.sources.map((row) => `${row.label}:${row.count}`),
      ["사이트:2", "네이버:1", "매장:1"],
    );
    assert.equal(stats.marketingAgreed, 1);
    assert.equal(stats.recipients, 1);
    assert.equal(stats.recipientsWhoOrdered, 1);
  });
});
