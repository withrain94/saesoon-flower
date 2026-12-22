import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allProducts, storeOnlyProducts } from "@/data/products";
import { buildEditedSmsText, buildRefundCompletedSmsText } from "@/lib/autoSms";
import { applyProductEdit } from "@/lib/productEdit";
import {
  applyRecipientEdit,
  buildRecipientEditNotice,
  canEditRecipients,
  getRecipientEditDeadline,
} from "@/lib/recipientEdit";
import type { ReservationRequest, ReservationStatus } from "@/types/reservation";

const bouquet = allProducts.find((product) => product.category === "bouquet")!;

function request(receiveMethod: ReservationRequest["receiveMethod"] = "delivery"): ReservationRequest {
  return {
    items: [{ productId: bouquet.id, category: bouquet.category, price: bouquet.price, quantity: 1 }],
    deliveries: [
      {
        productId: bouquet.id,
        category: bouquet.category,
        price: bouquet.price,
        unitNo: 1,
        recipientName: "김받음",
        recipientPhone: "010-3333-4444",
        recipientAddress: receiveMethod === "delivery" ? "전주시 기지로 1" : "",
        topperSender: "",
        topperCourse: "",
        messageType: "memo",
        memo: "축하해",
        ribbonLeft: "",
        ribbonRight: "",
        blackboard: "",
        blackboardPreset: "",
      },
    ],
    chocolates: [],
    totalQuantity: 1,
    totalPrice: bouquet.price,
    date: "2026-11-30",
    time: "15:00",
    ordererName: "홍길동",
    ordererPhone: "010-1111-2222",
    color: "auto",
    colorOther: "",
    receiveMethod,
    forEvent: false,
    orchidDelivery: null,
    paymentMethod: "bank",
    cardKind: "keyin",
    tossPayment: false,
    paypalEmail: "",
    paypalAmount: 0,
    cashReceiptType: "none",
    cashReceiptNumber: "",
    cardPayer: "same",
    cardPayerContact: "",
    documents: [],
    documentCompany: "",
    documentBusinessNumber: "",
    submittedAt: "2026-11-24T10:00:00+09:00",
    privacyAgreed: true,
    locale: "ko",
  };
}

const at = (dateKey: string, hour: number, minute = 0) => ({ dateKey, minutes: hour * 60 + minute });
const can = (date: string, time: string, now: { dateKey: string; minutes: number }, status: ReservationStatus = "confirmed") =>
  canEditRecipients({ status, cancelRequested: false, date, time }, now);

