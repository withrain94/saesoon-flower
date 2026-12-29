import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allProducts } from "@/data/products";
import {
  autoCancelMemoLine,
  formatDeadline,
  isAutoCancelTarget,
  paymentDeadline,
  paymentReminderWindow,
  shouldAutoCancel,
} from "@/lib/autoCancel";
import { findPaidTwin, getDueAutoSms, paymentRequestSmsText, skipsForDuplicate, type AutoSmsReservation } from "@/lib/autoSms";
import type { ReservationRequest, ReservationStatus, TossPaymentRecord } from "@/types/reservation";

const bouquet = allProducts.find((product) => product.category === "bouquet")!;

function reservation({
  date,
  time,
  createdAt,
  status = "received",
  paymentMethod = "bank",
  adminMemo = "",
  extra = {},
}: {
  date: string;
  time: string;
  createdAt: string;
  status?: ReservationStatus;
  paymentMethod?: ReservationRequest["paymentMethod"];
  adminMemo?: string;
  extra?: Partial<ReservationRequest>;
}): AutoSmsReservation {
  const request = {
    items: [{ productId: bouquet.id, category: bouquet.category, price: bouquet.price, quantity: 1 }],
    deliveries: [],
    chocolates: [],
    totalQuantity: 1,
    totalPrice: 62000,
    date,
    time,
    ordererName: "홍길동",
    ordererPhone: "010-1111-2222",
    color: "auto",
    colorOther: "",
    receiveMethod: "pickup",
    forEvent: false,
    orchidDelivery: null,
    paymentMethod,
    cardKind: "keyin",
    tossPayment: false,
    paypalEmail: "",
    paypalAmount: 0,
    cashReceiptType: "none",
    cashReceiptNumber: "",
    cardPayer: "same",
    cardPayerContact: "",
    documents: [],
    documentCompany: "",
    documentBusinessNumber: "",
    submittedAt: createdAt,
    privacyAgreed: true,
    locale: "ko",
    ...extra,
  } as ReservationRequest;
  return { id: "5d7bbc7e-1111-2222-3333-444455556666", createdAt, updatedAt: createdAt, status, request, reminderSentAt: null, adminMemo };
}

const kst = (iso: string) => new Date(`${iso}+09:00`);
const deadlineOf = (r: AutoSmsReservation) => formatDeadline(paymentDeadline(r));

