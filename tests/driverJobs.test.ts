import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildDriverJobs, formatDriverPhone, normalizeDriverPhone } from "@/lib/driverJobs";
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
    assert.deepEqual(buildDriverJobs(list, "2026-12-29").map((job) => job.receipt), ["AAAAAAAA", "BBBBBBBB"]);
  });
  it("가격 없이 품목·몇 시까지·특이사항·연락처·주소, 같은 받는 분은 한 곳으로", () => {
    const [job] = buildDriverJobs([reservation("aaaaaaaa", "2026-12-30", "15:00")], "2026-12-29");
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
    const [job] = buildDriverJobs([r], "2026-12-29");
    assert.deepEqual(job.stops[0].messages, ["리본 · 보낸이 / 축하합니다"]);
    const [plain] = buildDriverJobs([reservation("aaaaaaaa", "2026-12-30", "15:00")], "2026-12-29");
    assert.deepEqual(plain.stops[0].messages, []);
  });
  it("기사님 번호 정리", () => {
    assert.equal(normalizeDriverPhone("010-1234-5678"), "01012345678");
    assert.equal(normalizeDriverPhone("+82 10 1234 5678"), "01012345678");
    assert.equal(normalizeDriverPhone("1234"), null);
    assert.equal(formatDriverPhone("01012345678"), "010-1234-5678");
  });
});
