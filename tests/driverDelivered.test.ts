import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildDriverDeliveredSmsText } from "@/lib/ordererSms";

describe("기사님 배송 완료 문자", () => {
  it("이름·정확한 날짜·사진 보기 링크", () => {
    const text = buildDriverDeliveredSmsText({ ordererName: " 홍길동 ", date: "2026-12-30" }, "abc");
    assert.equal(
      text,
      "안녕하세요 새순입니다. 홍길동님, 12/30 예약하신 꽃이 배송 완료되었습니다. 배송 완료 사진 보내드립니다.\n사진 크게 보기: https://saesoon-flower.vercel.app/photo/abc\n감사합니다.",
    );
  });
  it("이름이 비면 이름 없이", () => {
    assert.ok(buildDriverDeliveredSmsText({ ordererName: "", date: "2027-01-05" }, "x").startsWith("안녕하세요 새순입니다. 1/5 예약하신"));
  });
});
