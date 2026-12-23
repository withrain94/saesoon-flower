import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseDraft, parseOrdererMemory, withBookableSchedule } from "@/lib/reservationDraft";

const now = { dateKey: "2026-12-23", minutes: 10 * 60 };
const base = {
  v: 1,
  savedOn: "2026-12-23",
  selection: { quantities: { "bouquet-80000": 1 }, chocolates: { "happyhippo-1": 2 }, date: "2026-12-28", time: "15:00" },
  unitDetails: {},
  orderer: { name: "홍길동", phone: "010-1234-5678" },
  receiveMethod: "pickup",
  forEvent: null,
  graduationTopper: false,
};
const raw = (patch: object = {}) => JSON.stringify({ ...base, ...patch });

describe("작성하던 예약 이어서 하기 (lib/reservationDraft)", () => {
  it("담은 꽃·날짜·예약자를 그대로 읽음", () => {
    const draft = parseDraft(raw(), now);
    assert.ok(draft);
    assert.deepEqual(draft.selection.quantities, { "bouquet-80000": 1 });
    assert.equal(draft.selection.date, "2026-12-28");
    assert.equal(draft.orderer.name, "홍길동");
  });

  it("3일 지나면·망가졌으면·꽃이 없으면 버림", () => {
    assert.equal(parseDraft(raw({ savedOn: "2026-12-19" }), now), null);
    assert.ok(parseDraft(raw({ savedOn: "2026-12-20" }), now));
    assert.equal(parseDraft("{망가짐", now), null);
    assert.equal(parseDraft(raw({ selection: { quantities: { "없는-상품": 1 }, chocolates: {} } }), now), null);
  });

  it("없어진 상품·이상한 수량은 빼고, 지난 날짜는 비움", () => {
    const draft = parseDraft(raw({ selection: { quantities: { "bouquet-80000": 2, "없는-상품": 1, "bouquet-60000": -1 }, chocolates: {}, date: "2026-12-20", time: "15:00" } }), now);
    assert.ok(draft);
    assert.deepEqual(draft.selection.quantities, { "bouquet-80000": 2 });
    const schedule = withBookableSchedule(draft, now);
    assert.equal(schedule.date, null);
    assert.equal(schedule.time, null);
  });

  it("지난 예약자 정보는 성함·연락처 둘 다 있을 때만", () => {
    assert.deepEqual(parseOrdererMemory(JSON.stringify({ name: " 홍길동 ", phone: "010-1234-5678" })), { name: "홍길동", phone: "010-1234-5678" });
    assert.equal(parseOrdererMemory(JSON.stringify({ name: "홍길동", phone: "" })), null);
    assert.equal(parseOrdererMemory(null), null);
  });
});
