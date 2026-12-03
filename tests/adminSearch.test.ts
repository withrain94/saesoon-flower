import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { matchesSearch, parseSearchQuery, searchReservations } from "@/lib/adminSearch";
import type { StoredReservation } from "@/types/reservation";

const make = (id: string, date: string, ordererName: string, ordererPhone: string, recipientName = "", adminMemo = "") =>
  ({
    id,
    adminMemo,
    request: {
      date,
      time: "10:00",
      ordererName,
      ordererPhone,
      documentCompany: "",
      cashReceiptNumber: "",
      cardPayerContact: "",
      paypalEmail: "",
      orchidDelivery: null,
      deliveries: [
        { recipientName, recipientPhone: "010-9999-8888", recipientAddress: "전주시 기지로 77", topperSender: "총무과 일동", topperCourse: "", memo: "", ribbonLeft: "", ribbonRight: "", blackboard: "" },
      ],
    },
  }) as unknown as StoredReservation;

describe("관리자 예약 검색 (lib/adminSearch)", () => {
  const a = make("a1b2c3d4-0000-4000-8000-000000000000", "2026-12-03", "김영란", "010-1234-5678", "기명수", "네이버 결제");
  const b = make("ffee0011-0000-4000-8000-000000000000", "2026-12-05", "이 지영", "01050257320");

  it("이름(띄어쓰기 무시)·받는 분·메모·토퍼·배송지", () => {
    assert.ok(matchesSearch(a, "김영란"));
    assert.ok(matchesSearch(b, "이지영"));
    assert.ok(matchesSearch(a, "기명수"));
    assert.ok(matchesSearch(a, "네이버"));
    assert.ok(matchesSearch(a, "총무과"));
    assert.ok(matchesSearch(a, "기지로"));
    assert.ok(!matchesSearch(a, "박주열"));
  });
  it("연락처는 하이픈 상관없이, 뒷자리만도", () => {
    assert.ok(matchesSearch(a, "01012345678"));
    assert.ok(matchesSearch(a, "5678"));
    assert.ok(matchesSearch(b, "5025-7320"));
    assert.ok(matchesSearch(b, "9999 8888"));
  });
  it("접수번호(앞 8자리, 대소문자 무시) — 접수번호 뒤쪽 id는 안 찾음", () => {
    assert.ok(matchesSearch(a, "A1B2C3D4"));
    assert.ok(!matchesSearch(a, "000000000000"));
  });
  it("빈 검색어는 아무것도 아님, 결과는 받는 날 최근 것이 위", () => {
    assert.equal(parseSearchQuery("  김  "), "김");
    assert.equal(parseSearchQuery(undefined), "");
    assert.ok(!matchesSearch(a, " "));
    assert.deepEqual(searchReservations([a, b], "010").map((r) => r.request.date), ["2026-12-05", "2026-12-03"]);
  });
});
