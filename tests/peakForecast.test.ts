import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { flowerPriceBands, forecastPeak, nextOccurrence, occurrence, peakPresets, resolvePeak } from "@/lib/peakForecast";
import { emptyPosSales, mergePosFile, type PosDay } from "@/lib/posSales";
import { buildSalesBook } from "@/lib/salesAnalysis";

const day = (sales: number, items: Record<string, [number, number]> = {}): PosDay => ({
  sales,
  count: 1,
  refunds: 0,
  channels: { 키오스크: sales },
  methods: {},
  hours: Array(24).fill(0),
  categories: {},
  items,
});

describe("대목 예측", () => {
  const parents = peakPresets.find((p) => p.id === "parents")!;

  it("기간·다가오는 대목·주소 값", () => {
    assert.deepEqual(occurrence({ id: "x", label: "", from: "12-23", to: "02-26", top: 1 }, 2027), { year: 2027, from: "2026-12-23", to: "2027-02-26" });
    assert.equal(nextOccurrence(parents, "2026-12-13").from, "2027-05-01");
    assert.equal(nextOccurrence(parents, "2026-05-03").from, "2026-05-01");
    assert.equal(resolvePeak({}, "2026-12-13").id, "christmas");
    assert.equal(resolvePeak({}, "2026-12-26").id, "graduation");
    assert.equal(resolvePeak({ peak: "parents", top: "5" }, "2026-12-13").top, 5);
    assert.equal(resolvePeak({ peak: "custom", pf: "13-01", pt: "02-01" }, "2026-12-13").id, "christmas");
  });

  it("매출 큰 날과 나머지 날을 따로 늘려 예측", () => {
    // 2025 어버이날: 큰 날(5/7·5/8·5/6) 100+300+50, 나머지 5일 × 10 / 2026: 큰 날 ×1.2, 나머지 ×0.8
    const days: Record<string, PosDay> = {};
    const fill = (year: number, big: number[], rest: number) => {
      for (let d = 1; d <= 8; d++) days[`${year}-05-0${d}`] = day(rest * 10_000);
      days[`${year}-05-06`] = day(big[0] * 10_000);
      days[`${year}-05-07`] = day(big[1] * 10_000, { "생화30.": [10, 300_000], "꽃다발50.": [4, 200_000], 낱개꽃3: [5, 15_000] });
      days[`${year}-05-08`] = day(big[2] * 10_000);
    };
    fill(2025, [50, 100, 300], 10);
    fill(2026, [60, 120, 360], 8);
    // 1년 전 자료(평소 날)를 넣어 최근 1년·3달 성장률도 계산되게
    for (const year of [2025, 2026]) for (const m of ["06", "09", "10", "11", "12"]) days[`${year}-${m}-10`] = day(year === 2025 ? 100_000 : 110_000);
    const pos = mergePosFile(emptyPosSales, { from: "2025-01-01", to: "2026-12-13", payments: 0, total: 0, days }, "t");
    const book = buildSalesBook(pos, []);
    const f = forecastPeak(book, parents, "2026-12-13");
    assert.equal(f.history.length, 2);
    const [y2025, y2026] = f.history;
    assert.equal(y2025.top, 4_500_000);
    assert.equal(y2025.rest, 500_000);
    assert.equal(Math.round(y2026.topRate!), 20);
    assert.equal(Math.round(y2026.restRate!), -20);
    assert.deepEqual(y2026.topDays.map((d) => d.date), ["2026-05-06", "2026-05-07", "2026-05-08"]);
    assert.equal(f.next.year, 2027);
    // 큰 날 성장 = 이 대목 +20% (가장 최근 대목도 같음), 나머지 = 최근 1년·3달 +10%
    const mid = f.scenarios.find((s) => s.id === "mid")!;
    assert.equal(Math.round(mid.topRate), 20);
    assert.equal(Math.round(mid.restRate), 10);
    assert.equal(Math.round(mid.total), Math.round(5_400_000 * 1.2 + 400_000 * 1.1));
    // 금액대: 생화30 → 3~4만, 꽃다발50 → 5~9만, 낱개꽃은 빠짐
    assert.deepEqual(flowerPriceBands(pos, y2026.from, y2026.to), [
      { label: "3~4만 원", qty: 10, amount: 300_000 },
      { label: "5~9만 원", qty: 4, amount: 200_000 },
    ]);
  });
});
