import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildDriverJobs, buildDriverReadySms, buildDriverSettlementDays, buildDriverRequestSms, canSendDriverReadySms, formatDriverPhone, normalizeDriverPhone } from "@/lib/driverJobs";
import { isCourierRequested } from "@/lib/courierSettlement";
import type { StoredReservation } from "@/types/reservation";

const delivery = (name: string, phone: string, address: string, productId = "basket-100000", price = 100000) => ({
  productId,
  category: productId.split("-")[0],
  price,
  unitNo: 1,
  recipientName: name,
  recipientPhone: phone,
  recipientAddress: address,
  topperSender: "",
  topperCourse: "",
  messageType: "none",
  memo: "",
  ribbonLeft: "",
  ribbonRight: "",
  blackboard: "",
  blackboardPreset: "",
});

const reservation = (id: string, date: string, time: string, extra: Record<string, unknown> = {}, status = "confirmed") =>
  ({
    id: `${id}-0000-0000-0000-000000000000`,
    status,
    createdAt: "2026-12-01T00:00:00Z",
    request: {
      items: [{ productId: "basket-100000", category: "basket", price: 100000, quantity: 2 }],
      deliveries: [delivery("김받음", "010-1111-2222", "전주시 덕진구 1"), delivery("김받음", "01011112222", "전주시 덕진구 1")],
      chocolates: [],
      date,
      time,
      ordererName: "이보냄",
      ordererPhone: "010-3333-4444",
      receiveMethod: "delivery",
      courier: { requestedAt: "2026-12-29T00:00:00Z", cost: 15000, note: "경비실 말고 직접" },
      totalPrice: 200000,
      ...extra,
    },
  }) as unknown as StoredReservation;

