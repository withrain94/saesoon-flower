import { addDaysToKey } from "@/lib/date";
import type { PosSalesData } from "@/lib/posSales";
import { changeRate, sameDayLastYear, sumRange, totalOf, type SalesBook } from "@/lib/salesAnalysis";

/**
 * 대목 예측 (2026-12-14 사용자 요청) — 화면은 app/admin/sales "대목 예측" 칸. 순수 함수.
 *
 * 1년 평균 성장률과 대목 성장률이 다르다(평소 날은 줄어도 대목 당일은 늘어남) → 대목을 둘로 나눠 계산:
 * - 매출 큰 날 상위 N일: 이 대목의 지난 상위일 성장률 ~ 가장 최근에 끝난 대목의 상위일 성장률
 * - 나머지 날: 최근 1년 성장률 ~ 최근 3달 성장률
 * 낮게 = 둘 중 작은 값, 기준 = 평균, 높게 = 큰 값. 준비 개수 = 지난 대목 포스 판매 개수 × (1 + 예상 성장률).
 */

/** 대목 기간 — 날짜는 "MM-DD", from > to 이면 해를 넘김(예: 12-23 ~ 02-26) */
export type PeakWindow = { id: string; label: string; from: string; to: string; top: number };

export const peakPresets: PeakWindow[] = [
  { id: "graduation", label: "졸업 시즌", from: "01-01", to: "02-28", top: 8 },
  { id: "parents", label: "어버이날", from: "05-01", to: "05-08", top: 3 },
  { id: "christmas", label: "크리스마스", from: "12-20", to: "12-25", top: 2 },
];

const MONTH_DAY = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
const pad = (n: number) => String(n).padStart(2, "0");

/** 그 해의 MM-DD (없는 날이면 그 달 말일로 — 2/29 → 2/28) */
function dayKey(year: number, monthDay: string) {
  const [m, d] = monthDay.split("-").map(Number);
  const last = new Date(year, m, 0).getDate();
  return `${year}-${pad(m)}-${pad(Math.min(d, last))}`;
}

/** 끝나는 해 기준 그 대목 기간 */
export function occurrence(window: PeakWindow, year: number) {
  return {
    year,
    from: dayKey(window.from > window.to ? year - 1 : year, window.from),
    to: dayKey(year, window.to),
  };
}

const dayCount = (from: string, to: string) => {
  let n = 0;
  for (let d = from; d <= to; d = addDaysToKey(d, 1)) n++;
  return n;
};

/** 다가오는(또는 진행 중인) 대목 — 끝나는 날이 end 뒤인 첫 번째 */
export function nextOccurrence(window: PeakWindow, end: string) {
  const year = Number(end.slice(0, 4));
  const now = occurrence(window, year);
  return now.to > end ? now : occurrence(window, year + 1);
}

/** 주소 값 → 대목 기간. 없거나 틀리면 가장 먼저 다가오는 기본 대목 */
export function resolvePeak(params: { peak?: string; pf?: string; pt?: string; top?: string }, end: string): PeakWindow {
  const top = Number(params.top);
  const validTop = Number.isInteger(top) && top >= 1 && top <= 31 ? top : null;
  const preset = peakPresets.find((p) => p.id === params.peak);
  if (preset) return validTop ? { ...preset, top: validTop } : preset;
  if (params.peak === "custom" && params.pf && params.pt && MONTH_DAY.test(params.pf) && MONTH_DAY.test(params.pt)) {
    const sample = occurrence({ id: "", label: "", from: params.pf, to: params.pt, top: 1 }, 2025);
    const length = dayCount(sample.from, sample.to);
    return {
      id: "custom",
      label: `직접 입력 (${Number(params.pf.slice(0, 2))}/${Number(params.pf.slice(3))}~${Number(params.pt.slice(0, 2))}/${Number(params.pt.slice(3))})`,
      from: params.pf,
      to: params.pt,
      top: Math.min(validTop ?? Math.max(1, Math.round(length / 7)), length),
    };
  }
  return [...peakPresets].sort((a, b) => nextOccurrence(a, end).to.localeCompare(nextOccurrence(b, end).to))[0];
}

export type PeakYear = {
  year: number;
  from: string;
  to: string;
  total: number;
  /** 매출 큰 날 상위 N일 합계 */
  top: number;
  /** 나머지 날 합계 */
  rest: number;
  /** 상위 N일 (날짜·매출, 날짜 순) */
  topDays: { date: string; total: number }[];
  /** 작년 같은 대목 대비 (%) — 작년 자료가 없으면 null */
  totalRate: number | null;
  topRate: number | null;
  restRate: number | null;
};

/** 포스 자료가 그 기간을 다 덮고, 다 끝난 대목만 */
const covered = (book: SalesBook, from: string, to: string, end: string) => !!book.posFirst && from >= book.posFirst && to <= end;

/** 해마다 같은 대목 (오래된 순) */
export function peakHistory(book: SalesBook, window: PeakWindow, end: string): PeakYear[] {
  if (!book.posFirst) return [];
  const out: PeakYear[] = [];
  for (let year = Number(book.posFirst.slice(0, 4)); year <= Number(end.slice(0, 4)) + 1; year++) {
    const { from, to } = occurrence(window, year);
    if (!covered(book, from, to, end)) continue;
    const days: { date: string; total: number }[] = [];
    for (let date = from; date <= to; date = addDaysToKey(date, 1)) days.push({ date, total: totalOf(sumRange(book, date, date)) });
    const total = days.reduce((s, d) => s + d.total, 0);
    const topDays = [...days].sort((a, b) => b.total - a.total).slice(0, window.top);
    const top = topDays.reduce((s, d) => s + d.total, 0);
    const prev = out[out.length - 1];
    const linked = prev && prev.year === year - 1 ? prev : null;
    out.push({
      year,
      from,
      to,
      total,
      top,
      rest: total - top,
      topDays: topDays.sort((a, b) => a.date.localeCompare(b.date)),
      totalRate: linked ? changeRate(total, linked.total) : null,
      topRate: linked ? changeRate(top, linked.top) : null,
      restRate: linked ? changeRate(total - top, linked.rest) : null,
    });
  }
  return out;
}

