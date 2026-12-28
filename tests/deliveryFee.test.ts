import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildEditedSmsText } from "@/lib/autoSms";
import { describeFreeRules, getDeliveryFeeState, toPickupRequest } from "@/lib/deliveryFee";
import type { ReservationDelivery, ReservationRequest } from "@/types/reservation";

function delivery(address: string, category: ReservationDelivery["category"] = "bouquet"): ReservationDelivery {
  return {
    productId: `${category}-60000`,
    category,
    price: 60000,
    unitNo: 1,
    recipientName: "받는분",
    recipientPhone: "010-1111-2222",
    recipientAddress: address,
    topperSender: "",
    topperCourse: "",
    messageType: "none",
    memo: "",
    ribbonLeft: "",
    ribbonRight: "",
    blackboard: "",
  } as ReservationDelivery;
}

function request(patch: Partial<ReservationRequest> = {}): ReservationRequest {
  return {
    items: [{ productId: "bouquet-60000", category: "bouquet", price: 60000, quantity: 1 }],
    deliveries: [delivery("전북 완주군 이서면 오공로 12 (갈산리) 101동 202호")],
    chocolates: [],
    totalQuantity: 1,
    totalPrice: 60000,
    date: "2027-01-05",
    time: "14:00",
    ordererName: "예약자",
    ordererPhone: "010-1234-5678",
    receiveMethod: "delivery",
    orchidDelivery: null,
    ...patch,
  } as ReservationRequest;
}

describe("배송비 확인 상태", () => {
  it("픽업이면 없음", () => {
    assert.equal(getDeliveryFeeState(request({ receiveMethod: "pickup" })), null);
  });
  it("10만원 미만 배송은 확인 전 → 체크하면 입금 확인 / 무료배송", () => {
    assert.equal(getDeliveryFeeState(request()), "unpaid");
    assert.equal(getDeliveryFeeState(request({ deliveryFee: { paidAt: "2026-12-29T01:00:00Z", freeAt: null } })), "paid");
    assert.equal(getDeliveryFeeState(request({ deliveryFee: { paidAt: null, freeAt: "2026-12-29T01:00:00Z" } })), "free");
  });
  it("10만원 이상은 자동 무료배송 (사용자: 어차피 무료니까 완료)", () => {
    assert.equal(getDeliveryFeeState(request({ totalPrice: 150000, time: "18:00" })), "unpaid");
    assert.equal(getDeliveryFeeState(request({ totalPrice: 150000, time: "08:00" })), "unpaid");
    assert.equal(getDeliveryFeeState(request({ totalPrice: 150000, time: "09:00" })), "autoFree");
    // 기관·학교·인재개발원 행사 꽃은 할증 제외 (2026-12-29 사용자 요청)
    assert.equal(getDeliveryFeeState(request({ totalPrice: 150000, time: "08:00", forEvent: true })), "autoFree");
    assert.equal(
      getDeliveryFeeState(request({ totalPrice: 150000, time: "19:00", deliveries: [delivery("전북 완주군 이서면 혁신로 300 (농촌진흥청)")] })),
      "autoFree",
    );
    assert.equal(
      getDeliveryFeeState(request({ totalPrice: 150000, time: "18:00", deliveries: [delivery("전주시 덕진구 기린대로 1 전주고등학교")] })),
      "autoFree",
    );
    assert.equal(getDeliveryFeeState(request({ totalPrice: 150000, time: "07:00" })), "unpaid");
    assert.equal(getDeliveryFeeState(request({ totalPrice: 100000 })), "autoFree");
    assert.equal(getDeliveryFeeState(request({ totalPrice: 99000 })), "unpaid");
  });
  it("호접난만 목록 식당으로 보내면 자동 무료, '기타' 주소는 매장 확인", () => {
    const orchid = { items: [{ productId: "orchid-120000", category: "orchid" as const, price: 120000, quantity: 1 }], totalPrice: 90000 };
    assert.equal(
      getDeliveryFeeState(request({ ...orchid, orchidDelivery: { method: "restaurant", restaurant: "호남각", reservationName: "김" } })),
      "autoFree",
    );
    assert.equal(
      getDeliveryFeeState(request({ ...orchid, orchidDelivery: { method: "restaurant", restaurant: "서울 어딘가", reservationName: "" } })),
      "unpaid",
    );
  });
});

describe("손님 화면 무료배송 기준 비교", () => {
  it("6만원이면 5만원 기준만 되고 7만·10만은 얼마 더", () => {
    const rules = describeFreeRules(60000);
    assert.deepEqual(
      rules.map((rule) => [rule.id, rule.met, rule.shortBy]),
      [
        ["institute", true, 0],
        ["nearby", false, 10000],
        ["jeonju", false, 40000],
      ],
    );
  });
});

describe("배송 → 매장 픽업으로 바꾸기", () => {
  it("배송지는 비우고 메모 한 줄에 남김, 배송비 기록도 지움", () => {
    const before = request({ deliveryFee: { paidAt: null, freeAt: "2026-12-29T01:00:00Z" } });
    const switched = toPickupRequest(before, new Date("2026-12-29T05:30:00Z"));
    assert.ok(switched);
    assert.equal(switched.request.receiveMethod, "pickup");
    assert.equal(switched.request.deliveries[0].recipientAddress, "");
    assert.equal(switched.request.deliveryFee, undefined);
    assert.match(switched.memoLine, /배송 → 매장 픽업으로 변경 \(12\. 29\. 오후 2:30\)/);
    assert.match(switched.memoLine, /예전 배송지: 전북 완주군 이서면 오공로 12/);
  });
  it("호접난 식당도 픽업으로", () => {
    const switched = toPickupRequest(
      request({ orchidDelivery: { method: "restaurant", restaurant: "궁", reservationName: "이신랑" } }),
      new Date(),
    );
    assert.deepEqual(switched?.request.orchidDelivery, { method: "pickup", restaurant: "", reservationName: "" });
    assert.match(switched?.memoLine ?? "", /호접난 식당 궁 · 이신랑/);
  });
  it("이미 픽업이면 null", () => {
    assert.equal(toPickupRequest(request({ receiveMethod: "pickup" }), new Date()), null);
  });
  it("변경 안내 문자: 받는 방법 + 픽업 장소, 배송지 변경은 따로 안 적음", () => {
    const before = request();
    const switched = toPickupRequest(before, new Date());
    const text = buildEditedSmsText(before, switched!.request, "ABCD1234") ?? "";
    assert.match(text, /변경: 받는 방법\(배송 → 매장 픽업\)\n/);
    assert.match(text, /픽업 장소: /);
    assert.doesNotMatch(text, /배송지/);
  });
});
