import Link from "next/link";
import type { ReactNode } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import PeakForecastCard from "@/components/admin/PeakForecastCard";
import PosSalesUpload from "@/components/admin/PosSalesUpload";
import { GroupedBars, SimpleBars, StackedBars, YearTrendChart } from "@/components/admin/SalesCharts";
import { addDaysToKey, parseDateKey } from "@/lib/date";
import { flowerPriceBands, forecastPeak, resolvePeak } from "@/lib/peakForecast";
import { emptyPosSales, posCoverage } from "@/lib/posSales";
import {
  buildSalesBook,
  changeRate,
  compareMonth,
  compareWeek,
  compareYear,
  posHours,
  posItemChanges,
  recentMonthsBySource,
  reservationSale,
  sameDayLastYear,
  sourceLabels,
  sourceOrder,
  sumDeliveryFees,
  sumRange,
  totalOf,
  weekDaily,
  weekdayAverages,
  weekStartOf,
  yearlyMonthly,
  type Comparison,
} from "@/lib/salesAnalysis";
import { toNowInTimeZone } from "@/lib/time";
import { requireAdmin } from "@/server/auth";
import { readPosSales } from "@/server/posSales";
import { listAllReservations } from "@/server/reservations";

/** 통합 매출 — 페이히어 포스 + 사이트·매장 예약 + 네이버 예약, 전년·지난주 대비, 해마다 추이 (2026-12-14 사용자 요청, 매장 전용) */

const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];
const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
const manwon = (n: number) => {
  const v = Math.round(n / 10_000);
  return `${v.toLocaleString("ko-KR")}만 원`;
};
const shortDate = (key: string) => {
  const d = parseDateKey(key);
  return `${d.getMonth() + 1}/${d.getDate()}(${["일", "월", "화", "수", "목", "금", "토"][d.getDay()]})`;
};
const range = (from: string, to: string) => (from === to ? shortDate(from) : `${shortDate(from)}~${shortDate(to)}`);