describe("받는 분 정보 고치기 (lib/recipientEdit)", () => {
  it("기한 — 토·일은 금요일 17시, 9시 이전(9시 포함)은 전날 17시, 그 외는 3시간 전", () => {
    assert.deepEqual(getRecipientEditDeadline("2026-11-28", "15:00"), { dateKey: "2026-11-27", hour: 17 }); // 토
    assert.deepEqual(getRecipientEditDeadline("2026-11-29", "08:00"), { dateKey: "2026-11-27", hour: 17 }); // 일
    assert.deepEqual(getRecipientEditDeadline("2026-11-30", "09:00"), { dateKey: "2026-11-29", hour: 17 }); // 월 9시
    assert.deepEqual(getRecipientEditDeadline("2026-11-30", "10:00"), { dateKey: "2026-11-30", hour: 7 });
    assert.deepEqual(getRecipientEditDeadline("2026-11-30", "15:00"), { dateKey: "2026-11-30", hour: 12 });
    // 공휴일도 토·일처럼 그 전 마지막 평일 오후 5시 (2026-12-23 사용자 요청)
    assert.deepEqual(getRecipientEditDeadline("2026-12-25", "15:00"), { dateKey: "2026-12-23", hour: 17 }); // 금 성탄절 (12/24도 토·일 규칙)
    assert.deepEqual(getRecipientEditDeadline("2027-02-09", "15:00"), { dateKey: "2027-02-05", hour: 17 }); // 설 연휴 끝(화)
    assert.deepEqual(getRecipientEditDeadline("2026-12-27", "15:00"), { dateKey: "2026-12-23", hour: 17 }); // 일, 금·목이 빨간날 규칙
    assert.deepEqual(getRecipientEditDeadline("2027-01-01", "15:00"), { dateKey: "2026-12-31", hour: 17 }); // 신정
  });

  it("기한 전에는 되고, 기한이 되면·취소·전달 완료면 안 됨", () => {
    assert.equal(can("2026-11-28", "15:00", at("2026-11-27", 16, 59)), true);
    assert.equal(can("2026-11-28", "15:00", at("2026-11-27", 17)), false);
    assert.equal(can("2026-11-30", "15:00", at("2026-11-30", 11, 59)), true);
    assert.equal(can("2026-11-30", "15:00", at("2026-11-30", 12)), false);
    assert.equal(can("2026-11-30", "15:00", at("2026-11-29", 10), "canceled"), false);
    assert.equal(can("2026-11-30", "15:00", at("2026-11-29", 10), "delivered"), false);
    assert.equal(canEditRecipients({ status: "received", cancelRequested: true, date: "2026-11-30", time: "15:00" }, at("2026-11-29", 10)), false);
  });

  it("받는 분 칸만 바뀌고 메시지는 그대로, 배송이면 성함·연락처·배송지 필수, 연락처 형식 검사", () => {
    const before = request();
    const edit = (patch: Partial<{ recipientName: string; recipientPhone: string; recipientAddress: string }>, memo = "바꿔치기") => ({
      deliveries: [{ recipientName: "김받음", recipientPhone: "010-3333-4444", recipientAddress: "전주시 기지로 1", memo, ...patch }],
      orchid: null,
    });
    const ok = applyRecipientEdit(before, edit({ recipientPhone: "010-5555-6666" }));
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.request.deliveries[0].recipientPhone, "010-5555-6666");
      assert.equal(ok.request.deliveries[0].memo, "축하해");
      const notice = buildRecipientEditNotice("5d7bbc7e-1111", before, ok.request, "confirmed", null);
      assert.match(notice, /연락처: 010-3333-4444 → 010-5555-6666/);
    }
    assert.deepEqual(applyRecipientEdit(before, edit({ recipientAddress: "" })), { ok: false, code: "recipientAddress" });
    assert.deepEqual(applyRecipientEdit(before, edit({ recipientPhone: "12" })), { ok: false, code: "recipientPhone" });
    assert.deepEqual(applyRecipientEdit(before, edit({})), { ok: false, code: "unchanged" });
    assert.deepEqual(applyRecipientEdit(before, { deliveries: [], orchid: null }), { ok: false, code: "invalid" });
    // 픽업이면 받는 분은 비워도 되고 배송지는 버림
    const pickup = applyRecipientEdit(request("pickup"), {
      deliveries: [{ recipientName: "", recipientPhone: "", recipientAddress: "어딘가" }],
      orchid: null,
    });
    assert.equal(pickup.ok && pickup.request.deliveries[0].recipientAddress, "");
  });
});

describe("보내는 분(예약자)·토퍼 보내는 분 고치기 (2026-12-02)", () => {
  it("예약자 성함·연락처를 바꾸고 형식 검사, 알림에 전→후, 토퍼 없는 상품은 토퍼 칸을 바꾸지 않음", () => {
    const before = request();
    const same = { recipientName: before.deliveries[0].recipientName, recipientPhone: before.deliveries[0].recipientPhone, recipientAddress: before.deliveries[0].recipientAddress };
    const ok = applyRecipientEdit(before, { orderer: { name: "새예약자", phone: "010-7777-8888" }, deliveries: [{ ...same, topperSender: "총무과" }], orchid: null });
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.request.ordererName, "새예약자");
      assert.equal(ok.request.ordererPhone, "010-7777-8888");
      assert.equal(ok.request.deliveries[0].topperSender, before.deliveries[0].topperSender);
      const notice = buildRecipientEditNotice("5d7bbc7e-1111", before, ok.request, "confirmed", null);
      assert.match(notice, /예약자\(보내는 분\) 연락처: .* → 010-7777-8888/);
    }
    assert.deepEqual(applyRecipientEdit(before, { orderer: { name: "", phone: "010-7777-8888" }, deliveries: [same], orchid: null }), { ok: false, code: "ordererName" });
    assert.deepEqual(applyRecipientEdit(before, { orderer: { name: "가", phone: "12" }, deliveries: [same], orchid: null }), { ok: false, code: "ordererPhone" });
  });

  it("행사 날 행사 꽃 '예'인 상품은 토퍼 보내는 분을 고칠 수 있음", () => {
    const base = request();
    const event = { ...base, date: "2026-12-18", forEvent: true };
    const same = { recipientName: base.deliveries[0].recipientName, recipientPhone: base.deliveries[0].recipientPhone, recipientAddress: base.deliveries[0].recipientAddress };
    const ok = applyRecipientEdit(event, { deliveries: [{ ...same, topperSender: "총무과 일동" }], orchid: null });
    assert.equal(ok.ok && ok.request.deliveries[0].topperSender, "총무과 일동");
    if (ok.ok) assert.match(buildRecipientEditNotice("5d7bbc7e-1111", event, ok.request, "confirmed", null), /토퍼 보내는 분: .* → 총무과 일동/);
  });
});