describe("입금 안 된 계좌이체 자동 취소 (lib/autoCancel)", () => {
  it("기본 — 접수 후 24시간, 안내는 3시간 전", () => {
    const r = reservation({ date: "2026-12-09", time: "14:00", createdAt: "2026-12-07T14:00:00+09:00" });
    assert.equal(deadlineOf(r), "12/8 오후 2시");
    assert.deepEqual(paymentReminderWindow(r).from, kst("2026-12-08T11:00:00"));
    assert.equal(shouldAutoCancel(r, kst("2026-12-08T13:59:00")), false);
    assert.equal(shouldAutoCancel(r, kst("2026-12-08T14:00:00")), true);
  });

  it("받는 시간이 가까우면 받는 시간 3시간 전 (당일 예약은 바로 안내)", () => {
    const r = reservation({ date: "2026-12-07", time: "15:00", createdAt: "2026-12-07T09:00:00+09:00" });
    assert.equal(deadlineOf(r), "12/7 낮 12시");
    assert.deepEqual(paymentReminderWindow(r).from, kst("2026-12-07T09:00:00"));
  });

  it("기한이 밤~아침 10시 전이면 아침 10시로", () => {
    const r = reservation({ date: "2026-12-10", time: "15:00", createdAt: "2026-12-07T01:00:00+09:00" });
    assert.equal(deadlineOf(r), "12/8 오전 10시");
    assert.deepEqual(paymentReminderWindow(r).from, kst("2026-12-08T07:00:00"));
  });

  it("다음날 오후 1시 예약을 전날 오후 4시에 — 받는 시간 3시간 전(오전 10시)", () => {
    const r = reservation({ date: "2026-12-08", time: "13:00", createdAt: "2026-12-07T16:00:00+09:00" });
    assert.equal(deadlineOf(r), "12/8 오전 10시");
  });

  it("다음날 오전 10시 예약을 밤 10시 반에 — 아침 10시는 너무 늦어 전날 밤(접수 1시간 뒤)", () => {
    const r = reservation({ date: "2026-12-08", time: "10:00", createdAt: "2026-12-07T22:30:00+09:00" });
    assert.equal(deadlineOf(r), "12/7 오후 11시 30분");
  });

  it("대상 아님 — 카드(키인)·PayPal·네이버·매장 예약·취소 요청·입금 확인·기능 켜기 전 접수", () => {
    const base = { date: "2026-12-09", time: "14:00", createdAt: "2026-12-07T14:00:00+09:00" };
    assert.equal(isAutoCancelTarget(reservation(base)), true);
    assert.equal(isAutoCancelTarget(reservation({ ...base, paymentMethod: "card" })), false);
    assert.equal(isAutoCancelTarget(reservation({ ...base, paymentMethod: "paypal" })), false);
    assert.equal(
      isAutoCancelTarget(reservation({ ...base, extra: { naver: { bookingNumber: "1", paidAmount: 0, paymentLabel: "", requestNote: "" } } })),
      false,
    );
    assert.equal(isAutoCancelTarget(reservation({ ...base, adminMemo: "📞 매장 예약 (관리자가 넣음)" })), false);
    assert.equal(
      isAutoCancelTarget({ ...reservation(base), cancelRequest: { requestedAt: "", paid: true, refundBank: "", refundAccount: "", refundHolder: "" } }),
      false,
    );
    assert.equal(isAutoCancelTarget(reservation({ ...base, status: "confirmed" })), false);
    assert.equal(isAutoCancelTarget(reservation({ ...base, createdAt: "2026-11-29T14:00:00+09:00" })), false);
  });

  it("문자 — 기한 3시간 전 입금 안내(계좌·금액), 취소 뒤 자동 취소 안내", () => {
    const r = reservation({ date: "2026-12-09", time: "14:00", createdAt: "2026-12-07T14:00:00+09:00" });
    assert.deepEqual(getDueAutoSms(r, kst("2026-12-08T10:50:00")).map((sms) => sms.kind), []);
    const reminder = getDueAutoSms(r, kst("2026-12-08T11:00:00"));
    assert.deepEqual(reminder.map((sms) => sms.kind), ["paymentReminder"]);
    assert.match(reminder[0].text, /12\/9 오후 2시 예약\(접수번호 5D7BBC7E\) 입금이 아직 확인되지 않았어요\. 12\/8 오후 2시까지/);
    assert.match(reminder[0].text, /입금 계좌: 농협 302-0690-4409-61 김래인\n금액: 62,000원/);

    const canceled = { ...r, status: "canceled" as const, adminMemo: autoCancelMemoLine(r), updatedAt: "2026-12-08T14:00:00+09:00" };
    const notice = getDueAutoSms(canceled, kst("2026-12-08T14:10:00"));
    assert.deepEqual(notice.map((sms) => sms.kind), ["canceled"]);
    assert.match(notice[0].text, /입금 기한\(12\/8 오후 2시\)까지 입금이 확인되지 않아 자동 취소되었습니다/);
    // 매장이 직접 취소한 건 예전 취소 문구
    const manual = { ...canceled, adminMemo: "" };
    assert.match(getDueAutoSms(manual, kst("2026-12-08T14:10:00"))[0].text, /취소가 완료되었습니다/);
  });
});