/** from~to 매출을 1년 전 같은 기간과 비교 (%) — 1년 전 포스 자료가 없으면 null */
function yearOverYear(book: SalesBook, from: string, to: string) {
  const prevFrom = sameDayLastYear(from);
  if (!book.posFirst || prevFrom < book.posFirst) return null;
  return changeRate(totalOf(sumRange(book, from, to)), totalOf(sumRange(book, prevFrom, sameDayLastYear(to))));
}

export type Growth = { label: string; from: string; to: string; rate: number | null };

/** 최근 1년(365일) · 최근 3달(91일) 성장률 */
export function baselineGrowth(book: SalesBook, end: string): { annual: Growth; recent: Growth } {
  const annualFrom = addDaysToKey(sameDayLastYear(end), 1);
  const recentFrom = addDaysToKey(end, -90);
  return {
    annual: { label: "최근 1년", from: annualFrom, to: end, rate: yearOverYear(book, annualFrom, end) },
    recent: { label: "최근 3달", from: recentFrom, to: end, rate: yearOverYear(book, recentFrom, end) },
  };
}

/** 가장 최근에 끝난 기본 대목의 상위일 성장률 (예: 2026 어버이날 상위 3일 +18.6%) */
export function latestPeakTopGrowth(book: SalesBook, end: string) {
  let best: { label: string; year: number; to: string; top: number; rate: number } | null = null;
  for (const preset of peakPresets) {
    const last = [...peakHistory(book, preset, end)].reverse().find((y) => y.topRate !== null);
    if (last && last.topRate !== null && (!best || last.to > best.to)) {
      best = { label: preset.label, year: last.year, to: last.to, top: preset.top, rate: last.topRate };
    }
  }
  return best;
}

export type Scenario = { id: "low" | "mid" | "high"; label: string; topRate: number; restRate: number; total: number; rate: number };

export type PeakForecast = {
  window: PeakWindow;
  history: PeakYear[];
  /** 예측할 대목 */
  next: { year: number; from: string; to: string };
  /** 기준으로 삼은 지난 대목 (가장 최근) — 없으면 예측 못 함 */
  base: PeakYear | null;
  growth: { annual: Growth; recent: Growth };
  latestPeak: ReturnType<typeof latestPeakTopGrowth>;
  scenarios: Scenario[];
};

export function forecastPeak(book: SalesBook, window: PeakWindow, end: string): PeakForecast {
  const history = peakHistory(book, window, end);
  const next = nextOccurrence(window, end);
  const base = history[history.length - 1] ?? null;
  const growth = baselineGrowth(book, end);
  const latestPeak = latestPeakTopGrowth(book, end);
  const scenarios: Scenario[] = [];
  if (base) {
    const pick = (values: (number | null | undefined)[]) => {
      const list = values.filter((v): v is number => typeof v === "number" && Number.isFinite(v));
      return list.length ? list : [0];
    };
    const tops = pick([base.topRate, latestPeak?.rate]);
    const rests = pick([growth.annual.rate, growth.recent.rate]);
    const avg = (list: number[]) => list.reduce((s, v) => s + v, 0) / list.length;
    const make = (id: Scenario["id"], label: string, topRate: number, restRate: number): Scenario => {
      const total = base.top * (1 + topRate / 100) + base.rest * (1 + restRate / 100);
      return { id, label, topRate, restRate, total, rate: changeRate(total, base.total) ?? 0 };
    };
    scenarios.push(
      make("low", "낮게", Math.min(...tops), Math.min(...rests)),
      make("mid", "기준", avg(tops), avg(rests)),
      make("high", "높게", Math.max(...tops), Math.max(...rests)),
    );
  }
  return { window, history, next, base, growth, latestPeak, scenarios };
}

export type PriceBand = { label: string; qty: number; amount: number };

const bands: { label: string; below: number }[] = [
  { label: "1만 원 이하", below: 15_000 },
  { label: "1.5~2.5만 원", below: 30_000 },
  { label: "3~4만 원", below: 50_000 },
  { label: "5~9만 원", below: 100_000 },
  { label: "10만 원 이상", below: Infinity },
];

/** 포스 꽃 상품(생화○○. / 꽃다발○○.) 금액대별 판매 개수 — 이름 숫자 × 1000원 = 금액 */
export function flowerPriceBands(pos: PosSalesData, from: string, to: string): PriceBand[] {
  const out = bands.map((b) => ({ label: b.label, qty: 0, amount: 0 }));
  for (const [date, day] of Object.entries(pos.days)) {
    if (date < from || date > to) continue;
    for (const [name, [qty, amount]] of Object.entries(day.items)) {
      const match = /^(생화|꽃다발)(\d+)\.?$/.exec(name.trim());
      if (!match) continue;
      const price = Number(match[2]) * 1000;
      const index = bands.findIndex((b) => price < b.below);
      out[index].qty += qty;
      out[index].amount += amount;
    }
  }
  return out.filter((b) => b.qty > 0);
}
