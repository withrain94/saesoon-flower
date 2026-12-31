import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { specialEvents } from "@/data/events";
import { closedDates, noSameDayDates } from "@/data/reservationOptions";
import { addDaysToKey } from "@/lib/date";
import { isSlotBookable, toNowInTimeZone } from "@/lib/time";

/** 한국 시각으로 "지금" 만들기 */
const at = (iso: string) => toNowInTimeZone(new Date(`${iso}+09:00`));

describe("예약 가능한 시간 (lib/time)", () => {
  it("같은 날은 받는 시간 3시간 전까지만 (2026-12-20 사용자 요청, 그전 2시간)", () => {
    assert.equal(isSlotBookable("15:00", "2026-11-10", at("2026-11-10T11:59")), true);
    assert.equal(isSlotBookable("15:00", "2026-11-10", at("2026-11-10T12:01")), false);
  });

  it("당일 예약 불가 날짜는 당일에 막힘, 전체 마감이 아니면 전날엔 가능 (2026-12-23 사용자 요청)", () => {
    for (const dateKey of noSameDayDates) {
      assert.equal(isSlotBookable("19:00", dateKey, at(`${dateKey}T09:30`)), false, dateKey);
      assert.equal(isSlotBookable("19:00", dateKey, at(`${addDaysToKey(dateKey, -1)}T16:00`)), !closedDates.includes(dateKey), dateKey);
    }
    assert.ok(noSameDayDates.includes("2026-12-30") && noSameDayDates.includes("2027-01-07"));
    // 목록에 없는 날은 당일도 3시간 전까지 가능 (예전 기간 12/24~2/20 풀림)
    assert.equal(isSlotBookable("19:00", "2026-12-29", at("2026-12-29T09:30")), true);
    assert.equal(isSlotBookable("19:00", "2027-01-08", at("2027-01-08T09:30")), true);
    assert.equal(isSlotBookable("19:00", "2027-01-07", at("2027-01-07T09:30")), false);
  });

  it("공휴일(빨간날)은 토·일처럼 낮 12시까지 막힘 (2026-12-23 사용자 요청)", () => {
    // 12/31(목) 오후 5시 넘으면 1/1(금, 신정)은 12시까지 막히고 13시부터
    const evening = at("2026-12-31T17:30");
    assert.equal(isSlotBookable("12:00", "2027-01-01", evening), false);
    assert.equal(isSlotBookable("13:00", "2027-01-01", evening), true);
    // 공휴일 아침(9시~12시 전)에도 그날 12시까지는 막힘
    assert.equal(isSlotBookable("12:00", "2027-01-01", at("2027-01-01T08:00")), false);
    // 12/24(목)는 공휴일이 아니어도 토·일 규칙 (사용자 요청) — 12/23 오후 5시 넘으면 12시까지 막힘
    assert.equal(isSlotBookable("12:00", "2026-12-24", at("2026-12-23T17:30")), false);
    assert.equal(isSlotBookable("13:00", "2026-12-24", at("2026-12-23T17:30")), true);
    // 평일은 그대로 9시까지만
    assert.equal(isSlotBookable("10:00", "2027-01-05", at("2027-01-04T17:30")), true);
  });

  it("오늘부터 6주(42일) 뒤까지만 고를 수 있음 (토스페이먼츠 정책)", () => {
    const today = at("2026-11-25T10:00");
    assert.equal(isSlotBookable("15:00", "2027-01-06", today), true);
    assert.equal(isSlotBookable("15:00", "2027-01-07", today), false);
  });

  it("지난 날짜는 고를 수 없음", () => {
    assert.equal(isSlotBookable("15:00", "2026-11-09", at("2026-11-10T09:00")), false);
  });

  it("오후 5시가 지나면 다음날 오전 9시까지는 막히고 10시부터 가능", () => {
    const evening = at("2026-11-10T17:30");
    assert.equal(isSlotBookable("09:00", "2026-11-11", evening), false);
    assert.equal(isSlotBookable("10:00", "2026-11-11", evening), true);
  });

  it("토·일 예약은 전날 오후 5시가 되면 낮 12시까지(포함) 막히고 오후 1시부터 가능", () => {
    // 2026-11-27 금 17시 → 11/28 토
    const friday = at("2026-11-27T17:00");
    assert.equal(isSlotBookable("12:00", "2026-11-28", friday), false);
    assert.equal(isSlotBookable("13:00", "2026-11-28", friday), true);
    // 토 17시 → 일요일도 같음, 토 오전 11시에 보면 같은 날 12시까지 막힘
    assert.equal(isSlotBookable("10:00", "2026-11-29", at("2026-11-28T17:30")), false);
    assert.equal(isSlotBookable("13:00", "2026-11-29", at("2026-11-28T17:30")), true);
    // 일 17시 → 월요일은 평일 규칙(9시까지)
    assert.equal(isSlotBookable("10:00", "2026-11-30", at("2026-11-29T17:30")), true);
    // 금 오후 5시 전이면 토 오전도 가능
    assert.equal(isSlotBookable("08:00", "2026-11-28", at("2026-11-27T16:59")), true);
  });

  it("하루 전체 마감하는 날(12/5)은 전날 오후 5시부터 모든 시간 불가", () => {
    assert.equal(isSlotBookable("18:00", "2026-12-05", at("2026-12-04T16:59")), true);
    assert.equal(isSlotBookable("18:00", "2026-12-05", at("2026-12-04T17:00")), false);
    assert.equal(isSlotBookable("19:00", "2026-12-05", at("2026-12-05T09:00")), false);
    assert.equal(isSlotBookable("13:00", "2026-12-06", at("2026-12-04T17:00")), true);
  });

  it("오후 5시 전에는 다음날 이른 시간도 가능", () => {
    const afternoon = at("2026-11-10T16:30");
    assert.equal(isSlotBookable("08:00", "2026-11-11", afternoon), true);
  });

  it("특별한 날은 그 날 정해진 시간만 (승진식·수료식 오전 8시)", () => {
    const event = specialEvents[0];
    const week = at("2026-09-30T10:00");
    assert.deepEqual(event.slots, ["08:00"]);
    assert.equal(isSlotBookable("08:00", event.date, week), true);
    assert.equal(isSlotBookable("09:00", event.date, week), false);
    assert.equal(isSlotBookable("14:00", event.date, week), false);
  });

  it("특별한 날은 전날 오후 5시에 마감", () => {
    const event = specialEvents.find((candidate) => candidate.date === "2026-10-23");
    assert.ok(event);
    assert.equal(isSlotBookable("08:00", event.date, at("2026-10-22T16:59")), true);
    assert.equal(isSlotBookable("08:00", event.date, at("2026-10-22T17:00")), false);
  });
});

describe("지금 바로 마감한 날 (closedDates)", () => {
  it("12/11~12/13은 시간대 전부 불가, 12/14는 가능", () => {
    const morning = at("2026-12-11T09:00");
    for (const d of ["2026-12-11", "2026-12-12", "2026-12-13"]) {
      assert.equal(isSlotBookable("15:00", d, morning), false);
    }
    assert.equal(isSlotBookable("15:00", "2026-12-14", morning), true);
  });
});
