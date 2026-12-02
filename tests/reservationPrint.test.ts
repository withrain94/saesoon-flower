import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allProducts } from "@/data/products";
import { buildPrintList, DELIVERY_COLUMNS, PICKUP_COLUMNS } from "@/lib/reservationPrint";
import type { StoredReservation } from "@/types/reservation";

const bouquet = allProducts.find((product) => product.category === "bouquet")!;

const reservation: StoredReservation = {
  id: "5d7bbc7e-1111-2222-3333-444455556666",
  createdAt: "2026-11-10T01:00:00.000Z",
  status: "confirmed",
  adminMemo: '메모에 "따옴표"와, 쉼표',
  cancelRequest: null,
  reminderSentAt: null,
  cashReceiptIssuedAt: null,
  payment: null,
  request: {
    items: [{ productId: bouquet.id, category: bouquet.category, price: bouquet.price, quantity: 1 }],
    chocolates: [],
    deliveries: [
      {
        productId: bouquet.id,
        category: bouquet.category,
        price: bouquet.price,
        unitNo: 1,
        recipientName: "김영희",
        recipientPhone: "010-3333-4444",
        recipientAddress: "전주시 덕진구 1",
        topperSender: "",
        topperCourse: "",
        messageType: "none",
        memo: "",
        ribbonLeft: "",
        ribbonRight: "",
        blackboard: "",
        blackboardPreset: "",
      },
    ],
    totalQuantity: 1,
    totalPrice: bouquet.price,
    date: "2026-11-12",
    time: "15:00",
    ordererName: "홍길동",
    ordererPhone: "010-1111-2222",
    color: "auto",
    colorOther: "",
    receiveMethod: "delivery",
    forEvent: false,
    orchidDelivery: null,
    paymentMethod: "bank",
    paypalEmail: "",
    paypalAmount: 0,
    cashReceiptType: "none",
    cashReceiptNumber: "",
    cardKind: "keyin",
    tossPayment: false,
    cardPayer: "same",
    cardPayerContact: "",
    documents: [],
    documentCompany: "",
    documentBusinessNumber: "",
    submittedAt: "2026-11-10T01:00:00.000Z",
    privacyAgreed: true,
    locale: "ko",
  },
};

describe("픽업 목록 인쇄 (lib/reservationPrint)", () => {
  it("픽업은 예약 1건당 한 줄(상품 여러 줄·총액·예약자 연락처·입금 전 표시), 배송은 아래 참고 표, 그림글자 빼기", () => {
    const pickup: StoredReservation = {
      ...reservation,
      status: "received",
      adminMemo: "📞 매장 예약",
      request: {
        ...reservation.request,
        receiveMethod: "pickup",
        chocolates: [{ chocolateId: "shoppingbag", price: 2000, quantity: 1 }],
        deliveries: [
          { ...reservation.request.deliveries[0], recipientName: "", recipientPhone: "", messageType: "memo", memo: "생일 축하해" },
          { ...reservation.request.deliveries[0], unitNo: 2, recipientName: "", recipientPhone: "" },
        ],
        totalPrice: bouquet.price * 2 + 2000,
      },
    };
    const list = buildPrintList("2026-11-12", [pickup, { ...reservation, id: "aaaaaaaa-0000" }]);
    assert.equal(list.pickups.length, 1);
    assert.equal(list.deliveries.length, 1);
    const at = (header: (typeof PICKUP_COLUMNS)[number]) => list.pickups[0].cells[PICKUP_COLUMNS.indexOf(header)];
    assert.equal(at("시간"), "오후 3:00");
    assert.equal(at("예약자"), "홍길동\n010-1111-2222");
    assert.equal(at("상품").split("\n").length, 3);
    assert.match(at("상품"), /^총 /m);
    assert.equal(at("메시지"), "1) 생일 축하해");
    assert.match(at("색감·추가"), /추가: 꽃다발 쇼핑백 ×1$/);
    assert.ok(at("결제").startsWith("입금 전!"));
    assert.equal(list.pickups[0].unpaid, true);
    assert.equal(at("접수번호·메모"), "5D7BBC7E\n매장 예약");
    const delivery = list.deliveries[0].cells;
    assert.equal(delivery[DELIVERY_COLUMNS.indexOf("받는분")], "김영희\n010-3333-4444");
    assert.equal(delivery[DELIVERY_COLUMNS.indexOf("배송지")], "전주시 덕진구 1");
    assert.ok(list.title.includes("픽업 목록") && list.title.includes("11월 12일"));
    assert.equal(list.summary, "픽업 1건 · 꽃 2개 / 배송 1건 (취소 제외)");
  });
});

describe("픽업 목록 PDF — 배송은 받는 분별로 모음 (2026-12-02)", () => {
  it("같은 받는 분(이름·연락처) 꽃은 붙여서 '같은 분 1/2', 묶음 첫 줄 표시, 시간 순 처음 나온 자리", () => {
    const make = (id: string, time: string, name: string, phone: string): StoredReservation => ({
      ...reservation,
      id,
      request: {
        ...reservation.request,
        time,
        deliveries: [{ ...reservation.request.deliveries[0], recipientName: name, recipientPhone: phone }],
      },
    });
    const list = buildPrintList("2026-11-12", [
      make("aaaaaaaa-1", "08:00", "김영희", "010-3333-4444"),
      make("bbbbbbbb-2", "08:00", "이철수", "010-5555-6666"),
      make("cccccccc-3", "09:00", "김 영희", "01033334444"),
    ]);
    const recipients = list.deliveries.map((row) => row.cells[DELIVERY_COLUMNS.indexOf("받는분")]);
    assert.deepEqual(recipients, ["김영희\n010-3333-4444\n같은 분 1/2", "김 영희\n01033334444\n같은 분 2/2", "이철수\n010-5555-6666"]);
    assert.deepEqual(list.deliveries.map((row) => row.groupStart), [true, false, true]);
  });
});
