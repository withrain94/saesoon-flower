import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { ETC_PRODUCT_ID } from "@/data/products";
import { describePayment, formatAdminItemName } from "@/lib/adminFormat";
import { planAutoSms } from "@/lib/autoSms";
import { buildNaverReservationRequest, fillEtcPrices, parseNaverBooking, parseNaverBookings as parseNaverBookingsForTest, parseRecipients as parseNaverRecipientsForTest } from "@/lib/naverBooking";

// 네이버 예약 상세 화면을 복사한 글 모양 (이름·번호는 가짜)
const basketText = `예약자\t홍길동
전화번호\t010-1111-2222
예약번호\t1400000001
예약유형\t일반
예약내역
상품\t플라워바스켓(꽃바구니):7만원부터~
이용일시\t2026. 11. 27.(금) 오전 7:00
옵션\t
BEST)이벤트형 꽃바구니 2
요청사항\t리본: 수료를 축하합니다 (010-1111-2222)
유입경로\t네이버 지도
예약자입력정보
보내는분은 누구인가요?(성함 또는 팀 이름. 받는분께 전달시에 반드시 필요합니다.)
총무과 일동
원하는 색상(불가능한 색상의 경우 따로 연락 드립니다)
화사한 파스텔
배송정보:받는분 성함,연락처,주소 /// 무료배송 기준: 인재개발원 5만원 이상 무료
받는분: 김수료(010-3333-4444) 주소: 지방자치인재개발원 고급(4급) 과정 수료식
결제정보
결제상태\t결제완료
결제수단\t네이버페이 머니
결제금액\t200,000원
쿠폰적용금액\t-5,000원
실결제금액\t195,000원`;

const bouquetText = `예약자\t이꽃님
전화번호\t010-5555-6666
예약번호\t1400000002
상품\t꽃다발(5만원~,그 이하:단체꽃은 문의
이용일시\t2026. 12. 2.(수) 오후 3:00
옵션\t
쇼핑백 1
TOP5)사이즈보다 퀄리티 1
요청사항\t
결제정보
결제수단\t신용카드 간편결제
결제금액\t72,000원`;

describe("네이버 예약 글 읽기", () => {
  it("꽃바구니·배송·받는 분·토퍼·수료 과정·실결제 금액", () => {
    const draft = parseNaverBooking(basketText);
    assert.equal(draft.bookingNumber, "1400000001");
    assert.equal(draft.ordererName, "홍길동");
    assert.equal(draft.date, "2026-11-27");
    assert.equal(draft.time, "07:00");
    assert.deepEqual(draft.items, [{ productId: "basket-100000", quantity: 2, label: "BEST)이벤트형 꽃바구니" }]);
    assert.equal(draft.receiveMethod, "delivery");
    assert.deepEqual(draft.recipients, [{ name: "김수료", phone: "010-3333-4444", address: "지방자치인재개발원 고급(4급) 과정 수료식" }]);
    assert.equal(draft.sender, "총무과 일동");
    assert.equal(draft.course, "고급(4급) 과정");
    assert.equal(draft.forEvent, true);
    assert.equal(draft.colorNote, "화사한 파스텔");
    assert.equal(draft.paidAmount, 195000);
  });
  it("꽃다발 + 쇼핑백, 오후 시간, 픽업", () => {
    const draft = parseNaverBooking(bouquetText);
    assert.equal(draft.time, "15:00");
    assert.equal(draft.shoppingBags, 1);
    assert.deepEqual(draft.items.map((item) => item.productId), ["bouquet-70000"]);
    assert.equal(draft.receiveMethod, "pickup");
    assert.equal(draft.forEvent, false);
    assert.equal(draft.paidAmount, 72000);
  });
});

// 같은 상품 2개면 네이버 결제 줄 이름 끝에 (2)가 붙음 — 천안 새순에서 '12만원 1개'로 읽을 뻔함(2026-12-26 전달).
// 여기는 옵션 줄("이름 개수")로 개수를 읽고 금액은 사이트 상품 값이라 결제 줄 (2)에 흔들리지 않는지 확인
const twoBouquetsText = `예약자	박두개
전화번호	010-7777-8888
예약번호	1400000003
상품	꽃다발(5만원~,그 이하:단체꽃은 문의
이용일시	2026. 12. 30.(수) 오후 2:00
옵션	
TOP2)꽃다발다운 꽃다발 2
꽃다발 쇼핑백 2
요청사항	
결제정보
TOP2)꽃다발다운 꽃다발(2)	120,000원
꽃다발 쇼핑백(2)	4,000원
결제수단	신용카드 간편결제
결제금액	124,000원`;

