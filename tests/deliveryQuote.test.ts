import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getDeliveryFeeState, toPickupRequest } from "@/lib/deliveryFee";
import {
  classifyFreeRule,
  courierPickupTime,
  courierWishTime,
  quickCostFromQuote,
  deliveryQuoteKey,
  isFreeLeg,
  legFeeOf,
  isPickupTimeAllowed,
  needsDeliveryQuote,
  pickupTimeOptions,
  pickupWishTime,
  quoteAddresses,
  quoteAddressTotals,
  withDeliveryQuote,
  type GeocodedPlace,
} from "@/lib/deliveryQuote";
import { buildBusinessDocument } from "@/lib/documents";
import { getPaypalAmount } from "@/lib/payment";
import { taxFreeAmountOf } from "@/lib/tossPayment";
import type { DeliveryQuote, ReservationRequest } from "@/types/reservation";

const place = (patch: Partial<GeocodedPlace>): GeocodedPlace => ({
  latitude: 35.8,
  longitude: 127.1,
  region2: "전주시 완산구",
  region3: "효자동3가",
  region3h: "효자4동",
  roadAddress: "전북특별자치도 전주시 완산구 효자로 225",
  buildingName: "",
  ...patch,
});

const quote = (fee: number): DeliveryQuote => ({
  pickupTime: "13:00",
  fee,
  legs: [{ address: "전주시 완산구 효자로 225", fee, quickPrice: fee || 12200, freeRule: "jeonju" }],
  estimated: false,
  sandbox: true,
  quotedAt: "2026-12-29T01:00:00.000Z",
});

function request(patch: Partial<ReservationRequest> = {}): ReservationRequest {
  return {
    items: [{ productId: "bouquet-60000", category: "bouquet", price: 60000, quantity: 1 }],
    deliveries: [
      { productId: "bouquet-60000", category: "bouquet", price: 60000, unitNo: 1, recipientAddress: "전주시 완산구 효자로 225" },
    ],
    chocolates: [],
    totalQuantity: 1,
    totalPrice: 60000,
    date: "2027-01-05",
    time: "14:00",
    ordererName: "예약자",
    ordererPhone: "010-1234-5678",
    receiveMethod: "delivery",
    paymentMethod: "bank",
    orchidDelivery: null,
    ...patch,
  } as ReservationRequest;
}

describe("카카오퀵 픽업 시간", () => {
  it("받는 시간 1시간·1시간 반·2시간·3시간 전", () => {
    assert.deepEqual(
      pickupTimeOptions("14:00").map((option) => option.time),
      ["13:00", "12:30", "12:00", "11:00"],
    );
    // 받는 시간 8시 → 7시·6시 반·6시·5시
    assert.deepEqual(pickupTimeOptions("08:00").map((option) => option.time), ["07:00", "06:30", "06:00", "05:00"]);
  });
  it("목록에 없는 시간·받는 시간 1시간 안쪽·지금부터 30분 안은 못 고름", () => {
    const now = { dateKey: "2026-12-29", minutes: 11 * 60 + 40 };
    assert.equal(isPickupTimeAllowed("2026-12-30", "14:00", "13:00", now), true);
    assert.equal(isPickupTimeAllowed("2026-12-30", "14:00", "13:30", now), false);
    assert.equal(isPickupTimeAllowed("2026-12-29", "14:00", "12:00", now), false); // 20분 뒤
    assert.equal(isPickupTimeAllowed("2026-12-29", "14:00", "12:30", now), true); // 50분 뒤
    assert.equal(isPickupTimeAllowed("2026-12-28", "14:00", "13:00", now), false);
  });
  it("14일 안은 픽업 희망 시각으로, 더 멀면 예상 금액(null)", () => {
    const now = { dateKey: "2026-12-29", minutes: 600 };
    assert.equal(pickupWishTime("2027-01-11", "13:00", now), "2027-01-11T13:00:00+09:00");
    assert.equal(pickupWishTime("2027-01-12", "13:00", now), null);
  });
});

