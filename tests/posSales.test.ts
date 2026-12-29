import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { emptyPosSales, mergePosFile, parsePayhereWorkbook, sanitizeParsedPosFile } from "@/lib/posSales";
import {
  buildSalesBook,
  compareMonth,
  compareWeek,
  compareYear,
  reservationDeliveryFee,
  reservationSale,
  sumDeliveryFees,
  sumRange,
  totalOf,
  sameDayLastYear,
  weekStartOf,
  yearlyMonthly,
} from "@/lib/salesAnalysis";
import type { StoredReservation } from "@/types/reservation";

const HEADER = ["구분", "영업일", "결제일(환불)", "결제시간(환불)", "주문 채널", "주문 상품", "결제 금액", "결제 수단", "카테고리", "상품", "수량", "상품 주문 금액"];
const pay = (kind: string, day: string, time: string, channel: string, paid: number, method: string, cat: string, item: string, qty: number, amount: number) => [
  kind, day, day, time, channel, item, String(paid), method, cat, item, String(qty), String(amount),
];
const extra = (cat: string, item: string, qty: number, amount: number) => ["", "", "", "", "", "", "", "", cat, item, String(qty), String(amount)];

const sheet = (period: string, rows: string[][]) => [["결제 내역 조회(상세)"], [`기간:${period}`], ["매장:새순"], HEADER, ["합계"], ...rows];

describe("페이히어 결제 내역(상세) 엑셀 읽기", () => {
  const parsed = parsePayhereWorkbook([
    sheet("2026-12-01~2026-12-31", [
      pay("결제", "2026-12-07", "09:03", "키오스크", 52000, "카드", "생화", "생화50.", 1, 50000),
      extra("자재", "자재2.", 1, 2000),
      pay("결제", "2026-12-07", "15:10", "셀러", 30000, "현금", "식물", "식물30.", 1, 30000),
      pay("환불", "2026-12-08", "12:00", "셀러", -30000, "현금", "식물", "식물30.", 1, 30000),
    ]),
    sheet("2026-11-01~2026-11-30", [pay("결제", "2026-11-30", "20:00", "키오스크", 10000, "카드", "식물", "식물10.", 1, 10000)]),
  ]);

  it("날짜별 실매출·건수·채널·결제수단·시간·상품", () => {
    assert.equal(parsed.from, "2026-11-01");
    assert.equal(parsed.to, "2026-12-31");
    assert.equal(parsed.payments, 3);
    assert.equal(parsed.total, 62000);
    const day = parsed.days["2026-12-07"];
    assert.equal(day.sales, 82000);
    assert.equal(day.count, 2);
    assert.deepEqual(day.channels, { 키오스크: 52000, 셀러: 30000 });
    assert.deepEqual(day.methods, { 카드: 52000, 현금: 30000 });
    assert.equal(day.hours[9], 52000);
    assert.deepEqual(day.items["자재2."], [1, 2000]);
    assert.deepEqual(day.categories, { 생화: 50000, 자재: 2000, 식물: 30000 });
  });

  it("환불은 매출에서 빼고 환불 금액으로", () => {
    const day = parsed.days["2026-12-08"];
    assert.equal(day.sales, -30000);
    assert.equal(day.refunds, 30000);
    assert.equal(day.count, 0);
    assert.deepEqual(day.items["식물30."], [-1, -30000]);
  });

  it("페이히어 엑셀이 아니면 오류", () => {
    assert.throws(() => parsePayhereWorkbook([[["이름", "금액"]]]));
  });

  it("같은 기간을 다시 올리면 그 기간만 새 값으로 (두 번 세지 않음)", () => {
    const first = mergePosFile(emptyPosSales, parsed, "t1");
    const again = mergePosFile(first, sanitizeParsedPosFile(JSON.parse(JSON.stringify(parsed)))!, "t2");
    assert.equal(again.days["2026-12-07"].sales, 82000);
    const fix = parsePayhereWorkbook([sheet("2026-12-07~2026-12-07", [])]);
    const cleared = mergePosFile(again, fix, "t3");
    assert.equal(cleared.days["2026-12-07"], undefined);
    assert.equal(cleared.days["2026-12-08"].sales, -30000);
    assert.equal(cleared.uploads.length, 3);
  });
});

let seq = 0;
function reservation(date: string, totalPrice: number, extra: Partial<StoredReservation["request"]> = {}, status: StoredReservation["status"] = "confirmed"): StoredReservation {
  seq += 1;
  return {
    id: `r${seq}`,
    createdAt: `${date}T00:00:00Z`,
    status,
    adminMemo: "",
    request: { date, totalPrice, paymentMethod: "bank", tossPayment: false, ...extra } as StoredReservation["request"],
    cancelRequest: null,
    reminderSentAt: null,
    cashReceiptIssuedAt: null,
    payment: null,
  };
}

