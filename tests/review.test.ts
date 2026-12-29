import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getDueAutoSms, type AutoSmsReservation } from "@/lib/autoSms";
import { buildReview, canWriteReview, maskReviewerName, ratingStars, toPublicReview, wantsReviewSms } from "@/lib/review";
import type { ReservationRequest, ReservationStatus } from "@/types/reservation";

const now = new Date("2026-12-31T12:00:00+09:00");

function reservation(status: ReservationStatus, date: string, extra: Partial<ReservationRequest> = {}): AutoSmsReservation {
  const request = {
    items: [{ productId: "bouquet-60000", category: "bouquet", price: 60000, quantity: 1 }],
    deliveries: [],
    chocolates: [],
    date,
    time: "15:00",
    ordererName: "김래인",
    ordererPhone: "010-1111-2222",
    receiveMethod: "pickup",
    paymentMethod: "bank",
    ...extra,
  } as unknown as ReservationRequest;
  return {
    id: "5d7bbc7e-1111-2222-3333-444455556666",
    createdAt: "2026-12-28T10:00:00+09:00",
    updatedAt: "2026-12-31T00:00:00+09:00",
    status,
    request,
    reminderSentAt: null,
  };
}

describe("손님 후기 (2026-12-30 사용자 요청)", () => {
  it("전달 완료 예약에만, 한 번", () => {
    assert.equal(canWriteReview(reservation("delivered", "2026-12-30")), true);
    for (const status of ["received", "confirmed", "made", "canceled"] as const) {
      assert.equal(canWriteReview(reservation(status, "2026-12-30")), false, status);
    }
    const written = reservation("delivered", "2026-12-30", { review: { rating: 5, text: "예뻐요!!", createdAt: now.toISOString() } });
    assert.equal(canWriteReview(written), false);
  });

  it("별점 1~5, 글 5~500자", () => {
    assert.deepEqual(buildReview({ rating: 0, text: "좋아요 좋아요" }, now), { ok: false, error: "rating" });
    assert.deepEqual(buildReview({ rating: 6, text: "좋아요 좋아요" }, now), { ok: false, error: "rating" });
    assert.deepEqual(buildReview({ rating: 5, text: " 좋아 " }, now), { ok: false, error: "tooShort" });
    assert.deepEqual(buildReview({ rating: 5, text: "가".repeat(501) }, now), { ok: false, error: "tooLong" });
    const ok = buildReview({ rating: "4", text: "  너무 예뻤어요\r\n\r\n\r\n감사합니다  " }, now);
    assert.ok(ok.ok);
    assert.equal(ok.review.rating, 4);
    assert.equal(ok.review.text, "너무 예뻤어요\n\n감사합니다");
    assert.equal(ok.review.shownAt, null);
  });

  it("첫 화면에는 관리자가 고른 것만, 이름은 가림", () => {
    assert.equal(maskReviewerName("김래인"), "김○○");
    assert.equal(maskReviewerName("John"), "J○○");
    assert.equal(ratingStars(4), "★★★★☆");
    const hidden = reservation("delivered", "2026-12-30", { review: { rating: 5, text: "예뻐요!!", createdAt: now.toISOString() } });
    assert.equal(toPublicReview(hidden), null);
    const shown = reservation("delivered", "2026-12-30", {
      review: { rating: 5, text: "예뻐요!!", createdAt: now.toISOString(), shownAt: now.toISOString() },
    });
    const view = toPublicReview(shown)!;
    assert.equal(view.name, "김○○");
    assert.equal(view.text, "예뻐요!!");
    assert.ok(!JSON.stringify(view).includes("010"), "연락처가 들어가면 안 됨");
    assert.ok(!JSON.stringify(view).includes("김래인"));
  });

  it("후기 부탁 문자 — 받는 날 다음 날 10시~21시, 전달 완료·후기 전·네이버 아님", () => {
    const due = (r: AutoSmsReservation, iso: string) =>
      getDueAutoSms(r, new Date(iso)).filter((sms) => sms.kind === "reviewRequest");
    const r = reservation("delivered", "2026-12-30");
    assert.equal(due(r, "2026-12-31T09:50:00+09:00").length, 0);
    const sms = due(r, "2026-12-31T10:00:00+09:00");
    assert.equal(sms.length, 1);
    assert.equal(sms[0].phoneNumber, "+821011112222");
    assert.match(sms[0].text, /\/check/);
    assert.equal(due(r, "2026-12-31T21:00:00+09:00").length, 0);
    // 아직 전달 완료가 아니면(자동 처리 전) 안 보냄
    assert.equal(due(reservation("made", "2026-12-30"), "2026-12-31T12:00:00+09:00").length, 0);
    // 기능 생기기 전 받은 예약, 네이버 예약, 이미 후기 쓴 예약은 안 보냄
    assert.equal(wantsReviewSms(reservation("delivered", "2026-12-29")), false);
    assert.equal(
      wantsReviewSms(reservation("delivered", "2026-12-30", { naver: { bookingNumber: "1", paidAmount: 1, paymentLabel: "", requestNote: "" } })),
      false,
    );
    assert.equal(
      wantsReviewSms(reservation("delivered", "2026-12-30", { review: { rating: 5, text: "예뻐요!!", createdAt: now.toISOString() } })),
      false,
    );
  });
});