describe("기사님 화면 목록 (lib/driverJobs)", () => {
  it("기사님께 부탁 + 배송 + 취소 아님 + 오늘 이후만, 날짜·시간 순", () => {
    const list = [
      reservation("bbbbbbbb", "2026-12-31", "10:00"),
      reservation("aaaaaaaa", "2026-12-30", "15:00"),
      reservation("cccccccc", "2026-12-28", "10:00"), // 지난 날
      reservation("dddddddd", "2026-12-30", "09:00", {}, "canceled"),
      reservation("eeeeeeee", "2026-12-30", "09:00", { courier: undefined }), // 부탁 안 함
      reservation("ffffffff", "2026-12-30", "08:00", { receiveMethod: "pickup" }),
    ];
    assert.deepEqual(buildDriverJobs(list, "2026-12-29", "default").map((job) => job.receipt), ["AAAAAAAA", "BBBBBBBB"]);
  });
  it("기사님마다 본인에게 부탁한 배송만 — driverId 없는 예전 기록은 기본 기사님", () => {
    const list = [
      reservation("aaaaaaaa", "2026-12-30", "09:00"),
      reservation("bbbbbbbb", "2026-12-30", "10:00", { courier: { requestedAt: "2026-12-29T00:00:00Z", cost: null, driverId: "second" } }),
    ];
    assert.deepEqual(buildDriverJobs(list, "2026-12-29", "default").map((job) => job.receipt), ["AAAAAAAA"]);
    assert.deepEqual(buildDriverJobs(list, "2026-12-29", "second").map((job) => job.receipt), ["BBBBBBBB"]);
  });
  it("가격 없이 품목·몇 시까지·특이사항·연락처·주소, 같은 받는 분은 한 곳으로", () => {
    const [job] = buildDriverJobs([reservation("aaaaaaaa", "2026-12-30", "15:00")], "2026-12-29", "default");
    assert.equal(job.until, "오후 3:00까지");
    assert.equal(job.note, "경비실 말고 직접");
    assert.equal(job.ordererPhone, "010-3333-4444");
    assert.equal(job.stops.length, 1);
    assert.deepEqual(job.stops[0].items, ["꽃바구니 ×2"]);
    assert.equal(job.stops[0].address, "전주시 덕진구 1");
    assert.ok(!/만원|100000|200000|원/.test(JSON.stringify(job)), "가격·금액이 보이면 안 됨");
  });
  it("메시지 — 받는 분마다, 메시지 없음은 빼고 같은 문구는 한 번", () => {
    const ribbon = { ...delivery("김받음", "010-1111-2222", "전주시 덕진구 1"), messageType: "ribbon", ribbonLeft: "보낸이", ribbonRight: "축하합니다" };
    const r = reservation("aaaaaaaa", "2026-12-30", "15:00", { deliveries: [ribbon, ribbon] });
    const [job] = buildDriverJobs([r], "2026-12-29", "default");
    assert.deepEqual(job.stops[0].messages, ["리본 · 보낸이 / 축하합니다"]);
    const [plain] = buildDriverJobs([reservation("aaaaaaaa", "2026-12-30", "15:00")], "2026-12-29", "default");
    assert.deepEqual(plain.stops[0].messages, []);
  });
  it("수락·거절 — 답 전·수락은 보이고 거절은 목록·정산에서 빠짐", () => {
    const courier = (answer?: string) => ({ courier: { requestedAt: "2026-12-29T00:00:00Z", cost: 15000, ...(answer ? { answer } : {}) } });
    const list = [
      reservation("aaaaaaaa", "2026-12-30", "09:00", courier()),
      reservation("bbbbbbbb", "2026-12-30", "10:00", courier("accepted")),
      reservation("cccccccc", "2026-12-30", "11:00", courier("declined")),
    ];
    assert.deepEqual(buildDriverJobs(list, "2026-12-29", "default").map((job) => [job.receipt, job.answer]), [["AAAAAAAA", "waiting"], ["BBBBBBBB", "accepted"]]);
    assert.deepEqual(list.map((r) => isCourierRequested(r.request)), [true, true, false]);
  });
  it("새 요청 문자 — 날짜·시간·품목·배송지·주소, 가격·손님 연락처 없음", () => {
    const [job] = buildDriverJobs([reservation("aaaaaaaa", "2026-12-30", "15:00")], "2026-12-29", "default");
    const text = buildDriverRequestSms(job, "https://example.com/driver");
    assert.ok(text.includes("12월 30일(수) 오후 3:00까지"));
    assert.ok(text.includes("품목: 꽃바구니 ×2"));
    assert.ok(text.includes("배송지: 전주시 덕진구 1"));
    assert.ok(text.includes("https://example.com/driver"));
    assert.ok(!/원|010-/.test(text), "가격·연락처가 들어가면 안 됨");
  });
  it("제작 완료 문자: 제작 완료된 배송을 수락한 기사님에게만", () => {
    const courier = { requestedAt: "2026-12-29T00:00:00Z", cost: 15000, answer: "accepted" };
    const r = reservation("aaaaaaaa", "2026-12-30", "15:00", { courier }, "made");
    assert.equal(canSendDriverReadySms(r.status, r.request), true);
    for (const status of ["received", "confirmed", "delivered", "canceled"] as const) {
      assert.equal(canSendDriverReadySms(status, r.request), false);
    }
    assert.equal(canSendDriverReadySms("made", { ...r.request, receiveMethod: "pickup" }), false);
    assert.equal(canSendDriverReadySms("made", { ...r.request, courier: undefined }), false);
    for (const answer of [undefined, "declined"] as const) {
      assert.equal(canSendDriverReadySms("made", { ...r.request, courier: { ...r.request.courier!, answer } }), false);
    }
    const [job] = buildDriverJobs([r], "2026-12-29", "default");
    const text = buildDriverReadySms(job, "https://example.com/driver");
    assert.match(text, /제작이 끝났어요/);
    assert.match(text, /오후 3:00까지 · AAAAAAAA/);
    assert.match(text, /전주시 덕진구 1/);
    assert.ok(text.includes("https://example.com/driver"));
    assert.doesNotMatch(text, /100,?000|010-|김받음|이보냄/);
  });
  it("지난 배송 정산 여부 — 날짜별, 금액 없이, 이 기사님만, 거절·오늘 이후·31일 전·12월 시범은 빼고", () => {
    const c = (extra = {}) => ({ courier: { requestedAt: "2027-01-20T00:00:00Z", cost: 15000, ...extra } });
    const list = [
      reservation("aaaaaaaa", "2027-01-30", "09:00", c({ paidAt: "2027-01-31T00:00:00Z" })),
      reservation("bbbbbbbb", "2027-01-30", "10:00", c()),
      reservation("cccccccc", "2027-01-29", "10:00", c({ paidAt: "2027-01-31T00:00:00Z" })),
      reservation("dddddddd", "2027-01-28", "10:00", c()),
      reservation("eeeeeeee", "2027-01-28", "11:00", c({ answer: "declined" })),
      reservation("ffffffff", "2027-01-28", "12:00", c({ driverId: "second" })),
      reservation("gggggggg", "2027-02-01", "10:00", c()),
      reservation("hhhhhhhh", "2026-12-30", "10:00", c()),
    ];
    const days = buildDriverSettlementDays(list, "2027-02-01", "default");
    assert.deepEqual(days.map((d) => [d.dateKey, d.count, d.state]), [
      ["2027-01-30", 2, "partial"],
      ["2027-01-29", 1, "done"],
      ["2027-01-28", 1, "waiting"],
    ]);
    assert.deepEqual(buildDriverSettlementDays(list, "2027-02-01", "second").map((d) => d.dateKey), ["2027-01-28"]);
    assert.deepEqual(buildDriverSettlementDays(list, "2027-01-01", "default"), [], "12월 시범 배송은 안 보임");
    assert.ok(!/15000|원/.test(JSON.stringify(days)), "금액이 들어가면 안 됨");
  });
  it("기사님 번호 정리", () => {
    assert.equal(normalizeDriverPhone("010-1234-5678"), "01012345678");
    assert.equal(normalizeDriverPhone("+82 10 1234 5678"), "01012345678");
    assert.equal(normalizeDriverPhone("1234"), null);
    assert.equal(formatDriverPhone("01012345678"), "010-1234-5678");
  });
});