describe("배송비 계산 대상", () => {
  it("호접난은 빼고 같은 주소는 한 번", () => {
    assert.deepEqual(
      quoteAddresses([
        { category: "bouquet", recipientAddress: "효자로 225 " },
        { category: "basket", recipientAddress: "효자로  225" },
        { category: "orchid", recipientAddress: "호남각" },
        { category: "basket", recipientAddress: "기지로 77" },
      ]),
      ["효자로 225", "기지로 77"],
    );
  });
  it("픽업·인재개발원 행사 꽃은 계산 안 함", () => {
    assert.equal(needsDeliveryQuote(request()), true);
    assert.equal(needsDeliveryQuote(request({ receiveMethod: "pickup" })), false);
    assert.equal(needsDeliveryQuote(request({ forEvent: true })), false);
  });
});

describe("무료배송 지역 (주소로 자동 판단)", () => {
  it("기관·기지로 77 → 5만원 / 이서면·혁신동·만성동 → 7만원 / 전주 → 10만원 / 그 밖 → 없음", () => {
    assert.equal(classifyFreeRule(place({ region2: "완주군", region3: "이서면", buildingName: "농촌진흥청" }), "혁신로 300"), "institute");
    assert.equal(classifyFreeRule(place({ region2: "전주시 덕진구", region3: "만성동" }), "기지로 77 대방디엠시티"), "institute");
    assert.equal(classifyFreeRule(place({ region2: "완주군", region3: "이서면" }), "이서면 오공로 12"), "nearby");
    assert.equal(classifyFreeRule(place({ region2: "완주군", region3: "이서면 상개리", region3h: "" }), "이서로 55"), "nearby");
    assert.equal(classifyFreeRule(place({ region2: "전주시 완산구", region3: "중동", region3h: "혁신동" }), "중동 1"), "nearby");
    assert.equal(classifyFreeRule(place({ region2: "완주군", region3: "이서면" }), "이서면 이서초등학교"), "institute");
    assert.equal(classifyFreeRule(place({}), "효자로 225"), "jeonju");
    assert.equal(classifyFreeRule(place({ region2: "익산시", region3: "모현동" }), "익산"), null);
  });
  it("기준 금액 이상이면 무료, 저녁 6시~아침 8시는 기관·학교만 무료", () => {
    assert.equal(isFreeLeg({ rule: "jeonju", orderTotal: 100000, receiveTime: "14:00", institution: false }), true);
    assert.equal(isFreeLeg({ rule: "jeonju", orderTotal: 90000, receiveTime: "14:00", institution: false }), false);
    assert.equal(isFreeLeg({ rule: "nearby", orderTotal: 70000, receiveTime: "08:00", institution: false }), false);
    assert.equal(isFreeLeg({ rule: "institute", orderTotal: 50000, receiveTime: "19:00", institution: true }), true);
    assert.equal(isFreeLeg({ rule: null, orderTotal: 500000, receiveTime: "14:00", institution: false }), false);
  });
  it("주소·시간·금액이 바뀌면 다시 계산", () => {
    const base = { addresses: ["효자로 225"], date: "2027-01-05", time: "14:00", pickupTime: "13:00", orderTotal: 60000 };
    assert.equal(deliveryQuoteKey(base), deliveryQuoteKey({ ...base, addresses: ["효자로  225"] }));
    assert.notEqual(deliveryQuoteKey(base), deliveryQuoteKey({ ...base, pickupTime: "12:00" }));
    assert.notEqual(deliveryQuoteKey(base), deliveryQuoteKey({ ...base, orderTotal: 70000 }));
  });
});

describe("배송비를 예약에 붙임", () => {
  it("합계·PayPal 금액에 더하고 면세 금액·서류·배송비 상태에 반영", () => {
    const withFee = withDeliveryQuote(request(), quote(12200));
    assert.equal(withFee.totalPrice, 72200);
    assert.equal(taxFreeAmountOf(withFee), 72200);
    assert.equal(getDeliveryFeeState(withFee), "included");
    assert.equal(getDeliveryFeeState(withDeliveryQuote(request(), quote(0))), "autoFree");
    const paypal = withDeliveryQuote(request({ paymentMethod: "paypal", paypalAmount: 66000 }), quote(12200));
    assert.equal(paypal.paypalAmount, getPaypalAmount(72200));
  });
  it("서류에 배송비 줄", () => {
    const withFee = withDeliveryQuote(request(), quote(12200));
    const document = buildBusinessDocument("quote", { ...withFee, submittedAt: "2026-12-29T01:00:00.000Z" });
    assert.ok(JSON.stringify(document).includes("배송비"));
  });
  it("매장 픽업으로 바꾸면 배송비를 합계에서 뺌", () => {
    const withFee = withDeliveryQuote(request(), quote(12200));
    const changed = toPickupRequest(withFee, new Date("2026-12-29T03:00:00Z"));
    assert.ok(changed);
    assert.equal(changed.request.totalPrice, 60000);
    assert.equal(changed.request.deliveryQuote, undefined);
    assert.match(changed.memoLine, /배송비 12,200원 합계에서 뺌/);
  });
});

