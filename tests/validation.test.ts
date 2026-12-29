import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allProducts } from "@/data/products";
import { buildBusinessDocument, cleanDocumentItemNames, documentDefaultNames } from "@/lib/documents";
import { validateReservationRequest } from "@/lib/reservationValidation";
import { getMinPriceConflict } from "@/lib/selection";
import { toNowInTimeZone } from "@/lib/time";
import type { ReservationRequest } from "@/types/reservation";

const bouquet = allProducts.find((product) => product.category === "bouquet")!;
const now = toNowInTimeZone(new Date("2026-11-10T10:00+09:00"));
const submittedAt = new Date("2026-11-10T10:00+09:00");

const delivery = (extra: Partial<ReservationRequest["deliveries"][number]> = {}) => ({
  productId: bouquet.id,
  category: bouquet.category,
  price: bouquet.price,
  unitNo: 1,
  recipientName: "",
  recipientPhone: "",
  recipientAddress: "",
  topperSender: "",
  topperCourse: "",
  messageType: "none" as const,
  memo: "",
  ribbonLeft: "",
  ribbonRight: "",
  blackboard: "",
  blackboardPreset: "",
  ...extra,
});

/** 서버로 보내는 예약 한 건 (기본: 픽업, 꽃다발 1개, 11/12 오후 3시) */
function request(extra: Partial<ReservationRequest> = {}): ReservationRequest {
  return {
    items: [{ productId: bouquet.id, category: bouquet.category, price: bouquet.price, quantity: 1 }],
    deliveries: [delivery()],
    chocolates: [],
    totalQuantity: 1,
    totalPrice: bouquet.price,
    date: "2026-11-12",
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
    cardKind: "keyin",
    tossPayment: false,
    cardPayer: "same",
    cardPayerContact: "",
    documents: [],
    documentCompany: "",
    documentBusinessNumber: "",
    submittedAt: submittedAt.toISOString(),
    privacyAgreed: true,
    locale: "ko",
    ...extra,
  };
}

const check = (input: ReservationRequest) => validateReservationRequest(input, now, submittedAt);