describe("같은 상품 2개 이상 (결제 줄 끝 (2))", () => {
  it("60,000원 꽃다발 2개 + 쇼핑백 2개, 합계 = 결제금액", () => {
    const draft = parseNaverBooking(twoBouquetsText);
    assert.deepEqual(draft.items, [{ productId: "bouquet-60000", quantity: 2, label: "TOP2)꽃다발다운 꽃다발" }]);
    assert.equal(draft.shoppingBags, 2);
    assert.equal(draft.paidAmount, 124000);
    const built = buildNaverReservationRequest(draft, "2026-12-26T00:00:00.000Z");
    assert.ok(built.ok);
    assert.deepEqual(built.request.items, [{ productId: "bouquet-60000", category: "bouquet", price: 60000, quantity: 2 }]);
    assert.equal(built.request.deliveries.length, 2);
    assert.equal(built.request.chocolates[0].quantity, 2);
    assert.equal(built.request.totalPrice, 124000);
  });
  it("1개짜리 주문은 그대로", () => {
    const draft = parseNaverBooking(bouquetText);
    assert.deepEqual(draft.items.map((item) => item.quantity), [1]);
    assert.equal(draft.shoppingBags, 1);
  });
});

describe("네이버 예약 저장 모양", () => {
  it("상품 1개마다 받는 분·토퍼·요청사항, 결제는 네이버로 표시, 자동 문자도 보냄(2026-11-26 사용자 요청으로 바꿈)", () => {
    const built = buildNaverReservationRequest(parseNaverBooking(basketText), "2026-11-26T00:00:00.000Z");
    assert.ok(built.ok);
    const { request } = built;
    assert.equal(request.totalPrice, 200000);
    assert.equal(request.deliveries.length, 2);
    assert.equal(request.deliveries[1].topperSender, "총무과 일동");
    assert.equal(request.deliveries[1].topperCourse, "고급(4급) 과정");
    assert.match(request.deliveries[0].memo, /^\[네이버 요청사항\] 리본/);
    assert.equal(request.naver?.paidAmount, 195000);
    assert.match(describePayment(request), /^네이버 예약 · 네이버페이 머니 195,000원 결제완료/);
    const reservation = {
      id: "00000000-0000-0000-0000-000000000000",
      createdAt: "2026-11-26T00:00:00.000Z",
      updatedAt: "2026-11-26T00:00:00.000Z",
      status: "confirmed" as const,
      request,
      reminderSentAt: null,
    };
    assert.ok(planAutoSms(reservation).length > 0);
  });
  it("토퍼 없는 날은 보내는 분을 메시지 앞에, 쇼핑백은 합계에", () => {
    const draft = { ...parseNaverBooking(bouquetText), sender: "친구들" };
    const built = buildNaverReservationRequest(draft, "2026-11-26T00:00:00.000Z");
    assert.ok(built.ok);
    assert.equal(built.request.totalPrice, 72000);
    assert.equal(built.request.chocolates[0].chocolateId, "shoppingbag");
    assert.equal(built.request.deliveries[0].memo, "[네이버 요청사항] 보내는 분: 친구들");
  });
  it("상품을 못 찾았거나 배송지가 없으면 저장 안 됨", () => {
    const draft = parseNaverBooking(basketText);
    const noProduct = buildNaverReservationRequest({ ...draft, items: [{ productId: "", quantity: 1, label: "화분" }] }, "x");
    assert.equal(noProduct.ok, false);
    const noAddress = buildNaverReservationRequest({ ...draft, recipients: [{ name: "", phone: "", address: "" }] }, "x");
    assert.equal(noAddress.ok, false);
  });
});

const potText = `예약자\t박화분
전화번호\t010-7777-8888
예약번호\t1400000009
상품\t개업·승진 축하 화분
이용일시\t2026. 12. 31.(목) 오후 2:00
옵션\t
금전수 대형 화분 1
요청사항\t리본: 개업을 축하합니다
결제정보
결제수단\t네이버페이 머니
결제금액\t85,000원`;

