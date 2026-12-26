import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { allProducts } from "@/data/products";
import { autoSmsText, getDueAutoSms, refundDeadlineKey, withMorePhotosNote, type AutoSmsReservation } from "@/lib/autoSms";
import type { ReservationRequest, ReservationStatus } from "@/types/reservation";

const bouquet = allProducts.find((product) => product.category === "bouquet")!;
const id = "5d7bbc7e-1111-2222-3333-444455556666";
const ORDERER = "+821011112222";
const RECIPIENT = "+821033334444";

function reservation({
  date = "2026-11-20",
  time = "15:00",
  receiveMethod = "pickup",
  forEvent = false,
  status = "confirmed",
  recipientName = "김받음",
  recipientPhone = "010-3333-4444",
  ordererPhone = "010-1111-2222",
  reminderSentAt = null,
  createdAt = "2026-11-18T10:00:00+09:00",
  updatedAt = createdAt,
}: {
  date?: string;
  time?: string;
  receiveMethod?: ReservationRequest["receiveMethod"];
  forEvent?: boolean;
  status?: ReservationStatus;
  recipientName?: string;
  recipientPhone?: string;
  ordererPhone?: string;
  reminderSentAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
} = {}): AutoSmsReservation {
  const request: ReservationRequest = {
    items: [{ productId: bouquet.id, category: bouquet.category, price: bouquet.price, quantity: 1 }],
    deliveries: [
      {
        productId: bouquet.id,
        category: bouquet.category,
        price: bouquet.price,
        unitNo: 1,
        recipientName,
        recipientPhone,
        recipientAddress: receiveMethod === "delivery" ? "전주시 어딘가" : "",
        topperSender: "",
        topperCourse: "",
        messageType: "none",
        memo: "",
        ribbonLeft: "",
        ribbonRight: "",
        blackboard: "",
        blackboardPreset: "",
      },
    ],
    chocolates: [],
    totalQuantity: 1,
    totalPrice: bouquet.price,
    date,
    time,
    ordererName: "홍길동",
    ordererPhone,
    color: "auto",
    colorOther: "",
    receiveMethod,
    forEvent,
    orchidDelivery: null,
    paymentMethod: "bank",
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
  };
  return { id, createdAt, updatedAt, status, request, reminderSentAt };
}

const at = (iso: string) => new Date(iso);
/** 입금 확인 문자는 기능을 켠 뒤 확인된 예약 모두에 계획되므로(보냄 기록으로 한 번만) 다른 문자 검사에서는 뺌 */
const dueOf = (r: AutoSmsReservation, now: Date) => getDueAutoSms(r, now).filter((sms) => sms.kind !== "paymentConfirmed");
const kinds = (r: AutoSmsReservation, iso: string) => dueOf(r, at(iso)).map((sms) => `${sms.kind}:${sms.phoneNumber}`);