function Card({ title, note, right, children }: { title: string; note?: ReactNode; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white px-4 py-3.5">
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-[15px] font-extrabold text-ink">{title}</h2>
        {right}
      </div>
      {note && <p className="mt-0.5 text-[12px] text-sub">{note}</p>}
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

function Change({ rate, diff }: { rate: number | null; diff?: number }) {
  if (rate === null) return <span className="text-sub">비교 자료 없음</span>;
  const up = rate >= 0;
  return (
    <span className={`font-bold ${up ? "text-up" : "text-down"}`}>
      {up ? "▲" : "▼"} {Math.abs(rate).toFixed(1)}%
      {diff !== undefined && <span className="ml-1 font-semibold">({diff >= 0 ? "+" : "−"}{manwon(Math.abs(diff))})</span>}
    </span>
  );
}

function HeroTile({ title, comparison }: { title: string; comparison: Comparison }) {
  return (
    <div className="rounded-xl bg-panel px-3 py-3">
      <p className="text-[12px] text-sub">
        {title} · {range(comparison.from, comparison.to)}
      </p>
      <p className="mt-0.5 text-[22px] font-extrabold leading-tight text-ink">{manwon(comparison.current)}</p>
      <ul className="mt-1.5 space-y-0.5 text-[12.5px]">
        {comparison.versus.map((v) => (
          <li key={v.label} className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="text-body">{v.label} 대비</span>
            <Change rate={v.rate} diff={v.rate === null ? undefined : comparison.current - v.total} />
          </li>
        ))}
      </ul>
    </div>
  );
}

export default async function SalesPage({ searchParams }: { searchParams: Promise<{ week?: string; peak?: string; pf?: string; pt?: string; top?: string }> }) {
  const email = await requireAdmin();
  const params = await searchParams;
  const [pos, reservations] = await Promise.all([
    readPosSales().catch(() => emptyPosSales),
    listAllReservations().catch(() => []),
  ]);
  const today = toNowInTimeZone(new Date()).dateKey;
  const coverage = posCoverage(pos);
  // 어제까지(오늘은 아직 안 끝남) + 포스 매출을 올린 마지막 날까지만 비교 (그 뒤는 포스 매출을 모르니까). 예약은 앞으로 받을 날도 있어서 잘라야 함
  const yesterday = addDaysToKey(today, -1);
  const end = coverage && coverage.last < yesterday ? coverage.last : yesterday;
  const book = buildSalesBook(pos, reservations);

  // 처음 열면 다 끝난 가장 최근 주(월~일) — 페이히어 리포트와 같음. 진행 중인 주는 [다음 주 ›]로
  const latestWeek = weekStartOf(end);
  const lastFullWeek = addDaysToKey(latestWeek, 6) === end ? latestWeek : addDaysToKey(latestWeek, -7);
  const weekStart = params.week && /^\d{4}-\d{2}-\d{2}$/.test(params.week) ? weekStartOf(params.week) : lastFullWeek;
  const safeWeek = weekStart > latestWeek ? latestWeek : weekStart;
  const week = compareWeek(book, safeWeek, end);
  const month = compareMonth(book, end.slice(0, 7), end);
  const year = compareYear(book, Number(end.slice(0, 4)), end);

  const daily = weekDaily(book, safeWeek, end);
  const weekEnd = week.to;
  const prevFrom = addDaysToKey(safeWeek, -7);
  const prevTo = addDaysToKey(weekEnd, -7);
  const weekBySource = sumRange(book, safeWeek, weekEnd);
  const prevBySource = sumRange(book, prevFrom, prevTo);

  const items = posItemChanges(pos, safeWeek, weekEnd, prevFrom, prevTo);
  const risers = [...items].filter((i) => i.diff > 0).sort((a, b) => b.diff - a.diff).slice(0, 5);
  const fallers = [...items].filter((i) => i.diff < 0).sort((a, b) => a.diff - b.diff).slice(0, 5);
  const topItems = [...items].sort((a, b) => b.current - a.current).slice(0, 8);

  const years = yearlyMonthly(book, end);
  const recent = recentMonthsBySource(book, end, 12);
  const weekdays = weekdayAverages(book, end, 8);
  const hours = posHours(pos, safeWeek, weekEnd);
  const newest = years[years.length - 1];
  // 마지막 달이 아직 안 끝났으면(말일 전) 그 달 — 그래프에서 점선
  const partialMonth = addDaysToKey(end, 1).slice(5, 7) === end.slice(5, 7) ? Number(end.slice(5, 7)) - 1 : null;
  const previousYear = years[years.length - 2];

  // 매출에서 뺀 카카오퀵 배송비 (2026-12-30 사용자 요청 A안) — 받는 날 기준
  const feeRows = [
    { label: `주간 (${range(safeWeek, weekEnd)})`, ...sumDeliveryFees(book.deliveryFees, safeWeek, weekEnd) },
    { label: "이번 달", ...sumDeliveryFees(book.deliveryFees, `${end.slice(0, 7)}-01`, end) },
    { label: "올해 누적", ...sumDeliveryFees(book.deliveryFees, `${end.slice(0, 4)}-01-01`, end) },
    { label: "앞으로 받을 예약", ...sumDeliveryFees(book.deliveryFees, addDaysToKey(end, 1), "9999-12-31") },
  ];
  const feeAll = sumDeliveryFees(book.deliveryFees, "0000-01-01", "9999-12-31");

  // 대목 예측 — 고른 대목(없으면 가장 먼저 다가오는 대목)
  const peak = forecastPeak(book, resolvePeak(params, end), end);
  const peakBands = peak.base ? flowerPriceBands(pos, peak.base.from, peak.base.to) : [];
  const booked = { count: 0, amount: 0 };
  for (const reservation of reservations) {
    const date = reservation.request.date;
    if (date < peak.next.from || date > peak.next.to) continue;
    const sale = reservationSale(reservation);
    if (!sale || sale === "pos") continue;
    booked.count += 1;
    booked.amount += sale.amount;
  }
  // 주 이동 링크에서 고른 대목 유지
  const peakParams = Object.fromEntries((["peak", "pf", "pt", "top"] as const).filter((k) => params[k]).map((k) => [k, params[k]!]));
  const weekHref = (week: string) => `/admin/sales?${new URLSearchParams({ ...peakParams, week }).toString()}`;

  // 전년 같은 기간 — 작년 자료가 중간(가게 연 날)부터면 겹치는 기간만 비교 (예: 2025년 8/13~12/31 vs 2024년 8/13~12/31)
  const yearRows = years.map((y, i) => {
    const prev = years[i - 1];
    if (!prev) return { ...y, rate: null, diff: 0, compareFrom: null as string | null };
    const prevStartThisYear = `${y.year}${prev.first.slice(4)}`;
    const compareFrom = prevStartThisYear > y.first ? prevStartThisYear : y.first;
    if (compareFrom > y.last) return { ...y, rate: null, diff: 0, compareFrom: null };
    const current = totalOf(sumRange(book, compareFrom, y.last));
    const before = totalOf(sumRange(book, sameDayLastYear(compareFrom), sameDayLastYear(y.last)));
    return { ...y, rate: changeRate(current, before), diff: current - before, compareFrom: compareFrom > y.first ? compareFrom : null };
  });

  return (
    <>
      <AdminHeader email={email} />
      <main className="mx-auto max-w-3xl space-y-3 px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[18px] font-extrabold text-ink">📈 통합 매출</h1>
          <Link href="/admin" className="text-[13px] font-semibold text-brand-dark">
            ‹ 예약 목록
          </Link>
        </div>
        <p className="text-[12.5px] text-sub">
          페이히어 포스(키오스크·카운터) + 사이트·매장 예약 + 네이버 예약을 합친 실매출이에요.{" "}
          {coverage ? `포스 매출은 ${coverage.last}까지 들어 있어서 그날까지로 비교해요.` : "포스 매출이 아직 없어요 — 아래에서 엑셀을 올려 주세요."}
        </p>

        {!coverage && <PosSalesUpload coverage={coverage} />}

        <div className="grid gap-2 sm:grid-cols-3">
          <HeroTile title={week.to < addDaysToKey(safeWeek, 6) ? "이번 주(진행 중)" : "주간"} comparison={week} />
          <HeroTile title="이번 달" comparison={month} />
          <HeroTile title="올해 누적" comparison={year} />
        </div>
        <p className="text-[11.5px] text-sub">
          진행 중인 주·달·해는 같은 날짜까지만 비교해요(예: 이번 주가 수요일까지면 지난주도 수요일까지). 작년 같은 주 = 52주 전 같은 요일.
        </p>

        <Card
          title="🚚 카카오퀵 배송비 (매출에서 뺌)"
          note="손님이 예약할 때 함께 결제한 퀵 배송비예요. 퀵 회사에 그대로 내는 돈이라 위 매출·아래 그래프·고객 분석에 넣지 않고 여기 따로 모아요. 받는 날 기준, 취소·입금 전 예약은 빼요."
        >
          {feeAll.count === 0 ? (
            <p className="text-[13px] text-sub">아직 배송비를 함께 결제한 예약이 없어요.</p>
          ) : (
            <table className="w-full text-[12.5px]">
              <tbody>
                {feeRows.map((row) => (
                  <tr key={row.label} className="border-b border-line last:border-0">
                    <td className="py-1 text-body">{row.label}</td>
                    <td className="py-1 text-right text-sub">{row.count}건</td>
                    <td className="py-1 text-right font-bold text-ink">{won(row.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {book.deliveryFees.inPos.count > 0 && (
            <p className="mt-2 text-[11.5px] font-semibold text-danger">
              ⚠️ 매장 단말기(포스)로 카드 결제한 예약 {book.deliveryFees.inPos.count}건의 배송비 {won(book.deliveryFees.inPos.amount)}은 포스 매출 안에
              들어 있어서 위 매출에서 빼지 못했어요.
            </p>
          )}
          <p className="mt-2 text-[11.5px] text-sub">
            세금 신고 때 이 돈을 매출로 볼지(대신 받은 돈으로 뺄 수 있는지)는 세무사님께 확인해 주세요. 토스 결제창에는 면세 금액으로 보내고 있어요.
          </p>
        </Card>

        <Card
          title={`주간 매출 · ${range(safeWeek, weekEnd)}`}
          note="이번 주와 지난주를 요일마다 비교해요. 막대를 누르면 금액이 나와요."
          right={
            <div className="flex shrink-0 gap-1 text-[12.5px] font-semibold">
              <Link prefetch={false} href={weekHref(addDaysToKey(safeWeek, -7))} className="rounded-lg bg-panel px-2 py-1 text-brand-dark">
                ‹ 앞 주
              </Link>
              {safeWeek < latestWeek && (
                <Link prefetch={false} href={weekHref(addDaysToKey(safeWeek, 7))} className="rounded-lg bg-panel px-2 py-1 text-brand-dark">
                  다음 주 ›
                </Link>
              )}
            </div>
          }
        >
          <GroupedBars
            seriesLabels={["이번 주", "지난주"]}
            groups={daily.map((d, i) => ({ label: `${WEEKDAYS[i]} ${Number(d.date.slice(8))}일`, values: [d.current, d.previous] }))}
          />
          <table className="mt-3 w-full text-[12.5px]">
            <thead>
              <tr className="border-b border-line text-left text-sub">
                <th className="py-1 font-semibold">경로</th>
                <th className="py-1 text-right font-semibold">이번 주</th>
                <th className="py-1 text-right font-semibold">지난주</th>
                <th className="py-1 text-right font-semibold">증감</th>
              </tr>
            </thead>
            <tbody>
              {sourceOrder.map((id) => (
                <tr key={id} className="border-b border-line/60">
                  <td className="py-1 text-body">{sourceLabels[id]}</td>
                  <td className="py-1 text-right text-ink">{won(weekBySource[id])}</td>
                  <td className="py-1 text-right text-body">{won(prevBySource[id])}</td>
                  <td className="py-1 text-right">
                    <Change rate={changeRate(weekBySource[id], prevBySource[id])} />
                  </td>
                </tr>
              ))}
              <tr>
                <td className="py-1 font-bold text-ink">합계</td>
                <td className="py-1 text-right font-bold text-ink">{won(totalOf(weekBySource))}</td>
                <td className="py-1 text-right text-body">{won(totalOf(prevBySource))}</td>
                <td className="py-1 text-right">
                  <Change rate={changeRate(totalOf(weekBySource), totalOf(prevBySource))} />
                </td>
              </tr>
            </tbody>
          </table>
        </Card>

        <Card title="상품 판매 변화 (포스)" note={`${range(safeWeek, weekEnd)} vs 지난주 같은 요일까지 · 할인 전 주문 금액`}>
          <div className="grid gap-3 sm:grid-cols-2">
            {[
              { title: "많이 늘었어요", rows: risers },
              { title: "줄었어요", rows: fallers },
            ].map((block) => (
              <div key={block.title}>
                <p className="mb-1 text-[12.5px] font-bold text-ink">{block.title}</p>
                {block.rows.length === 0 ? (
                  <p className="text-[12.5px] text-sub">없어요</p>
                ) : (
                  <ul className="space-y-0.5 text-[12.5px]">
                    {block.rows.map((row) => (
                      <li key={row.name} className="flex justify-between gap-2">
                        <span className="truncate text-body">{row.name}</span>
                        <span className={`shrink-0 font-semibold ${row.diff >= 0 ? "text-up" : "text-down"}`}>
                          {row.diff >= 0 ? "▲" : "▼"} {manwon(Math.abs(row.diff))}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
          {topItems.length > 0 && (
            <>
              <p className="mb-1 mt-3 text-[12.5px] font-bold text-ink">이번 주 많이 팔린 상품</p>
              <ul className="grid gap-x-4 gap-y-0.5 text-[12.5px] sm:grid-cols-2">
                {topItems.map((row) => (
                  <li key={row.name} className="flex justify-between gap-2">
                    <span className="truncate text-body">{row.name}</span>
                    <span className="shrink-0 text-ink">
                      {row.qty}개 · {won(row.current)}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </Card>

        {years.length > 0 && (
          <Card
            title="해마다 매출 추이"
            note="달마다 매출을 해마다 선으로 겹쳐 봐요. 같은 달에 손가락·마우스를 올리면 해마다 금액과 전년 대비가 나와요."
          >
            <YearTrendChart series={years} partialMonth={partialMonth} />
            {partialMonth !== null && (
              <p className="mt-1 text-[11.5px] text-sub">
                점선 = 아직 다 안 끝난 달({partialMonth + 1}월은 {Number(end.slice(8))}일까지).
              </p>
            )}
            <table className="mt-3 w-full text-[12.5px]">
              <thead>
                <tr className="border-b border-line text-left text-sub">
                  <th className="py-1 font-semibold">해</th>
                  <th className="py-1 font-semibold">기간</th>
                  <th className="py-1 text-right font-semibold">매출</th>
                  <th className="py-1 text-right font-semibold">전년 같은 기간 대비</th>
                </tr>
              </thead>
              <tbody>
                {yearRows.map((y) => (
                  <tr key={y.year} className="border-b border-line/60">
                    <td className="py-1 font-bold text-ink">{y.year}년</td>
                    <td className="py-1 text-body">
                      {Number(y.first.slice(5, 7))}/{Number(y.first.slice(8))}~{Number(y.last.slice(5, 7))}/{Number(y.last.slice(8))}
                    </td>
                    <td className="py-1 text-right text-ink">{won(y.total)}</td>
                    <td className="py-1 text-right">
                      <Change rate={y.rate} diff={y.rate === null ? undefined : y.diff} />
                      {y.compareFrom && y.rate !== null && (
                        <span className="block text-[11px] text-sub">
                          {Number(y.compareFrom.slice(5, 7))}/{Number(y.compareFrom.slice(8))}~{Number(y.last.slice(5, 7))}/{Number(y.last.slice(8))}만 비교
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <details className="mt-2">
              <summary className="cursor-pointer text-[12.5px] font-semibold text-brand-dark">달별 표로 보기</summary>
              <div className="mt-1.5 overflow-x-auto">
                <table className="w-full min-w-[420px] text-[12px]">
                  <thead>
                    <tr className="border-b border-line text-left text-sub">
                      <th className="py-1 font-semibold">달</th>
                      {years.map((y) => (
                        <th key={y.year} className="py-1 text-right font-semibold">
                          {y.year}
                        </th>
                      ))}
                      {previousYear && <th className="py-1 text-right font-semibold">전년 대비</th>}
                    </tr>
                  </thead>
                  <tbody>
                    {Array.from({ length: 12 }, (_, m) => (
                      <tr key={m} className="border-b border-line/60">
                        <td className="py-1 text-body">{m + 1}월</td>
                        {years.map((y) => (
                          <td key={y.year} className="py-1 text-right text-ink">
                            {y.months[m] === null ? "-" : manwon(y.months[m]!)}
                          </td>
                        ))}
                        {previousYear && newest && (
                          <td className="py-1 text-right">
                            {newest.months[m] === null || !previousYear.months[m] ? (
                              <span className="text-sub">-</span>
                            ) : (
                              <Change rate={changeRate(newest.months[m]!, previousYear.months[m]!)} />
                            )}
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
                <p className="mt-1 text-[11.5px] text-sub">이번 달은 {end}까지라 지난해 같은 달 전체와 비교하면 적게 보여요(위 &quot;이번 달&quot; 칸은 같은 날짜까지 비교).</p>
              </div>
            </details>
          </Card>
        )}

        <PeakForecastCard
          forecast={peak}
          bands={peakBands}
          booked={booked}
          keep={params.week ? { week: params.week } : {}}
          current={{ pf: params.pf, pt: params.pt }}
        />

        <Card title="최근 12달 매출 경로" note="포스(키오스크·카운터)와 예약이 각각 얼마인지 달마다 쌓아서 봐요.">
          <StackedBars
            seriesLabels={sourceOrder.map((id) => sourceLabels[id])}
            bars={recent.map((m) => ({ label: `${Number(m.month.slice(5))}월`, values: sourceOrder.map((id) => m.sales[id]) }))}
          />
        </Card>

        <div className="space-y-3">
          <Card title="요일별 평균" note={`최근 8주 (${range(weekdays.from, weekdays.to)})`}>
            <SimpleBars ariaLabel="요일별 평균 매출" bars={weekdays.averages.map((value, i) => ({ label: WEEKDAYS[i], value, note: "평균 매출" }))} />
          </Card>
          <Card title="시간대별 (포스)" note={`${range(safeWeek, weekEnd)} · 결제한 시각`}>
            <SimpleBars ariaLabel="시간대별 포스 매출" bars={hours.map((value, h) => ({ label: `${h}시`, value }))} />
          </Card>
        </div>

        <p className="text-[11.5px] text-sub">
          · 예약 매출은 꽃 받는 날 기준, 취소·입금 전 예약은 빼요. · 사이트·매장 예약 중 카드 결제(온라인 결제 제외) {book.cardInPos.count}건 ·{" "}
          {won(book.cardInPos.amount)}은 페이히어 단말기로 결제해 포스 매출에 이미 들어 있다고 보고 뺐어요. · 네이버 예약은 손님이 실제로 낸 금액.
        </p>

        {coverage && <PosSalesUpload coverage={coverage} />}
      </main>
    </>
  );
}