describe("관리자 고치기 — 수료식 토퍼 수료 과정 (2026-12-02)", () => {
  it("수료식 날 행사 꽃이면 수료 과정을 바꿀 수 있고 비우면 거절, 보내지 않으면 그대로", () => {
    const base = request();
    const event = { ...base, date: "2026-11-27", forEvent: true, deliveries: base.deliveries.map((d) => ({ ...d, topperCourse: "고위정책과정" })) };
    const same = { recipientName: base.deliveries[0].recipientName, recipientPhone: base.deliveries[0].recipientPhone, recipientAddress: base.deliveries[0].recipientAddress };
    const ok = applyRecipientEdit(event, { deliveries: [{ ...same, topperCourse: "중견리더과정" }], orchid: null });
    assert.equal(ok.ok && ok.request.deliveries[0].topperCourse, "중견리더과정");
    assert.deepEqual(applyRecipientEdit(event, { deliveries: [{ ...same, topperCourse: " " }], orchid: null }), { ok: false, code: "topperCourse" });
    const keep = applyRecipientEdit(event, { orderer: { name: "새이름", phone: "010-1212-3434" }, deliveries: [same], orchid: null });
    assert.equal(keep.ok && keep.request.deliveries[0].topperCourse, "고위정책과정");
  });
});

describe("관리자 고치기 — 메시지 (2026-12-02)", () => {
  const msg = (patch: Record<string, string>) => ({ messageType: "memo", memo: "", ribbonLeft: "", ribbonRight: "", blackboard: "", blackboardPreset: "", ...patch });
  it("메모지 문구를 바꾸고 알림에 전→후, 그 종류에 없는 방식은 거절, 보내지 않으면 그대로", () => {
    const before = request();
    const same = { recipientName: before.deliveries[0].recipientName, recipientPhone: before.deliveries[0].recipientPhone, recipientAddress: before.deliveries[0].recipientAddress };
    const ok = applyRecipientEdit(before, { deliveries: [{ ...same, message: msg({ memo: "생일 축하해 사랑해" }) as never }], orchid: null });
    assert.equal(ok.ok && ok.request.deliveries[0].memo, "생일 축하해 사랑해");
    if (ok.ok) assert.match(buildRecipientEditNotice("5d7bbc7e-1111", before, ok.request, "confirmed", null), /메시지: 메모지 · 축하해 → 메모지 · 생일 축하해 사랑해/);
    assert.deepEqual(applyRecipientEdit(before, { deliveries: [{ ...same, message: msg({ messageType: "ribbon" }) as never }], orchid: null }), { ok: false, code: "invalid" });
    const none = applyRecipientEdit(before, { deliveries: [{ ...same, message: msg({ messageType: "none", memo: "남은 글" }) as never }], orchid: null });
    assert.equal(none.ok && none.request.deliveries[0].memo, "");
  });
});

describe("관리자 고치기 — 받는 날짜·시간 (2026-12-02)", () => {
  it("날짜·시간을 바꾸고 알림에 전→후, 없는 날짜·이상한 시간은 거절", () => {
    const before = request();
    const same = { recipientName: before.deliveries[0].recipientName, recipientPhone: before.deliveries[0].recipientPhone, recipientAddress: before.deliveries[0].recipientAddress };
    const ok = applyRecipientEdit(before, { schedule: { date: "2026-12-10", time: "14:00" }, deliveries: [same], orchid: null });
    assert.equal(ok.ok && `${ok.request.date} ${ok.request.time}`, "2026-12-10 14:00");
    if (ok.ok) assert.match(buildRecipientEditNotice("5d7bbc7e-1111", before, ok.request, "confirmed", null), /받는 날짜·시간: .* → 12월 10일\(목\) 오후 2:00/);
    for (const schedule of [{ date: "2026-02-30", time: "10:00" }, { date: "2026-12-10", time: "14:30" }, { date: "", time: "10:00" }]) {
      assert.deepEqual(applyRecipientEdit(before, { schedule, deliveries: [same], orchid: null }), { ok: false, code: "schedule" });
    }
  });
});

