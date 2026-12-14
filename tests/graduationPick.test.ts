import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getGraduationPick } from "@/lib/graduationPick";

const at = (dateKey: string) => ({ dateKey, minutes: 9 * 60 });

describe("졸업 추천 상품 (2026-12-15 사용자 요청 — 12/18~2/26 꽃다발·인형꽃다발 탭 맨 위)", () => {
  it("기간 안이면 꽃다발·인형꽃다발 탭에서만 보임", () => {
    assert.equal(getGraduationPick("bouquet", at("2026-12-18"))?.id, "doll-trio-graduation");
    assert.equal(getGraduationPick("doll", at("2027-02-26"))?.id, "doll-trio-graduation");
    assert.equal(getGraduationPick("basket", at("2026-12-20")), null);
    assert.equal(getGraduationPick("orchid", at("2026-12-20")), null);
  });

  it("12/17까지·2/27부터는 표시 없음 (인재개발원 승진식 안내와 안 겹치게)", () => {
    assert.equal(getGraduationPick("bouquet", at("2026-12-17")), null);
    assert.equal(getGraduationPick("bouquet", at("2027-02-27")), null);
    assert.equal(getGraduationPick("bouquet", null), null);
  });
});
