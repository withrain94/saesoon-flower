import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { shouldAutoDeliver, statusAfterCompletionPhoto } from "@/lib/autoStatus";
import type { CancelRequest, ReservationRequest, ReservationStatus } from "@/types/reservation";

function reservation(status: ReservationStatus, date: string, cancelRequest: CancelRequest | null = null) {
  return { status, cancelRequest, request: { date } as ReservationRequest };
}

describe("완성 사진 올리면 제작 완료", () => {
  it("입금·결제 확인 → 제작 완료", () => {
    assert.equal(statusAfterCompletionPhoto("confirmed", 1), "made");
    // 꽃이 여러 개면 사진 장수와 상관없이 그대로 — 관리자가 [전부 완성] 버튼으로 (2026-12-21)
    assert.equal(statusAfterCompletionPhoto("confirmed", 4), null);
    assert.equal(statusAfterCompletionPhoto("confirmed", 13), null);
  });
  it("접수(입금 전)·제작 완료·전달 완료·취소는 그대로", () => {
    for (const status of ["received", "made", "delivered", "canceled"] as const) {
      assert.equal(statusAfterCompletionPhoto(status, 1), null, status);
    }
  });
});

describe("받는 날 다음 날 전달 완료 (2026-12-30 사용자 요청)", () => {
  it("11/20 받는 예약은 11/21부터 (받는 날 당일엔 아직)", () => {
    assert.equal(shouldAutoDeliver(reservation("made", "2026-11-20"), "2026-11-20"), false);
    assert.equal(shouldAutoDeliver(reservation("made", "2026-11-20"), "2026-11-21"), true);
    assert.equal(shouldAutoDeliver(reservation("confirmed", "2026-11-20"), "2026-12-05"), true);
  });
  it("달이 바뀌어도 다음 날 (11/30 → 12/1)", () => {
    assert.equal(shouldAutoDeliver(reservation("made", "2026-11-30"), "2026-11-30"), false);
    assert.equal(shouldAutoDeliver(reservation("made", "2026-11-30"), "2026-12-01"), true);
  });
  it("받는 날짜를 바꾼 예약은 바뀐 날짜 다음 날 (12/30 → 1/5로 옮김)", () => {
    assert.equal(shouldAutoDeliver(reservation("confirmed", "2027-01-05"), "2026-12-31"), false);
    assert.equal(shouldAutoDeliver(reservation("confirmed", "2027-01-05"), "2027-01-06"), true);
  });
  it("접수(입금 전)·전달 완료·취소는 바꾸지 않음", () => {
    for (const status of ["received", "delivered", "canceled"] as const) {
      assert.equal(shouldAutoDeliver(reservation(status, "2026-11-01"), "2026-11-27"), false, status);
    }
  });
  it("손님 취소 요청 중이면 바꾸지 않음", () => {
    const cancel = { requestedAt: "2026-11-19T10:00:00+09:00" } as unknown as CancelRequest;
    assert.equal(shouldAutoDeliver(reservation("confirmed", "2026-11-01", cancel), "2026-11-27"), false);
  });
});
