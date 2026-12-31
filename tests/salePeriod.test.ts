import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allProducts, getCategory, shownCategories } from "@/data/products";
import { getSaleEndedText, getSalePeriodNoticeText, isSaleEnded } from "@/lib/salePeriod";
import { getMinPriceConflict, getSalePeriodConflict, getSelectionIssue } from "@/lib/selection";
import { validateReservationRequest } from "@/lib/reservationValidation";
import { hasBookableSlot, toNowInTimeZone } from "@/lib/time";
import { ko } from "@/i18n/ko";
import type { ReservationRequest, Selection } from "@/types/reservation";

const mini = allProducts.find((product) => product.id === "xmastree-poinsettia-mini")!;
const araucaria = allProducts.find((product) => product.id === "xmastree-araucaria")!;
const b50 = allProducts.find((product) => product.id === "bouquet-50000")!;
const submittedAt = new Date("2026-11-20T10:00+09:00");
const now = toNowInTimeZone(submittedAt);

const selection = (productId: string, date: string | null): Selection => ({
  quantities: { [productId]: 1 },
  chocolates: {},
  date,
  time: date ? "15:00" : null,
});

function request(product: typeof mini, date: string): ReservationRequest {
  return {
    items: [{ productId: product.id, category: product.category, price: product.price, quantity: 1 }],
    deliveries: [
      {
        productId: product.id,
        category: product.category,
        price: product.price,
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
    totalPrice: product.price,
    date,
    time: "15:00",
    ordererName: "홍길동",
    ordererPhone: "010-1111-2222",
    color: "auto",
    colorOther: "",
    receiveMethod: "pickup",
    forEvent: false,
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

describe("크리스마스 식물트리 기간 한정 (lib/salePeriod)", () => {
  it("상품 4개·금액이 네이버 예약과 같음", () => {
    const prices = getCategory("xmastree").products.map((product) => [product.id, product.price]);
    assert.deepEqual(prices, [
      ["xmastree-araucaria", 35000],
      ["xmastree-cypress", 35000],
      ["xmastree-poinsettia-mini", 12000],
      ["xmastree-poinsettia-gift", 25000],
    ]);
  });

  it("12/28(한국 시각)까지 판매 중, 12/29부터 판매 종료 안내 (탭은 남김)", () => {
    const at = (iso: string) => toNowInTimeZone(new Date(iso));
    const tree = getCategory("xmastree");
    assert.equal(isSaleEnded(tree, at("2026-12-28T23:59+09:00")), false);
    assert.equal(isSaleEnded(tree, at("2026-12-29T00:00+09:00")), true);
    assert.equal(isSaleEnded(tree, null), false);
    assert.equal(isSaleEnded(getCategory("bouquet"), at("2027-01-05T10:00+09:00")), false);
    assert.equal(getSaleEndedText("xmastree", at("2026-12-28T12:00+09:00")), null);
    assert.equal(getSaleEndedText("xmastree", at("2026-12-29T00:00+09:00")), "판매가 종료되었어요. (12월 28일 받는 예약까지 판매)");
  });

  it("받는 날 12/28까지만 — 12/29 이후 날짜면 막힘(period)", () => {
    assert.equal(getSelectionIssue(selection(mini.id, "2026-12-28"), now), null);
    assert.equal(getSelectionIssue(selection(mini.id, "2026-12-29"), now), "period");
    assert.match(getSalePeriodConflict(selection(mini.id, "2027-01-03"))!, /포인세티아 미니.*12월 28일/);
    assert.equal(getSalePeriodNoticeText("xmastree", "2026-12-29"), "12월 28일까지 받는 예약만 가능해요.");
    assert.equal(getSalePeriodNoticeText("xmastree", "2026-12-28"), null);
    assert.equal(getSalePeriodNoticeText("bouquet", "2027-01-03"), null);
  });

  it("졸업시즌 6만원 규칙에서 빠짐 (꽃다발 5만원은 그대로 막힘)", () => {
    assert.equal(getMinPriceConflict(selection(mini.id, "2026-12-24")), null);
    assert.equal(getSelectionIssue(selection(mini.id, "2026-12-24"), now), null);
    assert.equal(getSelectionIssue(selection(b50.id, "2026-12-24"), now), "price");
  });

  it("서버 검사: 탭을 없앤 뒤(2026-12-28 hidden)는 기간 안 날짜도 거절", () => {
    assert.equal(getCategory("xmastree").hidden, true);
    assert.equal(shownCategories.some((category) => category.id === "xmastree"), false);
    const result = validateReservationRequest(request(araucaria, "2026-12-24"), now, submittedAt);
    assert.equal(result.ok, false);
  });

  it("품절 상품(포인세티아)은 서버에서 거절 (2026-12-23)", () => {
    assert.equal(mini.soldOut, true);
    const result = validateReservationRequest(request(mini, "2026-12-24"), now, submittedAt);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.message, /품절/);
  });
});

describe("12/31 전체 마감과 호접난 받는 날짜 제한", () => {
  const orchid = allProducts.find((product) => product.id === "orchid-120000")!;
  const bouquet = allProducts.find((product) => product.id === "bouquet-60000")!;
  const orderedAt = new Date("2026-12-30T10:00+09:00");
  const orderedNow = toNowInTimeZone(orderedAt);
  const validate = (product: typeof orchid, date: string) =>
    validateReservationRequest(request(product, date), orderedNow, orderedAt);

  it("12/31은 사전 주문도 모든 상품·시간대를 마감하고 1/1은 일반 상품 그대로", () => {
    for (const product of [orchid, bouquet]) {
      const result = validate(product, "2026-12-31");
      assert.deepEqual(result, { ok: false, message: ko.validation.scheduleClosed });
    }
    assert.equal(hasBookableSlot("2026-12-31", orderedNow, "any"), false);
    assert.equal(hasBookableSlot("2027-01-01", orderedNow, "any"), true);
    assert.equal(validate(bouquet, "2027-01-01").ok, true);
  });

  it("호접난은 1/10(포함)까지 막고 1/11부터 평소 규칙으로 받음", () => {
    for (let day = 1; day <= 10; day++) {
      const date = `2027-01-${String(day).padStart(2, "0")}`;
      assert.match(getSalePeriodNoticeText("orchid", date)!, /1월 11일/);
      assert.equal(getSelectionIssue(selection(orchid.id, date), orderedNow), "period");
      const result = validate(orchid, date);
      assert.equal(result.ok, false);
      if (!result.ok) assert.match(result.message, /호접난.*1월 11일/);
      assert.equal(validate(bouquet, date).ok, true);
    }
    assert.equal(getSalePeriodNoticeText("orchid", "2026-12-30"), null);
    assert.equal(getSalePeriodNoticeText("orchid", "2027-01-11"), null);
    assert.equal(getSelectionIssue(selection(orchid.id, "2027-01-11"), orderedNow), null);
    assert.equal(validate(orchid, "2027-01-11").ok, true);
  });

  it("호접난을 다른 꽃과 함께 담아도 같은 제한 적용", () => {
    const date = "2027-01-10";
    const mixed = request(bouquet, date);
    mixed.items.push(...request(orchid, date).items);
    mixed.deliveries.push(...request(orchid, date).deliveries);
    const result = validateReservationRequest(mixed, orderedNow, orderedAt);
    assert.equal(result.ok, false);
    if (!result.ok) assert.match(result.message, /호접난.*1월 11일/);
  });
});
