import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  countItems,
  itemFilterTabs,
  parseItemFilter,
  parseReceiveFilter,
  receiveFilterTabs,
  receiveOf,
  sortMadeLast,
} from "@/lib/adminItemFilter";
import type { StoredReservation } from "@/types/reservation";

const reservation = (items: [StoredReservation["request"]["items"][number]["category"], number][]) =>
  ({ request: { items: items.map(([category, quantity]) => ({ productId: `${category}-1`, category, price: 1, quantity })) } }) as unknown as StoredReservation;

describe("관리자 품목 고르기 (lib/adminItemFilter)", () => {
  it("주소 값 읽기 — 모르는 값은 전체", () => {
    assert.equal(parseItemFilter("basket"), "basket");
    assert.equal(parseItemFilter("xyz"), null);
    assert.equal(parseItemFilter(undefined), null);
  });
  it("종류별 상품 개수·탭(꽃바구니·꽃다발은 늘, 나머지는 있을 때만)", () => {
    const list = [reservation([["basket", 2], ["bouquet", 1]]), reservation([["bouquet", 3]])];
    assert.equal(countItems(list[0], "basket"), 2);
    assert.equal(countItems(list[1], "basket"), 0);
    assert.deepEqual(
      itemFilterTabs(list).map((tab) => [tab.id, tab.count]),
      [["basket", 1], ["bouquet", 2]],
    );
  });
  it("품목 고르면 제작 전이 위, 제작 완료·전달 완료·취소는 아래 (순서는 유지)", () => {
    const r = (id: string, status: string) => ({ id, status }) as unknown as StoredReservation;
    const list = [r("a", "made"), r("b", "confirmed"), r("c", "delivered"), r("d", "received"), r("e", "canceled")];
    assert.deepEqual(sortMadeLast(list).map((x) => x.id), ["b", "d", "a", "c", "e"]);
  });
  it("받는 방법 고르기 — 픽업·배송 따로, 예전 예약(받는 방법 없음)은 픽업", () => {
    const r = (receiveMethod?: string) => ({ request: { items: [], receiveMethod } }) as unknown as StoredReservation;
    assert.equal(parseReceiveFilter("delivery"), "delivery");
    assert.equal(parseReceiveFilter("pickup"), "pickup");
    assert.equal(parseReceiveFilter("x"), null);
    assert.equal(receiveOf(r()), "pickup");
    assert.equal(receiveOf(r("delivery")), "delivery");
    assert.deepEqual(
      receiveFilterTabs([r("pickup"), r("delivery"), r(), r("delivery")]).map((tab) => [tab.id, tab.count]),
      [["pickup", 2], ["delivery", 2]],
    );
  });
});