describe("관리자 고치기 — 상품·금액 (lib/productEdit, 2026-12-02)", () => {
  const basket = allProducts.find((product) => product.category === "basket")!;
  it("상품 바꾸기·금액 고치기·더하기, 받는 분은 이어받고 메시지 방식이 없으면 기본값, 합계 다시 계산", () => {
    const before = { ...request(), chocolates: [{ chocolateId: "shoppingbag", price: 2000, quantity: 1 }] };
    before.totalPrice = before.deliveries[0].price + 2000;
    const ok = applyProductEdit(before, {
      units: [
        { from: 0, productId: basket.id, price: 50000 },
        { from: null, productId: storeOnlyProducts[0].id, price: storeOnlyProducts[0].price },
      ],
      addOns: { shoppingbag: 0, "ferrero-1": 2 },
    });
    assert.equal(ok.ok, true);
    if (!ok.ok) return;
    const [first, second] = ok.request.deliveries;
    assert.equal(first.productId, basket.id);
    assert.equal(first.recipientName, before.deliveries[0].recipientName);
    assert.equal(first.messageType, "none");
    assert.equal(second.recipientName, "");
    assert.deepEqual(ok.request.chocolates, [{ chocolateId: "ferrero-1", price: 3000, quantity: 2 }]);
    assert.equal(ok.request.totalPrice, 50000 + storeOnlyProducts[0].price + 6000);
    assert.equal(ok.request.totalQuantity, 2);
  });
  it("같은 상품 다른 금액·상품 없음·없는 상품·바뀐 것 없음은 거절", () => {
    const before = request();
    const id = before.deliveries[0].productId;
    const code = (input: unknown) => {
      const result = applyProductEdit(before, input);
      return result.ok ? "ok" : result.code;
    };
    assert.equal(code({ units: [{ from: 0, productId: id, price: 1000 }, { from: null, productId: id, price: 2000 }], addOns: {} }), "samePrice");
    assert.equal(code({ units: [], addOns: {} }), "noUnits");
    assert.equal(code({ units: [{ from: 0, productId: "없음", price: 1000 }], addOns: {} }), "unknownProduct");
    assert.equal(code({ units: [{ from: 0, productId: id, price: before.deliveries[0].price }], addOns: {} }), "unchanged");
  });
});

describe("관리자가 고친 뒤 주문자 안내 문자 (buildEditedSmsText, 2026-12-02)", () => {
  it("바뀐 칸 이름 + 새 일시·금액, 바뀐 게 없으면 null", () => {
    const before = request();
    const after = { ...before, date: "2026-12-10", time: "14:00", totalPrice: 77000, deliveries: [{ ...before.deliveries[0], memo: "새 문구" }] };
    const text = buildEditedSmsText(before, after, "5D7BBC7E")!;
    assert.ok(text.includes("예약(접수번호 5D7BBC7E) 내용이 변경되었습니다"));
    assert.match(text, /변경: 받는 날짜·시간, 메시지, 금액/);
    assert.ok(text.includes("변경된 일시: 12/10 오후 2시"));
    assert.match(text, /변경된 금액: 77,000원/);
    assert.equal(buildEditedSmsText(before, before, "5D7BBC7E"), null);
  });
});

describe("환불 완료 문자 (buildRefundCompletedSmsText, 2026-12-02)", () => {
  it("환불 은행이 있으면 '○○ 계좌로', 금액은 안 적음", () => {
    const base = { id: "de1f5017-0000", request: { ...request(), date: "2026-12-04", time: "08:00", ordererName: "홍길동" } };
    const withBank = buildRefundCompletedSmsText({
      ...base,
      cancelRequest: { requestedAt: "", paid: true, refundBank: "신한은행", refundAccount: "1", refundHolder: "홍길동" },
    });
    assert.ok(withBank.includes("홍길동님 12/4 아침 8시 예약(접수번호 DE1F5017) 요청하신 신한은행 계좌로 환불이 완료되었습니다."));
    assert.ok(!/원/.test(withBank.split("\n")[0].replace("완료", "")));
    const noBank = buildRefundCompletedSmsText({ ...base, cancelRequest: null });
    assert.ok(noBank.includes("예약(접수번호 DE1F5017) 환불이 완료되었습니다."));
  });
});