describe("사이트에 없는 상품은 '기타' (2026-12-30 사용자 요청)", () => {
  it("화분 → 기타, 금액은 실결제 금액, 네이버 상품 이름은 메시지 칸에", () => {
    const draft = parseNaverBooking(potText);
    assert.equal(draft.items[0].productId, ETC_PRODUCT_ID);
    assert.equal(draft.items[0].price, 85000);
    const built = buildNaverReservationRequest(draft, "2026-12-30T00:00:00.000Z");
    assert.ok(built.ok);
    assert.equal(built.request.totalPrice, 85000);
    assert.deepEqual(built.request.items, [{ productId: ETC_PRODUCT_ID, category: "basket", price: 85000, quantity: 1 }]);
    assert.equal(built.request.deliveries[0].memo, "[네이버 상품] 금전수 대형 화분\n[네이버 요청사항] 리본: 개업을 축하합니다");
    assert.equal(formatAdminItemName(built.request.items[0]), "기타 8.5만원");
  });
  it("사이트 상품과 섞이면 나머지 금액만 기타로, 금액 직접 고친 값은 그대로", () => {
    const items = [
      { productId: "bouquet-60000", quantity: 1, label: "꽃다발" },
      { productId: ETC_PRODUCT_ID, quantity: 2, label: "화분" },
    ];
    assert.equal(fillEtcPrices(items, 160000, 0)[1].price, 50000);
    assert.equal(fillEtcPrices([{ ...items[1], price: 30000 }], 160000, 0)[0].price, 30000);
    const draft = parseNaverBooking(potText);
    const bad = buildNaverReservationRequest({ ...draft, items: [{ ...draft.items[0], price: -1 }] }, "x");
    assert.equal(bad.ok, false);
  });
});

describe("여러 건 한 번에", () => {
  it("예약자 줄마다 나눔 (구분선·예약자입력정보는 나누지 않음)", () => {
    const drafts = parseNaverBookingsForTest(`${basketText}\n------------\n\n${bouquetText}`);
    assert.deepEqual(
      drafts.map((draft) => draft.bookingNumber),
      ["1400000001", "1400000002"],
    );
    assert.equal(drafts[0].sender, "총무과 일동");
    assert.equal(drafts[1].shoppingBags, 1);
  });
  it("1건만 붙여넣어도 1건", () => {
    assert.equal(parseNaverBookingsForTest(basketText).length, 1);
  });
});

describe("받는 분 적는 모양이 여러 가지", () => {
  const read = (text: string) => parseNaverRecipientsForTest(text, "010-0000-0000", "");
  it("이름(연락처) 주소 / 이름 / 연락처 / 주소 / 이름, 연락처, 주소 / 주소 먼저", () => {
    assert.deepEqual(read("김하나(010-1111-1111) 지방자치인재개발원 고위정책과정"), [
      { name: "김하나", phone: "010-1111-1111", address: "지방자치인재개발원 고위정책과정" },
    ]);
    assert.deepEqual(read("김둘 / 010-2222-2222 / 인재개발원 / 고급리더과정"), [
      { name: "김둘", phone: "010-2222-2222", address: "인재개발원 / 고급리더과정" },
    ]);
    assert.deepEqual(read("김셋, 010-3333-3333, 전북 완주군 이서면 반교로 150"), [
      { name: "김셋", phone: "010-3333-3333", address: "전북 완주군 이서면 반교로 150" },
    ]);
    assert.deepEqual(read("지방자치인재개발원 김넷 010-4444-4444"), [
      { name: "김넷", phone: "010-4444-4444", address: "지방자치인재개발원" },
    ]);
    assert.deepEqual(read("지방자치인재개발원"), [{ name: "", phone: "", address: "지방자치인재개발원" }]);
  });
  it("여러 명이면 상품마다 한 분씩", () => {
    const recipients = read("김하나 / 010-1111-1111 / 인재개발원 이두리 / 010-2222-2222 / 인재개발원");
    assert.deepEqual(recipients.map((r) => [r.name, r.address]), [["김하나", "인재개발원"], ["이두리", "인재개발원"]]);
    const built = buildNaverReservationRequest({ ...parseNaverBooking(basketText), recipients }, "x");
    assert.ok(built.ok);
    assert.deepEqual(built.request.deliveries.map((d) => d.recipientName), ["김하나", "이두리"]);
  });
});