describe("기사님 배송 확인 문자 (전날 저녁·3시간 전)", async () => {
  const { dueDriverReminders } = await import("@/lib/driverJobs");
  const job = (time: string, extra: Record<string, unknown> = {}, status = "confirmed") =>
    ({
      status,
      request: { date: "2027-01-05", time, receiveMethod: "delivery", courier: { requestedAt: "r", cost: null, answer: "accepted", ...extra } },
    }) as unknown as Parameters<typeof dueDriverReminders>[0];
  const at = (text: string) => new Date(`${text}+09:00`);
  it("전날 18시~23시, 받는 시간 3시간 전부터", () => {
    assert.deepEqual(dueDriverReminders(job("14:00"), at("2027-01-04T17:50")), []);
    assert.deepEqual(dueDriverReminders(job("14:00"), at("2027-01-04T18:00")), ["eve"]);
    assert.deepEqual(dueDriverReminders(job("14:00"), at("2027-01-05T10:50")), []);
    assert.deepEqual(dueDriverReminders(job("14:00"), at("2027-01-05T11:00")), ["before3h"]);
    assert.deepEqual(dueDriverReminders(job("14:00"), at("2027-01-05T14:00")), []);
  });
  it("아침 배송은 7시부터", () => {
    assert.deepEqual(dueDriverReminders(job("08:00"), at("2027-01-05T05:00")), []);
    assert.deepEqual(dueDriverReminders(job("08:00"), at("2027-01-05T07:00")), ["before3h"]);
  });
  it("수락 전·배송 완료 사진 올라옴·전달 완료·취소면 안 보냄", () => {
    const now = at("2027-01-05T11:30");
    assert.deepEqual(dueDriverReminders(job("14:00", { answer: undefined }), now), []);
    assert.deepEqual(dueDriverReminders(job("14:00", { deliveredSmsAt: "x" }), now), []);
    assert.deepEqual(dueDriverReminders(job("14:00", {}, "delivered"), now), []);
    assert.deepEqual(dueDriverReminders(job("14:00", {}, "canceled"), now), []);
  });
});