describe("기사님 카카오퀵 기준 요금 자동 계산 (2027-01-01)", () => {
  const now = { dateKey: "2027-01-01", minutes: 10 * 60 } as never;
  it("픽업 = 받는 시간 1시간 전", () => {
    assert.equal(courierPickupTime("14:00"), "13:00");
    assert.equal(courierPickupTime("00:30"), "00:00");
  });
  it("지난 예약·30분 안은 지금 기준(null), 앞으로는 그 시각", () => {
    assert.equal(courierWishTime("2026-12-31", "13:00", now), null);
    assert.equal(courierWishTime("2027-01-01", "10:20", now), null);
    assert.equal(courierWishTime("2027-01-01", "11:00", now), "2027-01-01T11:00:00+09:00");
    assert.equal(courierWishTime("2027-02-20", "11:00", now), null);
  });
  it("손님 신청 때 금액은 무료배송이어도 카카오퀵 금액 합", () => {
    const quote = {
      pickupTime: "13:00",
      fee: 0,
      legs: [
        { address: "a", fee: 0, quickPrice: 9800, freeRule: "nearby" as const },
        { address: "b", fee: 12000, quickPrice: 12000, freeRule: null },
      ],
      estimated: false,
      sandbox: false,
      quotedAt: "",
    };
    assert.equal(quickCostFromQuote(quote), 21800);
    assert.equal(quickCostFromQuote(undefined), null);
  });
});

describe("새순 배송비 부담 (2027-01-01) — 배송지 한 곳 꽃 10만원 이상이면 1.5만원까지 새순", () => {
  const base = { receiveTime: "14:00", institution: false };
  it("전주 밖 10만원 이상: 1.5만원 넘는 돈만 손님", () => {
    assert.deepEqual(legFeeOf({ ...base, rule: null, orderTotal: 100000, quickPrice: 23000 }), { fee: 8000, storeCovered: 15000 });
    assert.deepEqual(legFeeOf({ ...base, rule: null, orderTotal: 120000, quickPrice: 12000 }), { fee: 0, storeCovered: 12000 }, "1.5만원보다 적으면 전부 새순");
    assert.deepEqual(legFeeOf({ ...base, rule: null, orderTotal: 90000, quickPrice: 23000 }), { fee: 23000, storeCovered: 0 }, "10만원 미만은 그대로");
  });
  it("저녁 배송도 적용, 무료 지역은 0", () => {
    assert.deepEqual(legFeeOf({ ...base, receiveTime: "20:00", rule: "jeonju", orderTotal: 100000, quickPrice: 18000 }), { fee: 3000, storeCovered: 15000 });
    assert.deepEqual(legFeeOf({ ...base, rule: "jeonju", orderTotal: 100000, quickPrice: 18000 }), { fee: 0, storeCovered: 0 });
  });
  it("배송지가 여러 곳이면 배송지마다 그곳 꽃 금액으로", () => {
    const deliveries = [
      { category: "bouquet" as const, recipientAddress: "서울 A", price: 100000 },
      { category: "basket" as const, recipientAddress: "서울 B", price: 80000 },
      { category: "bouquet" as const, recipientAddress: "서울  A", price: 50000 },
    ];
    assert.deepEqual(quoteAddressTotals(deliveries, 233000), [150000, 80000]);
    assert.deepEqual(quoteAddressTotals([deliveries[0]], 103000), [103000], "한 곳이면 초콜릿 포함 전체");
    assert.deepEqual(legFeeOf({ ...base, rule: "jeonju", orderTotal: 180000, addressTotal: 80000, quickPrice: 9000 }), { fee: 9000, storeCovered: 0 }, "전주 10만원도 배송지 한 곳 기준");
  });
});