describe("토스 온라인 결제 예약 (2026-12-26 라이브 키를 켜며)", () => {
  const base = { date: "2026-12-30", time: "14:00", createdAt: "2026-12-26T15:00:00+09:00" };
  const record = (status: TossPaymentRecord["status"], virtual = true): TossPaymentRecord => ({
    orderId: "5d7bbc7e-1234-4abc-8def-0123456789ab_a1",
    paymentKey: status === "READY" ? null : "pk",
    status,
    method: virtual ? "가상계좌" : "카드",
    amount: 62000,
    approvedAt: status === "DONE" ? "2026-12-26T15:10:00+09:00" : null,
    virtualAccount: virtual && status !== "READY" ? { bankCode: "11", accountNumber: "79012345678901", dueDate: "2026-12-27T14:00:00" } : null,
    cashReceipt: null,
    receiptUrl: null,
    canceledAt: null,
    updatedAt: "2026-12-26T15:00:00+09:00",
  });

  it("가상계좌·개인카드 모두 같은 기한 규칙으로 자동 취소 대상, 결제됐으면(금액 다름 등) 대상 아님", () => {
    assert.equal(isAutoCancelTarget(reservation({ ...base, extra: { tossPayment: true } })), true);
    assert.equal(isAutoCancelTarget(reservation({ ...base, paymentMethod: "card", extra: { tossPayment: true, cardKind: "online" } })), true);
    assert.equal(isAutoCancelTarget({ ...reservation({ ...base, extra: { tossPayment: true } }), payment: record("DONE") }), false);
  });

  it("전용 계좌가 있으면 그 계좌(매장 계좌 아님), 결제창을 닫았으면 예약 조회에서 결제 안내", () => {
    const waiting = { ...reservation({ ...base, extra: { tossPayment: true } }), payment: record("WAITING_FOR_DEPOSIT") };
    const sms = getDueAutoSms(waiting, kst("2026-12-26T16:00:00"));
    assert.deepEqual(sms.map((item) => item.kind), ["paymentRequest"]);
    assert.match(sms[0].text, /입금이 아직 확인되지 않았어요\. 12\/27 오후 2시까지/);
    assert.match(sms[0].text, /79012345678901 \(이 예약 전용 계좌\)/);
    assert.match(sms[0].text, /자동으로 확인돼요/);
    assert.doesNotMatch(sms[0].text, /302-0690-4409-61/);

    const closedCard = {
      ...reservation({ ...base, paymentMethod: "card", extra: { tossPayment: true, cardKind: "online" } }),
      payment: record("READY", false),
    };
    const card = getDueAutoSms(closedCard, kst("2026-12-26T16:00:00"))[0].text;
    assert.match(card, /결제가 아직 확인되지 않았어요/);
    assert.match(card, /\[카드 결제하기\]/);
    assert.match(card, /\/check/);
    assert.match(paymentRequestSmsText({ ...closedCard, adminMemo: "" }, kst("2026-12-26T16:00:00")), /카드 결제하기/);

    const canceled = { ...closedCard, status: "canceled" as const, adminMemo: autoCancelMemoLine(closedCard), updatedAt: "2026-12-27T15:00:00+09:00" };
    assert.match(getDueAutoSms(canceled, kst("2026-12-27T15:10:00"))[0].text, /결제 기한\(12\/27 오후 3시\)까지 결제가 확인되지 않아/);
  });
});

describe("관리자 입금 요청 문자 문구 (paymentRequestSmsText)", () => {
  it("자동 취소 대상이고 기한 전이면 기한 안내, 매장 예약·기한 지남이면 기한 없는 입금 부탁", () => {
    const r = reservation({ date: "2026-12-08", time: "14:00", createdAt: "2026-12-05T14:00:00+09:00" });
    const before = paymentRequestSmsText(r, kst("2026-12-05T15:00:00"));
    assert.match(before, /자동 취소됩니다/);
    assert.match(before, /62,000원/);
    const after = paymentRequestSmsText(r, kst("2026-12-07T15:00:00"));
    assert.match(after, /입금 부탁드립니다/);
    assert.doesNotMatch(after, /자동 취소/);
    const store = paymentRequestSmsText({ ...r, adminMemo: "📞 매장 예약" }, kst("2026-12-05T15:00:00"));
    assert.match(store, /입금 부탁드립니다/);
    assert.match(store, /접수번호 5D7BBC7E/);
  });
});

describe("접수 1시간 뒤 입금 요청 문자 (2026-12-15 사용자 요청)", () => {
  it("접수 1시간 뒤 입금 전이면 입금 요청, 기한 3시간 전에 기한 안내 한 번 더", () => {
    const r = reservation({ date: "2026-12-20", time: "14:00", createdAt: "2026-12-16T15:00:00+09:00" });
    assert.deepEqual(getDueAutoSms(r, kst("2026-12-16T15:50:00")).map((sms) => sms.kind), []);
    const due = getDueAutoSms(r, kst("2026-12-16T16:00:00"));
    assert.deepEqual(due.map((sms) => sms.kind), ["paymentRequest"]);
    assert.match(due[0].text, /입금이 아직 확인되지 않았어요\. 12\/17 오후 3시까지/);
    assert.match(due[0].text, /입금 계좌: 농협 302-0690-4409-61 김래인/);
    assert.deepEqual(getDueAutoSms(r, kst("2026-12-17T12:00:00")).map((sms) => sms.kind), ["paymentReminder"]);
  });

  it("입금 확인·카드 결제면 안 보냄", () => {
    const base = { date: "2026-12-20", time: "14:00", createdAt: "2026-12-16T15:00:00+09:00" };
    const at = kst("2026-12-16T16:10:00");
    assert.ok(!getDueAutoSms(reservation({ ...base, status: "confirmed" }), at).some((sms) => sms.kind === "paymentRequest"));
    assert.deepEqual(getDueAutoSms(reservation({ ...base, paymentMethod: "card" }), at), []);
  });

  it("기한이 짧아 기한 안내가 먼저 나가는 예약은 입금 요청을 따로 안 보냄", () => {
    // 오늘 오후 6시 예약을 낮 12시에 — 기한 오후 3시, 기한 안내는 접수하자마자
    const r = reservation({ date: "2026-12-16", time: "18:00", createdAt: "2026-12-16T12:00:00+09:00" });
    const kinds = [kst("2026-12-16T12:00:00"), kst("2026-12-16T13:00:00")].flatMap((now) => getDueAutoSms(r, now).map((sms) => sms.kind));
    assert.ok(!kinds.includes("paymentRequest"));
  });

  it("기능 전에 접수된 예약은 안 보냄", () => {
    const r = reservation({ date: "2026-12-20", time: "14:00", createdAt: "2026-12-14T22:00:00+09:00" });
    assert.deepEqual(getDueAutoSms(r, kst("2026-12-15T09:00:00")), []);
  });
});

