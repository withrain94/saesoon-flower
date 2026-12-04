import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { isAutoCancelTarget } from "@/lib/autoCancel";
import { applyPostpaidInput, needsPostpaidFollowUp, outstandingAmount, postpaidMark } from "@/lib/postpaid";
import type { StoredReservation } from "@/types/reservation";

const now = new Date("2026-12-04T12:00+09:00");
const input = { paidAmount: 2000, invoiceAmount: 60000, invoiceEmail: "a@b.co.kr", invoiceIssued: true, settled: false };

describe("기업 후불 (lib/postpaid)", () => {
  it("미수금 = 합계 − 받은 금액, 다 받음이면 0", () => {
    const applied = applyPostpaidInput(undefined, input, 62000, now);
    assert.ok("billing" in applied);
    const request = { totalPrice: 62000, postpaid: applied.billing };
    assert.equal(outstandingAmount(request), 60000);
    assert.equal(postpaidMark(request), "[후불·미수 60,000원]");
    assert.equal(applied.billing.invoiceIssuedAt, now.toISOString());
    const settled = applyPostpaidInput(applied.billing, { ...input, settled: true }, 62000, new Date("2026-12-20T10:00+09:00"));
    assert.ok("billing" in settled);
    assert.equal(outstandingAmount({ totalPrice: 62000, postpaid: settled.billing }), 0);
    // 발행 시각은 처음 체크한 때 그대로
    assert.equal(settled.billing.invoiceIssuedAt, now.toISOString());
    assert.equal(postpaidMark({ totalPrice: 62000, postpaid: settled.billing }), "[후불 정산 완료]");
    assert.equal(needsPostpaidFollowUp({ status: "confirmed", request: { totalPrice: 62000, postpaid: settled.billing } } as StoredReservation), false);
  });
  it("잘못된 값은 거절", () => {
    assert.ok("error" in applyPostpaidInput(undefined, { ...input, paidAmount: 70000 }, 62000, now));
    assert.ok("error" in applyPostpaidInput(undefined, { ...input, invoiceEmail: "메일" }, 62000, now));
  });
  it("후불 예약은 입금 전이어도 자동 취소 안 함", () => {
    const base = {
      status: "received",
      createdAt: "2026-12-04T11:57+09:00",
      adminMemo: "",
      cancelRequest: null,
      request: { paymentMethod: "bank", tossPayment: false, date: "2026-12-07", time: "08:00" },
    } as unknown as StoredReservation;
    assert.equal(isAutoCancelTarget(base), true);
    const postpaid = { ...base, request: { ...base.request, postpaid: { paidAmount: 0, invoiceAmount: 0, invoiceEmail: "", invoiceIssuedAt: null, settledAt: null } } };
    assert.equal(isAutoCancelTarget(postpaid as StoredReservation), false);
  });
});
