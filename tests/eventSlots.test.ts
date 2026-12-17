import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allProducts } from "@/data/products";
import { getOpenEvents } from "@/lib/events";
import { validateReservationRequest } from "@/lib/reservationValidation";
import { getSelectionIssue } from "@/lib/selection";
import { hasBookableSlot, isSlotBookable, toNowInTimeZone } from "@/lib/time";
import type { ReservationRequest, Selection } from "@/types/reservation";

// 2026-12-15 사용자 요청: 인재개발원 행사 날에도 일반 예약은 평소 시간 — 행사 꽃("예")만 아침 8시
const basket = allProducts.find((product) => product.id === "basket-100000")!;
const submittedAt = new Date("2026-12-15T10:00+09:00");
const now = toNowInTimeZone(submittedAt);
const EVENT_DAY = "2026-12-18"; // 제11기 승진식

const selection = (time: string | null): Selection => ({
  quantities: { [basket.id]: 1 },
  chocolates: {},
  date: EVENT_DAY,
  time,
});

function request(time: string, forEvent: boolean): ReservationRequest {
  return {
    items: [{ productId: basket.id, category: basket.category, price: basket.price, quantity: 1 }],
    deliveries: [
      {
        productId: basket.id,
        category: basket.category,
        price: basket.price,
        unitNo: 1,
        recipientName: "",
        recipientPhone: "",
        recipientAddress: "",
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
    chocolates: [],
    totalQuantity: 1,
    totalPrice: basket.price,
    date: EVENT_DAY,
    time,
    ordererName: "홍길동",
    ordererPhone: "010-1111-2222",
    color: "auto",
    colorOther: "",
    receiveMethod: "pickup",
    forEvent,
    orchidDelivery: null,
    paymentMethod: "bank",
    paypalEmail: "",
    paypalAmount: 0,
    cashReceiptType: "none",
    cashReceiptNumber: "",
    cardPayer: "same",
    cardKind: "keyin",
    tossPayment: false,
    cardPayerContact: "",
    documents: [],
    documentCompany: "",
    documentBusinessNumber: "",
    submittedAt: submittedAt.toISOString(),
    privacyAgreed: true,
    locale: "ko",
  };
}

describe("인재개발원 행사 날 시간 — 행사 꽃 / 일반 예약", () => {
  it("행사 꽃은 아침 8시만, 일반 예약은 평소 시간", () => {
    assert.equal(isSlotBookable("08:00", EVENT_DAY, now, "event"), true);
    assert.equal(isSlotBookable("15:00", EVENT_DAY, now, "event"), false);
    assert.equal(isSlotBookable("15:00", EVENT_DAY, now, "regular"), true);
    assert.equal(isSlotBookable("08:00", EVENT_DAY, now, "regular"), true);
    assert.equal(hasBookableSlot(EVENT_DAY, now, "any"), true);
  });

  it("토퍼 없는 특별한 날(크리스마스)은 원래대로", () => {
    assert.equal(isSlotBookable("15:00", "2026-12-24", now, "regular"), true);
    assert.equal(isSlotBookable("15:00", "2026-12-24", now, "event"), true);
  });

  it("행사 마감(전날 오후 5시)이 지나도 일반 예약은 그날 오전 10시부터 가능, 배너는 사라짐", () => {
    const late = toNowInTimeZone(new Date("2026-12-17T19:30+09:00"));
    assert.equal(hasBookableSlot(EVENT_DAY, late, "event"), false);
    assert.equal(isSlotBookable("09:00", EVENT_DAY, late, "regular"), false);
    assert.equal(isSlotBookable("10:00", EVENT_DAY, late, "regular"), true);
    assert.equal(hasBookableSlot(EVENT_DAY, late, "any"), true);
    assert.equal(getOpenEvents(late).some((event) => event.date === EVENT_DAY), false);
  });

  it("행사 날엔 '행사 꽃인가요?'를 먼저 답해야 함", () => {
    assert.equal(getSelectionIssue(selection(null), now, null), "forEvent");
    assert.equal(getSelectionIssue(selection("15:00"), now, false), null);
    assert.equal(getSelectionIssue(selection("15:00"), now, true), "time");
    assert.equal(getSelectionIssue(selection("08:00"), now, true), null);
  });

  it("서버도 같은 규칙", () => {
    assert.equal(validateReservationRequest(request("15:00", false), now, submittedAt).ok, true);
    assert.equal(validateReservationRequest(request("15:00", true), now, submittedAt).ok, false);
    assert.equal(validateReservationRequest(request("08:00", true), now, submittedAt).ok, true);
  });
});

describe("그날만 마감 시각 늦추기 (2026-12-17 사용자 요청 — 12/17은 오후 7시)", () => {
  it("12/17 오후 6시엔 12/18 아침 8시(행사)·9시(일반) 예약 가능, 오후 7시부터 마감", () => {
    const six = toNowInTimeZone(new Date("2026-12-17T18:30+09:00"));
    const seven = toNowInTimeZone(new Date("2026-12-17T19:00+09:00"));
    assert.equal(isSlotBookable("08:00", "2026-12-18", six, "event"), true);
    assert.equal(isSlotBookable("09:00", "2026-12-18", six, "regular"), true);
    assert.equal(isSlotBookable("08:00", "2026-12-18", seven, "event"), false);
    assert.equal(isSlotBookable("09:00", "2026-12-18", seven, "regular"), false);
    assert.equal(isSlotBookable("10:00", "2026-12-18", seven, "regular"), true);
    assert.equal(getOpenEvents(six).some((event) => event.date === "2026-12-18"), true);
  });
  it("다른 날은 그대로 오후 5시", () => {
    const fiveThirty = toNowInTimeZone(new Date("2026-12-21T17:30+09:00"));
    assert.equal(isSlotBookable("09:00", "2026-12-22", fiveThirty), false);
  });
});