describe("서버에서 다시 검사 (lib/reservationValidation)", () => {
  it("기본 예약은 통과", () => {
    const result = check(request());
    assert.equal(result.ok, true);
  });

  it("졸업시즌 5만원 꽃다발: 유료 추가 상품을 포함한 합계로 6만원 기준을 검사", () => {
    const date = "2026-12-29";
    const seasonSubmittedAt = new Date("2026-12-27T10:00+09:00");
    const seasonNow = toNowInTimeZone(seasonSubmittedAt);
    const verify = (chocolates: ReservationRequest["chocolates"], expected: number) => {
      const result = validateReservationRequest(request({ date, chocolates, totalPrice: 999999 }), seasonNow, seasonSubmittedAt);
      const selection = {
        date,
        time: "15:00",
        quantities: { [bouquet.id]: 1 },
        chocolates: Object.fromEntries(chocolates.map(({ chocolateId, quantity }) => [chocolateId, quantity])),
      };
      if (expected < 60000) {
        assert.ok(!result.ok);
        assert.match(result.message, /졸업시즌/);
        assert.match(getMinPriceConflict(selection) ?? "", /졸업시즌/);
      } else {
        assert.ok(result.ok);
        assert.equal(result.request.totalPrice, expected);
        assert.equal(getMinPriceConflict(selection), null);
      }
    };
    const doll = { chocolateId: "doll-chiikawa", price: 8000, quantity: 1 } as const;
    verify([], 50000);
    verify([doll], 58000);
    verify([doll, { chocolateId: "shoppingbag", price: 2000, quantity: 1 }], 60000);
    verify([{ chocolateId: "happyhippo-10", price: 15000, quantity: 1 }], 65000);
    assert.equal(getMinPriceConflict({ date, time: "15:00", quantities: { [bouquet.id]: 2 }, chocolates: {} }), null);
  });

  it("개인정보 동의가 없으면 거절", () => {
    assert.equal(check(request({ privacyAgreed: false })).ok, false);
  });

  it("금액은 손님이 보낸 값이 아니라 상품 데이터로 다시 계산", () => {
    const result = check(request({ totalPrice: 10 }));
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.request.totalPrice, bouquet.price);
  });

  it("배송이면 받는 분 성함·연락처·배송지가 모두 있어야 통과", () => {
    const missing = check(request({ receiveMethod: "delivery" }));
    assert.equal(missing.ok, false);

    const full = check(
      request({
        receiveMethod: "delivery",
        deliveries: [delivery({ recipientName: "김영희", recipientPhone: "010-3333-4444", recipientAddress: "전주시 1" })],
      }),
    );
    assert.equal(full.ok, true);
    if (full.ok) assert.equal(full.request.deliveries[0].recipientAddress, "전주시 1");
  });

  it("픽업이면 배송지는 저장하지 않음", () => {
    const result = check(request({ deliveries: [delivery({ recipientAddress: "전주시 1" })] }));
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.request.deliveries[0].recipientAddress, "");
  });

  it("행사 꽃이 아니면 토퍼를 저장하지 않음", () => {
    const eventDay = { date: "2026-10-23", time: "08:00" };
    const eventNow = toNowInTimeZone(new Date("2026-10-20T10:00+09:00"));
    const withTopper = (forEvent: boolean) =>
      validateReservationRequest(
        request({ ...eventDay, forEvent, deliveries: [delivery({ topperSender: "총무과 일동" })] }),
        eventNow,
        submittedAt,
      );

    const yes = withTopper(true);
    assert.equal(yes.ok, true);
    if (yes.ok) assert.equal(yes.request.deliveries[0].topperSender, "총무과 일동");

    const no = withTopper(false);
    assert.equal(no.ok, true);
    if (no.ok) assert.equal(no.request.deliveries[0].topperSender, "");
  });

  it("장기과정 수료식 토퍼는 수료 과정(필수) + 보내는 분 이름·팀", () => {
    const graduationNow = toNowInTimeZone(new Date("2026-11-20T10:00+09:00"));
    const graduation = (topperCourse: string, forEvent = true) =>
      validateReservationRequest(
        request({
          date: "2026-11-27",
          time: "08:00",
          forEvent,
          deliveries: [delivery({ topperSender: "총무과 동기 일동", topperCourse })],
        }),
        graduationNow,
        submittedAt,
      );

    const result = graduation("고위정책과정");
    assert.equal(result.ok, true);
    if (result.ok) {
      assert.equal(result.request.deliveries[0].topperSender, "총무과 동기 일동");
      assert.equal(result.request.deliveries[0].topperCourse, "고위정책과정");
    }
    // 수료 과정이 비면 거절
    assert.equal(graduation("  ").ok, false);
    // 수료식 꽃이 아니면 과정 없어도 되고 저장 안 함
    const notEvent = graduation("", false);
    assert.equal(notEvent.ok, true);
    if (notEvent.ok) assert.equal(notEvent.request.deliveries[0].topperCourse, "");
  });

  it("승진식 날에는 수료 과정을 받지 않음 (보내도 버림)", () => {
    const eventNow = toNowInTimeZone(new Date("2026-10-20T10:00+09:00"));
    const result = validateReservationRequest(
      request({
        date: "2026-10-23",
        time: "08:00",
        forEvent: true,
        deliveries: [delivery({ topperSender: "총무과 일동", topperCourse: "고위정책과정" })],
      }),
      eventNow,
      submittedAt,
    );
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.request.deliveries[0].topperCourse, "");
  });

  it("지난 시간·마감된 시간은 거절", () => {
    assert.equal(check(request({ date: "2026-11-09" })).ok, false);
    // 오후 5시가 지난 뒤 다음날 오전 9시
    const evening = toNowInTimeZone(new Date("2026-11-11T17:30+09:00"));
    assert.equal(validateReservationRequest(request({ date: "2026-11-12", time: "09:00" }), evening, submittedAt).ok, false);
  });

  it("PayPal은 이메일이 있어야 하고 수수료가 더해짐", () => {
    assert.equal(check(request({ paymentMethod: "paypal" })).ok, false);
    const result = check(request({ paymentMethod: "paypal", paypalEmail: "guest@example.com" }));
    assert.equal(result.ok, true);
    if (result.ok) assert.ok(result.request.paypalAmount > result.request.totalPrice);
  });

  it("세금계산서 요청 — 사업자(고유)번호·상호·이메일 모두 필요, 계좌이체만 (2026-12-04)", () => {
    const tax = { cashReceiptType: "taxInvoice" as const, cashReceiptNumber: "403-82-13414", taxInvoiceCompany: "새순상사", taxInvoiceEmail: "a@b.co.kr" };
    const ok = check(request(tax));
    assert.equal(ok.ok, true);
    if (ok.ok) {
      assert.equal(ok.request.taxInvoiceCompany, "새순상사");
      assert.equal(ok.request.taxInvoiceEmail, "a@b.co.kr");
    }
    assert.equal(check(request({ ...tax, cashReceiptNumber: "1234" })).ok, false);
    assert.equal(check(request({ ...tax, taxInvoiceCompany: "" })).ok, false);
    assert.equal(check(request({ ...tax, taxInvoiceEmail: "메일" })).ok, false);
    // 카드면 세금계산서 칸은 버림
    const card = check(request({ ...tax, paymentMethod: "card" }));
    assert.equal(card.ok, true);
    if (card.ok) {
      assert.equal(card.request.cashReceiptType, "none");
      assert.equal(card.request.taxInvoiceCompany, undefined);
    }
  });

  it("서류 상품명 고치기 — 줄 수가 맞아야, 빈 칸·같은 이름은 원래 이름 (2026-12-04)", () => {
    const base = request({ documents: ["quote"], documentCompany: "새순상사" });
    const defaults = documentDefaultNames(base);
    assert.equal(cleanDocumentItemNames(base, ["축하 꽃다발"])?.[0], "축하 꽃다발");
    assert.equal(cleanDocumentItemNames(base, [defaults[0]]), undefined);
    assert.equal(cleanDocumentItemNames(base, ["", "x"]), null);
    const doc = buildBusinessDocument("quote", { ...base, documentItemNames: ["  축하   꽃다발 "] });
    assert.equal(doc.rows[0].name, "  축하   꽃다발 ".trim());
    assert.equal(buildBusinessDocument("quote", { ...base, documentItemNames: [""] }).rows[0].name, defaults[0]);
  });
});

describe("카드 종류 — 매장 결제 (2026-12-30 사용자 요청)", () => {
  const kindOf = (cardKind: string, tossEnabled: boolean) => {
    const result = validateReservationRequest(
      { ...request({ paymentMethod: "card" }), cardKind },
      now,
      submittedAt,
      { tossEnabled },
    );
    assert.equal(result.ok, true);
    return result.ok ? [result.request.cardKind, result.request.tossPayment] : null;
  };
  it("온라인 결제를 켜든 안 켜든 매장 결제를 고를 수 있고, 온라인 결제가 아님", () => {
    assert.deepEqual(kindOf("store", true), ["store", false]);
    assert.deepEqual(kindOf("store", false), ["store", false]);
    assert.deepEqual(kindOf("online", true), ["online", true]);
    // 온라인 결제가 꺼져 있으면 개인카드는 못 골라 키인으로
    assert.deepEqual(kindOf("online", false), ["keyin", false]);
  });
});
