import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allProducts } from "@/data/products";
import { en } from "@/i18n/en";
import { getMinPriceNotice, getMinPriceNoticeText, getMinPricePeriodOn } from "@/lib/minPrice";
import { getMinPriceConflict, getSelectionIssue } from "@/lib/selection";
import { describeColor } from "@/lib/adminFormat";
import {
  countGraduationToppers,
  describeGraduationTopper,
  graduationTopperPeriodText,
  isGraduationTopperOffered,
} from "@/lib/graduationTopper";
import { validateReservationRequest } from "@/lib/reservationValidation";
import { toNowInTimeZone } from "@/lib/time";
import type { ReservationRequest, Selection } from "@/types/reservation";

const b50 = allProducts.find((product) => product.id === "bouquet-50000")!;
const b60 = allProducts.find((product) => product.id === "bouquet-60000")!;
const submittedAt = new Date("2026-11-20T10:00+09:00");
const now = toNowInTimeZone(submittedAt);

const selection = (productId: string, date: string | null): Selection => ({
  quantities: { [productId]: 1 },
  chocolates: {},
  date,
  time: date ? "15:00" : null,
});

function request(product: typeof b50, date: string): ReservationRequest {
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

describe("졸업시즌 최소 금액 (lib/minPrice)", () => {
  it("기간: 12/23 ~ 2/26 받는 날 (양 끝 포함)", () => {
    assert.equal(getMinPricePeriodOn("2026-12-22"), undefined);
    assert.equal(getMinPricePeriodOn("2026-12-23")?.id, "graduation");
    assert.equal(getMinPricePeriodOn("2027-01-15")?.id, "graduation");
    assert.equal(getMinPricePeriodOn("2027-02-26")?.id, "graduation");
    assert.equal(getMinPricePeriodOn("2027-02-27"), undefined);
  });

  it("상품 칸 안내: 날짜 전엔 미리 알림, 기간 날짜면 막힘, 6만원 이상·기간 밖이면 없음", () => {
    assert.equal(getMinPriceNotice(b50.price, null, now)?.kind, "upcoming");
    assert.equal(getMinPriceNotice(b50.price, "2026-12-24", now)?.kind, "blocked");
    assert.equal(getMinPriceNotice(b50.price, "2026-12-22", now), null);
    assert.equal(getMinPriceNotice(b60.price, "2026-12-24", now), null);
    assert.equal(getMinPriceNotice(b60.price, null, now), null);
    // 기간이 끝난 뒤엔 미리 알림도 사라짐
    assert.equal(getMinPriceNotice(b50.price, null, toNowInTimeZone(new Date("2027-02-27T10:00+09:00"))), null);
    assert.equal(
      getMinPriceNoticeText(b50.price, null, now)?.text,
      "졸업시즌(12/23~2/26)에 받으시는 예약은 추가 상품을 포함해 합계 60,000원 이상이거나, 꽃 상품을 2개 이상 담으면 가능해요.",
    );
    assert.match(getMinPriceNoticeText(b50.price, null, now, en)!.text, /Graduation season \(12\/23–2\/26\)/);
  });

  it("담은 5만원 꽃다발 + 기간 날짜 → 예약 막힘(price), 6만원은 통과", () => {
    assert.equal(getSelectionIssue(selection(b50.id, "2026-12-24"), now), "price");
    assert.match(getMinPriceConflict(selection(b50.id, "2026-12-24"))!, /꽃다발 5만원/);
    assert.equal(getSelectionIssue(selection(b50.id, "2026-12-22"), now), null);
    assert.equal(getSelectionIssue(selection(b60.id, "2026-12-24"), now), null);
    assert.equal(getMinPriceConflict(selection(b50.id, null)), null);
  });

  it("꽃 상품 합쳐 2개 이상이면 5만원 꽃다발도 가능 (2026-12-28 사용자 요청)", () => {
    const two = (quantities: Record<string, number>): Selection => ({ quantities, chocolates: {}, date: "2026-12-24", time: "15:00" });
    assert.equal(getMinPriceConflict(two({ [b50.id]: 2 })), null);
    assert.equal(getMinPriceConflict(two({ [b50.id]: 1, [b60.id]: 1 })), null);
    assert.match(getMinPriceConflict(two({ [b50.id]: 1 }))!, /2개 이상/);
    // 초콜릿은 개수에 안 셈
    assert.match(getMinPriceConflict({ ...two({ [b50.id]: 1 }), chocolates: { "happyhippo-1": 3 } })!, /2개 이상/);
    const req2 = request(b50, "2026-12-24");
    const doubled = { ...req2, items: [{ ...req2.items[0], quantity: 2 }], deliveries: [req2.deliveries[0], { ...req2.deliveries[0], unitNo: 2 }], totalQuantity: 2, totalPrice: 100000 };
    assert.equal(validateReservationRequest(doubled, now, submittedAt).ok, true);
  });

  it("서버 검사도 거절 (손님이 화면을 우회해도)", () => {
    const blocked = validateReservationRequest(request(b50, "2026-12-24"), now, submittedAt);
    assert.equal(blocked.ok, false);
    if (!blocked.ok) assert.match(blocked.message, /졸업시즌/);
    assert.equal(validateReservationRequest(request(b60, "2026-12-24"), now, submittedAt).ok, true);
    assert.equal(validateReservationRequest(request(b50, "2026-12-22"), now, submittedAt).ok, true);
  });
});

describe("졸업토퍼 무료 증정 (lib/graduationTopper)", () => {
  it("12/23~2/26 받는 예약만 남기고, 학교 이름은 40자까지", () => {
    const withTopper = (date: string, school: unknown) => ({ ...request(b60, date), graduationTopper: { school } }) as ReservationRequest;
    const kept = validateReservationRequest(withTopper("2026-12-24", " 전북대학교 "), now, submittedAt);
    assert.ok(kept.ok);
    if (kept.ok) {
      assert.deepEqual(kept.request.graduationTopper, { school: "전북대학교" });
      assert.equal(describeColor(kept.request), "알아서 · 🎓 졸업토퍼 1개 · 학교: 전북대학교");
    }
    const outside = validateReservationRequest(withTopper("2026-12-22", "전북대학교"), now, submittedAt);
    assert.ok(outside.ok);
    if (outside.ok) assert.equal(outside.request.graduationTopper, undefined);
    const long = validateReservationRequest(withTopper("2027-02-26", "가".repeat(60)), now, submittedAt);
    if (long.ok) assert.equal(long.request.graduationTopper?.school.length, 40);
    assert.equal(describeGraduationTopper({ items: [], graduationTopper: undefined }), null);
  });

  it("체크칸은 2/26까지 보이고, 토퍼 개수는 꽃다발·꽃바구니·인형꽃다발만 셈", () => {
    assert.equal(isGraduationTopperOffered(now), true);
    assert.equal(isGraduationTopperOffered(toNowInTimeZone(new Date("2027-02-27T10:00+09:00"))), false);
    assert.equal(
      countGraduationToppers([
        { category: "bouquet", quantity: 2 },
        { category: "orchid", quantity: 1 },
        { category: "doll", quantity: 1 },
      ]),
      3,
    );
    assert.equal(graduationTopperPeriodText(), "12/23~2/26");
  });
});