describe("통합 매출 분석", () => {
  it("카드 예약은 포스에 있다고 보고 빼고, 네이버는 낸 금액, 취소·입금 전은 뺌", () => {
    assert.deepEqual(reservationSale(reservation("2026-12-01", 50000)), { source: "site", amount: 50000 });
    assert.equal(reservationSale(reservation("2026-12-01", 50000, { paymentMethod: "card" })), "pos");
    assert.deepEqual(reservationSale(reservation("2026-12-01", 50000, { paymentMethod: "card", tossPayment: true })), { source: "site", amount: 50000 });
    assert.deepEqual(
      reservationSale(reservation("2026-12-01", 60000, { naver: { bookingNumber: "1", paidAmount: 55000, paymentLabel: "", requestNote: "" } })),
      { source: "naver", amount: 55000 },
    );
    assert.equal(reservationSale(reservation("2026-12-01", 50000, {}, "canceled")), null);
    assert.equal(reservationSale(reservation("2026-12-01", 50000, {}, "received")), null);
  });

  it("주·달·해 비교 — 진행 중이면 같은 날짜까지", () => {
    const pos = mergePosFile(emptyPosSales, {
      from: "2025-12-01",
      to: "2026-12-10",
      payments: 0,
      total: 0,
      days: Object.fromEntries(
        ["2025-12-03", "2025-12-09", "2025-12-20", "2026-11-25", "2026-12-01", "2026-12-02", "2026-12-08", "2026-12-09"].map((d) => [
          d,
          { sales: 10000, count: 1, refunds: 0, channels: { 키오스크: 10000 }, methods: {}, hours: Array(24).fill(0), categories: {}, items: {} },
        ]),
      ),
    }, "t");
    const book = buildSalesBook(pos, [reservation("2026-12-08", 50000), reservation("2026-12-20", 70000)]);
    // 12/10(목)까지인 주: 12/7~12/10 = 10000+10000+50000 / 지난주 11/30~12/3 = 20000 / 52주 전 2025-12-08~12-11 = 10000
    const week = compareWeek(book, weekStartOf("2026-12-10"), "2026-12-10");
    assert.equal(week.from, "2026-12-07");
    assert.equal(week.to, "2026-12-10");
    assert.equal(week.current, 70000);
    assert.equal(week.versus[0].total, 20000);
    assert.equal(week.versus[0].rate, 250);
    assert.equal(week.versus[1].total, 10000);
    // 달: 12/1~12/10 = 4만 + 5만, 작년 12/1~12/10 = 2만 (12/20은 빠짐)
    const month = compareMonth(book, "2026-12", "2026-12-10");
    assert.equal(month.current, 90000);
    assert.equal(month.versus[1].total, 20000);
    assert.equal(month.versus[0].total, 0);
    assert.equal(month.versus[0].rate, null);
    const year = compareYear(book, 2026, "2026-12-10");
    assert.equal(year.current, 100000);
    assert.equal(year.versus[0].to, "2025-12-10");
    // 해마다 달별 — 앞으로 받을 예약(12/20)은 빠짐
    const years = yearlyMonthly(book, "2026-12-10");
    assert.deepEqual(years.map((y) => y.year), [2025, 2026]);
    assert.equal(years[0].months[11], 30000);
    assert.equal(years[1].months[11], 90000);
    assert.equal(years[1].months[0], 0);
  });

  it("작년 같은 날 (윤년)", () => {
    assert.equal(sameDayLastYear("2028-02-29"), "2027-02-28");
    assert.equal(weekStartOf("2026-12-13"), "2026-12-07");
  });
});

describe("카카오퀵 배송비는 매출에서 빼고 따로 (2026-12-30 사용자 요청 A안)", () => {
  const quote = (fee: number) => ({ deliveryQuote: { pickupTime: "13:00", fee, legs: [], estimated: false, sandbox: false, quotedAt: "" } });
  it("사이트 예약 매출 = 합계 − 배송비, 배송비는 받는 날 기준으로 따로", () => {
    const withFee = reservation("2026-12-10", 74100, quote(14100) as Partial<StoredReservation["request"]>);
    assert.deepEqual(reservationSale(withFee), { source: "site", amount: 60000 });
    assert.equal(reservationDeliveryFee(withFee), 14100);
    assert.equal(reservationDeliveryFee(reservation("2026-12-10", 60000)), null);
    assert.equal(reservationDeliveryFee({ ...withFee, status: "canceled" }), null);
    assert.equal(reservationDeliveryFee({ ...withFee, status: "received" }), null);

    const keyin = reservation("2026-12-11", 70000, { paymentMethod: "card", ...quote(10000) } as Partial<StoredReservation["request"]>);
    const book = buildSalesBook(emptyPosSales, [withFee, keyin, reservation("2026-12-12", 50000)]);
    assert.deepEqual(sumDeliveryFees(book.deliveryFees, "2026-12-01", "2026-12-31"), { amount: 24100, count: 2 });
    assert.deepEqual(sumDeliveryFees(book.deliveryFees, "2026-12-11", "2026-12-31"), { amount: 10000, count: 1 });
    // 매장 단말기 카드 결제 예약의 배송비는 포스 매출 안에 있어 따로 알림
    assert.deepEqual(book.deliveryFees.inPos, { count: 1, amount: 10000 });
    assert.equal(totalOf(sumRange(book, "2026-12-01", "2026-12-31")), 110000);
  });
});