describe("중복 접수 — 같은 예약자·같은 날 입금된 예약이 있으면 입금 요청 안 보냄 (2026-12-15)", () => {
  const base = { date: "2026-12-18", time: "08:00", createdAt: "2026-12-15T10:44:00+09:00" };
  const unpaid = reservation(base);
  const paid = { ...reservation({ ...base, status: "confirmed" }), id: "a64cfbd4-0000-0000-0000-000000000000" };

  it("같은 연락처(하이픈 달라도)·같은 날 입금 확인 예약을 찾음", () => {
    const twin = { ...paid, request: { ...paid.request, ordererPhone: "01011112222" } };
    assert.equal(findPaidTwin(unpaid, [unpaid, twin])?.id, twin.id);
  });

  it("다른 날·다른 번호·입금 전·자기 자신은 아님", () => {
    assert.equal(findPaidTwin(unpaid, [unpaid]), null);
    assert.equal(findPaidTwin(unpaid, [{ ...paid, request: { ...paid.request, date: "2026-12-19" } }]), null);
    assert.equal(findPaidTwin(unpaid, [{ ...paid, request: { ...paid.request, ordererPhone: "010-9999-2222" } }]), null);
    assert.equal(findPaidTwin(unpaid, [{ ...paid, status: "received" as const }]), null);
  });

  it("건너뛰는 문자 — 입금 요청·기한 안내·자동 취소 안내만 (매장이 직접 한 취소 문자는 그대로)", () => {
    assert.equal(skipsForDuplicate(unpaid, { kind: "paymentRequest" }), true);
    assert.equal(skipsForDuplicate(unpaid, { kind: "paymentReminder" }), true);
    assert.equal(skipsForDuplicate(unpaid, { kind: "pickupPhoto" }), false);
    const auto = { ...unpaid, status: "canceled" as const, adminMemo: autoCancelMemoLine(unpaid) };
    assert.equal(skipsForDuplicate(auto, { kind: "canceled" }), true);
    assert.equal(skipsForDuplicate({ ...auto, adminMemo: "" }, { kind: "canceled" }), false);
  });
});

describe("매장 결제 (2026-12-30 사용자 요청) — 계좌이체처럼 기한 지나면 자동 취소", () => {
  const base = { date: "2027-01-09", time: "14:00", createdAt: "2027-01-07T14:00:00+09:00" };
  const store = reservation({ ...base, paymentMethod: "card", extra: { cardKind: "store" } });
  it("자동 취소 대상 (키인은 아님)", () => {
    assert.equal(isAutoCancelTarget(store), true);
    assert.equal(isAutoCancelTarget(reservation({ ...base, paymentMethod: "card", extra: { cardKind: "keyin" } })), false);
    assert.equal(deadlineOf(store), deadlineOf(reservation(base)));
  });
  it("결제 요청 문자는 매장 주소 + '결제', 자동 취소 문자도 '결제 기한'", () => {
    const sms = getDueAutoSms(store, new Date("2027-01-07T15:10:00+09:00")).find((item) => item.kind === "paymentRequest")!;
    assert.match(sms.text, /결제가 아직 확인되지 않았어요/);
    assert.match(sms.text, /매장에 오셔서 카드 단말기로 결제해 주세요/);
    assert.doesNotMatch(sms.text, /입금 계좌/);
    const canceled = { ...store, status: "canceled" as const, adminMemo: autoCancelMemoLine(store), updatedAt: "2027-01-08T14:00:00+09:00" };
    assert.match(getDueAutoSms(canceled, new Date("2027-01-08T14:05:00+09:00"))[0].text, /결제 기한\(.+\)까지 결제가 확인되지 않아/);
  });
});
