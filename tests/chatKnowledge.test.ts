import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildChatKnowledge, buildChatToday, CHAT_RULES } from "@/lib/chatKnowledge";

describe("상담봇 매장 정보 (2027-01-01)", () => {
  it("상품·금액·배송·연락처가 들어가고 함수 글자가 섞이지 않음", () => {
    const text = buildChatKnowledge();
    for (const part of ["꽃다발", "꽃바구니", "80,000원", "010-5954-3963", "무료배송", "새순이 부담", "[취소·환불]", "[자주 묻는 질문]"]) {
      assert.ok(text.includes(part), part);
    }
    assert.ok(!text.includes("=>"), "문구 함수를 부르지 않고 넣은 곳이 있음");
    assert.ok(!text.includes("undefined"));
    assert.ok(CHAT_RULES.includes("개인정보"));
  });
  it("오늘 정보 — 한국 날짜·지난 마감일은 빠짐", () => {
    const text = buildChatToday({ dateKey: "2027-01-05", minutes: 14 * 60 });
    assert.ok(text.includes("1월 5일"));
    assert.ok(text.includes("14:00"));
    assert.ok(!text.includes("1월 4일(월)"), "지난 날짜는 빠짐");
  });
});
