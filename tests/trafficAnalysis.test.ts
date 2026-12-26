import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parsePayhereWorkbook, sanitizePosSales, type PosSalesData } from "@/lib/posSales";
import {
  averageGrid,
  buildTrafficBook,
  busiestSlots,
  hourLabel,
  hourlyAverages,
  quietestSlots,
  weekdayAveragesOf,
} from "@/lib/trafficAnalysis";
import type { StoredReservation } from "@/types/reservation";

const HEADER = ["구분", "영업일", "결제일(환불)", "결제시간(환불)", "주문 채널", "주문 상품", "결제 금액", "결제 수단", "카테고리", "상품", "수량", "상품 주문 금액"];
const pay = (kind: string, day: string, time: string, paid: number) => [kind, day, day, time, "키오스크", "생화", String(paid), "카드", "생화", "생화", "1", String(Math.abs(paid))];

let seq = 0;
function reservation(date: string, time: string, extra: Partial<StoredReservation["request"]> = {}, status: StoredReservation["status"] = "confirmed"): StoredReservation {
  seq += 1;
  return {
    id: `t${seq}`,
    createdAt: `${date}T00:00:00Z`,
    status,
    adminMemo: "",
    request: { date, time, totalPrice: 50000, paymentMethod: "bank", tossPayment: false, receiveMethod: "pickup", ...extra } as StoredReservation["request"],
    cancelRequest: null,
    reminderSentAt: null,
    cashReceiptIssuedAt: null,
    payment: null,
  };
}

describe("포스 시간대별 결제 건수", () => {
  it("결제 건수만 세고 환불은 안 셈", () => {
    const parsed = parsePayhereWorkbook([
      [["결제 내역 조회(상세)"], ["기간:2026-12-07~2026-12-08"], HEADER, ["합계"],
        pay("결제", "2026-12-07", "09:03", 10000),
        pay("결제", "2026-12-07", "09:40", 20000),
        pay("결제", "2026-12-07", "17:10", 30000),
        pay("환불", "2026-12-07", "17:30", -30000),
      ],
    ]);
    const day = parsed.days["2026-12-07"];
    assert.equal(day.hourCounts?.[9], 2);
    assert.equal(day.hourCounts?.[17], 1);
    assert.equal(day.hours[17], 0);
  });

  it("예전에 저장한 날(건수 없음)은 그대로 없음으로 읽음", () => {
    const data = sanitizePosSales({ days: { "2026-12-01": { sales: 1000, count: 1, hours: [1000] } } });
    assert.equal(data.days["2026-12-01"].hourCounts, undefined);
  });
});

describe("시간대 분석", () => {
  // 2026-12-07 = 월요일, 12-14 = 다음 월요일
  const hours = (pairs: Record<number, number>) => Array.from({ length: 24 }, (_, h) => pairs[h] ?? 0);
  const day = (sales: Record<number, number>, counts: Record<number, number> | null) => ({
    sales: Object.values(sales).reduce((s, n) => s + n, 0),
    count: counts ? Object.values(counts).reduce((s, n) => s + n, 0) : 1,
    refunds: 0,
    channels: {},
    methods: {},
    hours: hours(sales),
    ...(counts ? { hourCounts: hours(counts) } : {}),
    categories: {},
    items: {},
  });
  const pos: PosSalesData = {
    days: {
      "2026-12-07": day({ 10: 30000, 17: 90000 }, { 10: 1, 17: 3 }),
      "2026-12-14": day({ 17: 30000 }, { 17: 1 }),
      "2026-12-12": day({ 15: 50000 }, null), // 건수 모름
    },
    uploads: [],
  };
  const reservations = [
    reservation("2026-12-07", "17:00"),
    reservation("2026-12-07", "11:00", { receiveMethod: "delivery" }),
    reservation("2026-12-07", "12:00", {}, "canceled"),
    reservation("2026-12-07", "13:00", { paymentMethod: "card" }), // 매출은 포스에 있음, 손님은 셈
    reservation("2026-12-30", "10:00"), // 기간 밖
  ];
  const book = buildTrafficBook(pos, reservations, "2026-12-07", "2026-12-20");

  it("요일마다 날 수·건수 모르는 날", () => {
    assert.equal(book.days.length, 14);
    assert.deepEqual(book.weekdayDays, [2, 2, 2, 2, 2, 2, 2]);
    assert.equal(book.posCountMissingDays, 1);
  });

  it("월요일 17시 = (포스 3+1 + 픽업 1) ÷ 월요일 2일", () => {
    const grid = averageGrid(book, "customers");
    assert.equal(grid[0][17], 2.5);
    assert.equal(grid[0][13], 0.5);
    assert.equal(grid[0][11], 0); // 배송은 기본에서 빠짐
    assert.equal(averageGrid(book, "customers", true)[0][11], 0.5);
    assert.equal(grid[0][12], 0); // 취소 뺌
  });

  it("매출 — 카드 예약은 다시 안 셈", () => {
    const grid = averageGrid(book, "sales");
    assert.equal(grid[0][17], (90000 + 30000 + 50000) / 2);
    assert.equal(grid[0][13], 0);
    assert.equal(grid[5][15], 25000); // 토요일 건수는 몰라도 매출은 있음
  });

  it("붐비는 때·한가한 때·요일 평균·시간대 평균", () => {
    const grid = averageGrid(book, "customers");
    assert.deepEqual(busiestSlots(grid, 1)[0], { weekday: 0, hour: 17, value: 2.5 });
    const quiet = quietestSlots(grid, 200);
    assert.ok(quiet.every((s) => s.hour >= 8 && s.hour <= 21));
    assert.equal(weekdayAveragesOf(book, "customers")[0], (1 + 3 + 1 + 1 + 1) / 2);
    assert.equal(hourlyAverages(book, "customers").pos[17], 4 / 14);
  });

  it("시간 이름", () => {
    assert.equal(hourLabel(9), "오전 9시");
    assert.equal(hourLabel(12), "낮 12시");
    assert.equal(hourLabel(15), "오후 3시");
    assert.equal(hourLabel(19), "저녁 7시");
    assert.equal(hourLabel(2), "새벽 2시");
  });
});