describe("자동 문자 (lib/autoSms)", () => {
  it("픽업 오후 3시 — 4시간 전(11시)부터 예약 시간 전까지, 사진 문자", () => {
    const r = reservation();
    assert.deepEqual(kinds(r, "2026-11-20T10:50+09:00"), []);
    assert.deepEqual(kinds(r, "2026-11-20T11:00+09:00"), [`pickupPhoto:${ORDERER}`]);
    assert.equal(dueOf(r, at("2026-11-20T11:00+09:00"))[0].withPhoto, true);
    assert.deepEqual(kinds(r, "2026-11-20T15:00+09:00"), []);
  });

  it("픽업 오전 10시 — 전날 오후 5시, 밤에도 보냄 (2026-12-04 밤 제한 없앰)", () => {
    const r = reservation({ time: "10:00" });
    assert.deepEqual(kinds(r, "2026-11-19T16:50+09:00"), []);
    assert.deepEqual(kinds(r, "2026-11-19T17:00+09:00"), [`pickupPhoto:${ORDERER}`]);
    assert.deepEqual(kinds(r, "2026-11-19T23:30+09:00"), [`pickupPhoto:${ORDERER}`]);
    assert.deepEqual(kinds(r, "2026-11-20T00:30+09:00"), [`pickupPhoto:${ORDERER}`]);
    assert.deepEqual(kinds(r, "2026-11-20T08:00+09:00"), [`pickupPhoto:${ORDERER}`]);
  });

  it("입금 전·직접 문자 보낸 예약·해외 번호는 안 보냄", () => {
    assert.deepEqual(kinds(reservation({ status: "received" }), "2026-11-20T13:00+09:00"), []);
    assert.deepEqual(kinds(reservation({ reminderSentAt: "2026-11-20T12:00+09:00" }), "2026-11-20T13:00+09:00"), []);
    assert.deepEqual(kinds(reservation({ ordererPhone: "+1 555-123-4567" }), "2026-11-20T13:00+09:00"), []);
  });

  it("인재개발원 승진식(12/4 금) — 전날 20시 받는 분·예약자 사진, 당일 8시 받는 분, 10시 배송 완료", () => {
    const r = reservation({ date: "2026-12-04", time: "08:00", forEvent: true });
    assert.deepEqual(kinds(r, "2026-12-03T19:50+09:00"), []);
    assert.deepEqual(kinds(r, "2026-12-03T20:00+09:00"), [`instituteOrdererPhoto:${ORDERER}`, `instituteRecipientEve:${RECIPIENT}`]);
    assert.deepEqual(kinds(r, "2026-12-04T08:00+09:00"), [`instituteRecipientDay:${RECIPIENT}`]);
    const done = dueOf(r, at("2026-12-04T10:00+09:00"));
    assert.deepEqual(done.map((sms) => sms.kind), ["instituteOrdererDone"]);
    assert.match(done[0].text, /즐거운 주말/);
    const eve = dueOf(r, at("2026-12-03T20:00+09:00")).find((sms) => sms.kind === "instituteRecipientEve")!.text;
    assert.match(eve, /승진을 축하드립니다\. 홍길동님이 보내신 꽃이 12\/4 아침 8시 인재개발원 수료식장 앞으로/);
    // 사진 문자도 "내일" 대신 날짜 (밤에 밀려 아침에 나가도 맞게)
    assert.match(dueOf(r, at("2026-12-04T00:30+09:00")).find((sms) => sms.kind === "instituteOrdererPhoto")!.text, /사진 보내드립니다\. 12\/4 잘 배송하겠습니다\./);
  });

  it("인재개발원 당일 받는 분 안내는 예약 시간이 7시·9시여도 아침 8시에", () => {
    for (const time of ["07:00", "09:00"]) {
      const r = reservation({ date: "2026-12-04", time, forEvent: true });
      assert.deepEqual(kinds(r, "2026-12-04T07:00+09:00").filter((k) => k.startsWith("instituteRecipientDay")), []);
      assert.deepEqual(kinds(r, "2026-12-04T08:00+09:00").filter((k) => k.startsWith("instituteRecipientDay")), [`instituteRecipientDay:${RECIPIENT}`]);
      assert.deepEqual(kinds(r, "2026-12-04T09:00+09:00").filter((k) => k.startsWith("instituteRecipientDay")), []);
      // 문자 속 시각도 아침 8시
      const eve = dueOf(r, at("2026-12-03T20:00+09:00")).find((sms) => sms.kind === "instituteRecipientEve")!;
      assert.match(eve.text, /12\/4 아침 8시 인재개발원/);
      assert.match(eve.text, new RegExp(`${r.request.ordererName}님이 보내신 꽃이 12/4`));
      const day = dueOf(r, at("2026-12-04T08:00+09:00")).find((sms) => sms.kind === "instituteRecipientDay")!;
      assert.match(day.text, /12\/4 아침 8시 인재개발원/);
    }
  });

  it("장기과정 수료식은 '수료를 축하드립니다', 행사 꽃 아니면 일반 픽업 규칙", () => {
    const r = reservation({ date: "2026-11-27", time: "08:00", forEvent: true });
    assert.match(dueOf(r, at("2026-11-26T20:00+09:00")).find((sms) => sms.kind === "instituteRecipientEve")!.text, /수료를 축하드립니다/);
    const normal = reservation({ date: "2026-11-27", time: "08:00", forEvent: false });
    assert.deepEqual(kinds(normal, "2026-11-26T19:00+09:00"), [`pickupPhoto:${ORDERER}`]);
  });

  it("받는 분(예약자 본인 아님) 연락처가 없으면 예약자에게 매장 번호로 남겨 달라고", () => {
    const r = reservation({ date: "2026-12-04", time: "08:00", forEvent: true, recipientPhone: "" });
    const due = dueOf(r, at("2026-11-18T10:10+09:00"));
    assert.deepEqual(due.map((sms) => `${sms.kind}:${sms.phoneNumber}`), [`recipientPhoneMissing:${ORDERER}`]);
    assert.match(due[0].text, /김받음님.*010-5954-3963/);
    // 받는 분이 예약자 본인이면 안 보냄
    const self = reservation({ date: "2026-12-04", time: "08:00", forEvent: true, recipientPhone: "", recipientName: "홍길동" });
    assert.deepEqual(kinds(self, "2026-11-18T10:10+09:00"), []);
  });

  it("일반 배송 — 4시간 전 예약자 사진 문자, 1시간 전 받는 분에게 (받는 분 이름),받는 분 = 예약자 번호면 받는 분 문자 안 보냄", () => {
    const r = reservation({ receiveMethod: "delivery" });
    assert.deepEqual(kinds(r, "2026-11-20T10:50+09:00"), []);
    assert.deepEqual(kinds(r, "2026-11-20T11:00+09:00"), [`deliveryPhoto:${ORDERER}`]);
    const photo = dueOf(r, at("2026-11-20T11:00+09:00"))[0];
    assert.equal(photo.withPhoto, true);
    // 꽃다발 예약이라 사진 링크 앞에 주의사항 (2026-12-23)
    assert.ok(photo.text.startsWith("안녕하세요 새순입니다. 사진 보내드립니다. 11/20 잘 배송하겠습니다."));
    assert.ok(photo.text.indexOf("[꽃다발 주의사항]") < photo.text.indexOf("사진 크게 보기: "));
    const due = dueOf(r, at("2026-11-20T14:00+09:00")).filter((sms) => sms.kind !== "deliveryPhoto");
    assert.deepEqual(due.map((sms) => `${sms.kind}:${sms.phoneNumber}`), [`deliveryRecipient:${RECIPIENT}`]);
    assert.match(due[0].text, /김받음님 앞으로 꽃배달/);
    assert.doesNotMatch(due[0].text, /홍길동/);
    const same = reservation({ receiveMethod: "delivery", recipientPhone: "010-1111-2222" });
    assert.deepEqual(kinds(same, "2026-11-20T14:00+09:00"), [`deliveryPhoto:${ORDERER}`]);
    // 오전 10시 배송은 전날 오후 5시부터
    assert.deepEqual(kinds(reservation({ receiveMethod: "delivery", time: "10:00" }), "2026-11-19T17:00+09:00"), [`deliveryPhoto:${ORDERER}`]);
  });

  it("취소 — 예약자에게 취소 안내 (밤에도 바로), 기능 전 예약은 안 보냄", () => {
    const r = reservation({ status: "canceled", updatedAt: "2026-11-20T00:30+09:00" });
    assert.deepEqual(kinds(r, "2026-11-20T00:40+09:00"), [`canceled:${ORDERER}`]);
    const due = dueOf(r, at("2026-11-20T07:00+09:00"));
    assert.deepEqual(due.map((sms) => sms.kind), ["canceled"]);
    assert.match(due[0].text, /11\/20 오후 3시 예약\(접수번호 5D7BBC7E\) 취소가 완료되었습니다\./);
    assert.doesNotMatch(due[0].text, /환불/);
    // 입금된 뒤 취소 → 환불 기한 안내 (2026-12-26 사용자 요청) — 11/20(금) 취소 → 영업일 3일 = 11/25(수)
    const paidCancel = [
      { paymentSmsSent: true },
      { cancelRequest: { requestedAt: "", paid: true, refundBank: "", refundAccount: "", refundHolder: "" } },
    ];
    for (const paid of paidCancel) {
      const text = dueOf({ ...r, ...paid }, at("2026-11-20T07:00+09:00"))[0].text;
      assert.match(text, /취소가 완료되었습니다\.\n\n\[환불 안내\]\n결제 금액은 11\/25\(수\)까지 환불해 드립니다\. \(취소일부터 영업일 3일 이내\)/);
      assert.match(text, /환불받으실 계좌를 아직 알려주지 않으셨다면/);
      assert.match(text, /환불이 완료되면 다시 문자로 알려드릴게요\./);
    }
    // 손님이 적은 환불 은행
    const withBank = dueOf(
      { ...r, cancelRequest: { requestedAt: "", paid: true, refundBank: "국민은행", refundAccount: "1", refundHolder: "홍" } },
      at("2026-11-20T07:00+09:00"),
    )[0].text;
    assert.match(withBank, /요청하신 국민은행 계좌로 11\/25\(수\)까지 환불/);
    assert.doesNotMatch(withBank, /아직 알려주지/);
    // 카드(매장 단말기) 결제 → 카드 결제 취소
    const card = dueOf({ ...r, paymentSmsSent: true, request: { ...r.request, paymentMethod: "card" } }, at("2026-11-20T07:00+09:00"))[0].text;
    assert.match(card, /결제하신 카드는 11\/25\(수\)까지 결제 취소\(환불\)해 드립니다\./);
    // 이미 환불 완료 표시 → 환불도 완료
    const refunded = dueOf({ ...r, paymentSmsSent: true, refundCompletedAt: "2026-11-20T00:20+09:00" }, at("2026-11-20T07:00+09:00"))[0].text;
    assert.match(refunded, /취소가 완료되었습니다\.\n환불도 완료되었습니다\./);
    const old = reservation({ status: "canceled", createdAt: "2026-11-10T10:00+09:00", updatedAt: "2026-11-19T10:00+09:00" });
    assert.deepEqual(kinds(old, "2026-11-19T10:10+09:00"), []);
  });

  it("입금 확인 — 입금·결제 확인 뒤 예약자에게 (조회 링크), 접수·밤·받는 시간 지나면 안 보냄", () => {
    const r = reservation({ date: "2026-12-04", time: "08:00", createdAt: "2026-11-26T15:00+09:00" });
    const due = getDueAutoSms(r, at("2026-11-26T15:10+09:00"));
    assert.deepEqual(due.map((sms) => `${sms.kind}:${sms.phoneNumber}`), [`paymentConfirmed:${ORDERER}`]);
    assert.match(due[0].text, /홍길동님 12\/4 아침 8시 예약 입금 확인되었습니다\. \(접수번호 5D7BBC7E\)/);
    assert.match(due[0].text, /예약 조회: https:\/\/.+\/check/);
    // 네이버 예약은 "예약 완료되었습니다"
    const naver = { ...r, request: { ...r.request, naver: { bookingNumber: "1", paidAmount: 0, paymentLabel: "", requestNote: "" } } } as AutoSmsReservation;
    assert.match(getDueAutoSms(naver, at("2026-11-26T15:10+09:00"))[0].text, /홍길동님 12\/4 아침 8시 예약 완료되었습니다\. \(접수번호 5D7BBC7E\)/);
    // 픽업이면 매장 주소·지도, 배송이면 없음
    assert.match(due[0].text, /\n\n예약 시간 전에 완성 사진을 문자로.+\n사진을 받으신 후에는 24시간 언제든 편하신 시간에 찾아가시면 됩니다\.\n예약 시간보다 조금 이르거나 늦으셔도 괜찮아요\.\n매장 안 유리창 쪽\(카운터 쪽\) 무인 픽업 장소.+\n\n픽업 장소: .+기지로 77.+\n\(롯데프레시 옆, 상가주차장 입구쪽, 호반6차 정문앞\)\n지도: https:\/\/naver\.me\//);
    const delivery = reservation({ date: "2026-12-04", time: "08:00", receiveMethod: "delivery", createdAt: "2026-11-26T15:00+09:00" });
    const deliveryText = getDueAutoSms(delivery, at("2026-11-26T15:10+09:00")).find((sms) => sms.kind === "paymentConfirmed")!.text;
    assert.doesNotMatch(deliveryText, /픽업 장소/);
    assert.doesNotMatch(deliveryText, /인재개발원 꽃 안내/);
    // 인재개발원 행사 꽃이면 앞으로 나갈 문자·직접 전달 안내 (2026-12-04 사용자 요청)
    const institute = reservation({ date: "2026-12-04", time: "08:00", receiveMethod: "delivery", forEvent: true, createdAt: "2026-11-26T15:00+09:00" });
    const instituteText = getDueAutoSms(institute, at("2026-11-26T15:10+09:00")).find((sms) => sms.kind === "paymentConfirmed")!.text;
    assert.match(instituteText, /\[인재개발원 꽃 안내\]\n- 행사 전날 밤 완성 사진.+\n- 행사 당일 오전 10시 배송 완료.+\n- 받는 분께는 행사 전날과 당일 아침.+새순에서 직접 전달/);
    assert.match(dueOf(reservation(), at("2026-11-20T13:00+09:00"))[0].text, /11\/20 오후 3시 예약하신 꽃이 완성되어 사진 보내드립니다\.\n\n사진을 받으신 후에는 24시간 언제든 편하신 시간에 찾아가시면 됩니다\.\n예약 시간보다 조금 이르거나 늦으셔도 괜찮아요\.\n매장 안 유리창 쪽\(카운터 쪽\)에 있는 무인 픽업 장소.+\n\n픽업 장소: .+D108~109호/);
    assert.deepEqual(kinds(reservation({ date: "2026-12-04", status: "received", createdAt: "2026-11-26T15:00+09:00" }), "2026-11-26T15:10+09:00"), []);
    assert.deepEqual(kinds(r, "2026-11-26T22:00+09:00"), []);
    assert.deepEqual(kinds(r, "2026-12-04T09:00+09:00"), []);
  });

  it("네이버 예약도 똑같이 자동 문자 (2026-11-26 사용자 요청)", () => {
    const base = reservation({ date: "2026-12-04", time: "08:00", receiveMethod: "delivery", forEvent: true });
    const naver = { ...base, request: { ...base.request, naver: { bookingNumber: "1234567890", paidAmount: 80000, paymentLabel: "네이버페이", requestNote: "" } } } as AutoSmsReservation;
    assert.deepEqual(kinds(naver, "2026-12-03T20:00+09:00"), kinds(base, "2026-12-03T20:00+09:00"));
    assert.ok(kinds(naver, "2026-12-03T20:00+09:00").length > 0);
  });

  it("사진 문자에 선명한 사진 보기 링크 (2026-11-26 사용자 요청)", () => {
    const r = reservation({ date: "2026-12-04", time: "08:00", receiveMethod: "delivery", forEvent: true });
    const photo = dueOf(r, at("2026-12-03T20:00+09:00")).find((sms) => sms.kind === "instituteOrdererPhoto")!;
    assert.match(photo.text, /사진 크게 보기: https:\/\/.+\/photo\//);
  });
});

describe("완성 사진 여러 장 안내 (2026-12-19 사용자 요청)", () => {
  const rid = "5d7bbc7e-1111-2222-3333-444455556666";
  it("1장이면 그대로", () => {
    const text = autoSmsText.deliveryPhoto(rid, "2026-12-19");
    assert.equal(withMorePhotosNote(text, 1), text);
  });
  it("여러 장이면 링크 앞에 나머지는 링크에서 안내", () => {
    const text = withMorePhotosNote(autoSmsText.pickupPhoto(rid, "2026-12-19", "18:00"), 3);
    assert.ok(text.includes("완성 사진 3장 중 대표 사진 1장만 문자로 보내드려요. 나머지 사진은 아래 링크에서 확인하실 수 있어요.\n사진 전체 보기: "));
    assert.ok(text.includes(`/photo/${rid}`));
    assert.ok(!text.includes("사진 크게 보기"));
  });
  it("링크 줄 없는 문자는 그대로", () => {
    assert.equal(withMorePhotosNote("안녕하세요", 3), "안녕하세요");
  });
});

describe("취소 문자 환불 기한 (영업일 3일)", () => {
  it("토·일·공휴일은 빼고 셈", () => {
    // 12/24(목) 취소 → 12/25 성탄절·주말 빼고 12/28·29·30
    assert.equal(refundDeadlineKey(new Date("2026-12-24T15:00+09:00")), "2026-12-30");
    // 금요일 밤 취소 → 월·화·수
    assert.equal(refundDeadlineKey(new Date("2026-11-20T23:30+09:00")), "2026-11-25");
    // 한국 날짜 기준 (UTC로는 전날)
    assert.equal(refundDeadlineKey(new Date("2026-11-23T00:30+09:00")), "2026-11-26");
  });
});
