import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { describeRecipient, fullRecipientAddress, isEmptyRecipient } from "@/lib/units";

describe("상세주소 칸 (2027-01-01) — 저장은 주소 + 상세주소 한 줄", () => {
  it("주소 뒤에 상세주소를 띄어 붙임, 비면 주소만", () => {
    assert.equal(fullRecipientAddress({ address: "전북 전주시 덕진구 기지로 77 (장동) ", addressDetail: " 101동 202호" }), "전북 전주시 덕진구 기지로 77 (장동) 101동 202호");
    assert.equal(fullRecipientAddress({ address: "기지로 77", addressDetail: "" }), "기지로 77");
    assert.equal(fullRecipientAddress({ address: "기지로 77" }), "기지로 77", "예전 작성 중 기록(상세주소 없음)");
    assert.equal(fullRecipientAddress({ address: "", addressDetail: "3층" }), "3층");
  });
  it("받는 분 설명·빈 칸 판단도 상세주소를 봄", () => {
    const recipient = { name: "김받음", phone: "010-1234-5678", address: "기지로 77", addressDetail: "101호" };
    assert.equal(describeRecipient(recipient, undefined, true), "김받음 · 010-1234-5678 · 기지로 77 101호");
    assert.equal(isEmptyRecipient({ name: "", phone: "", address: "", addressDetail: "101호" }), false);
  });
});
