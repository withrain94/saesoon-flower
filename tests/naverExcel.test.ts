import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { compareNaverExcel, groupNaverExcelRows, parseNaverWhen, type SiteNaverReservation } from "@/lib/naverExcel";

// 가짜 데이터 — 칸 이름은 2026-11-30 받은 네이버 "예약자 관리" 엑셀과 같음
const row = (bookingNumber: string, when: string, option: string, extra: Record<string, string> = {}) => ({
  예약번호: bookingNumber,
  상태: "확정",
  예약자: "홍*동",
  이용일시: when,
  "가격분류 및 옵션": option,
  실결제금액: "60000",
  예약취소일시: "",
  ...extra,
});
const site = (id: string, bookingNumber: string, date: string, time: string, status: SiteNaverReservation["status"] = "confirmed") => ({
  id,
  bookingNumber,
  status,
  date,
  time,
  ordererName: "홍길동",
});

describe("네이버 엑셀로 빠짐·중복 확인 (lib/naverExcel)", () => {
  it("이용일시 글자 → 날짜·시간 (오전·오후·12시)", () => {
    assert.deepEqual(parseNaverWhen("26. 12. 4.(금) 오전 8:00"), { date: "2026-12-04", time: "08:00" });
    assert.deepEqual(parseNaverWhen("26. 12. 3.(목) 오후 5:00"), { date: "2026-12-03", time: "17:00" });
    assert.deepEqual(parseNaverWhen("26. 1. 9.(금) 오후 12:00"), { date: "2026-01-09", time: "12:00" });
    assert.deepEqual(parseNaverWhen("26. 1. 9.(금) 오전 12:30"), { date: "2026-01-09", time: "00:30" });
    assert.deepEqual(parseNaverWhen(""), { date: "", time: "" });
  });

  it("같은 예약번호 줄(쇼핑백 등 옵션)은 한 예약으로 묶음, 취소 표시", () => {
    const grouped = groupNaverExcelRows([
      row("1001", "26. 12. 4.(금) 오전 8:00", "TOP2)꽃다발다운 꽃다발"),
      row("1001", "26. 12. 4.(금) 오전 8:00", "쇼핑백", { 실결제금액: "62000" }),
      row("1002", "26. 12. 4.(금) 오전 9:00", "[부담없이]작지만 예쁜꽃으로", { 상태: "취소" }),
      row("", "", ""),
    ]);
    assert.equal(grouped.length, 2);
    assert.deepEqual(grouped[0].options, ["TOP2)꽃다발다운 꽃다발", "쇼핑백"]);
    assert.equal(grouped[0].paidAmount, 62000);
    assert.equal(grouped[1].canceled, true);
  });

  it("빠짐·중복·네이버 취소·시간 다름·여기에만·맞음", () => {
    const excel = groupNaverExcelRows([
      row("1", "26. 12. 4.(금) 오전 8:00", "a"), // 맞음
      row("2", "26. 12. 4.(금) 오전 8:00", "a"), // 빠짐
      row("3", "26. 12. 4.(금) 오전 8:00", "a"), // 중복
      row("4", "26. 12. 4.(금) 오전 8:00", "a", { 상태: "취소" }), // 네이버 취소 + 여기 진행 중
      row("5", "26. 12. 4.(금) 오전 10:00", "a"), // 시간 다름
      row("6", "26. 12. 4.(금) 오전 8:00", "a", { 상태: "취소" }), // 네이버 취소 + 안 넣음
      row("7", "26. 12. 5.(토) 오후 1:00", "a", { 상태: "취소" }), // 둘 다 취소 → 맞음
    ]);
    const check = compareNaverExcel(excel, [
      site("s1", "1", "2026-12-04", "08:00"),
      site("s3a", "3", "2026-12-04", "08:00"),
      site("s3b", "3", "2026-12-04", "08:00"),
      site("s4", "4", "2026-12-04", "08:00"),
      site("s5", "5", "2026-12-04", "08:00"),
      site("s7", "7", "2026-12-05", "13:00", "canceled"),
      site("s8", "8", "2026-12-05", "11:00"), // 같은 기간인데 엑셀에 없음
      site("s9", "9", "2026-12-20", "11:00"), // 기간 밖 → 안 셈
      site("s10a", "10", "2026-12-20", "11:00"), // 엑셀에 없는 번호도 두 번이면 중복
      site("s10b", "10", "2026-12-20", "11:00"),
    ]);
    assert.deepEqual(check.range, { from: "2026-12-04", to: "2026-12-05" });
    assert.deepEqual(check.missing.map((b) => b.bookingNumber), ["2"]);
    assert.deepEqual(check.duplicated.map((d) => [d.bookingNumber, d.site.length]), [["3", 2], ["10", 2]]);
    assert.deepEqual(check.canceledOnNaver.map((c) => c.site.id), ["s4"]);
    assert.deepEqual(check.changed.map((c) => c.site.id), ["s5"]);
    assert.deepEqual(check.siteOnly.map((s) => s.id), ["s8"]);
    assert.equal(check.matchedCount, 2);
    assert.equal(check.canceledNotEntered, 1);
  });
});
