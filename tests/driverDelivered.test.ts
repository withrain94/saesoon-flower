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

describe("인재개발원 10시 배송 완료 문자 — 기사님이 배송하면 안 보냄", () => {
  it("기사님 수락이면 10시 문자 없음, 기사님 없으면 그대로", async () => {
    const { planAutoSms } = await import("@/lib/autoSms");
    const base = {
      id: "11111111-1111-1111-1111-111111111111",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z",
      status: "confirmed",
      reminderSentAt: null,
      request: {
        date: "2026-12-04",
        time: "08:00",
        forEvent: true,
        receiveMethod: "pickup",
        ordererName: "홍길동",
        ordererPhone: "010-1111-2222",
        items: [{ category: "bouquet", price: 60000, quantity: 1 }],
        deliveries: [{ category: "bouquet", recipientName: "김철수", recipientPhone: "010-3333-4444", address: "" }],
      },
    } as unknown as Parameters<typeof planAutoSms>[0];
    const has = (r: typeof base) => planAutoSms(r).some((p) => p.kind === "instituteOrdererDone");
    assert.equal(has(base), true);
    const withDriver = { ...base, request: { ...base.request, courier: { requestedAt: "x", cost: null, answer: "accepted" } } } as typeof base;
    assert.equal(has(withDriver), false);
  });
});
