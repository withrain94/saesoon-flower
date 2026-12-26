import Link from "next/link";
import type { ReactNode } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import { SimpleBars, StackedBars } from "@/components/admin/SalesCharts";
import TrafficHeatmap from "@/components/admin/TrafficHeatmap";
import { addDaysToKey, parseDateKey } from "@/lib/date";
import { emptyPosSales, posCoverage } from "@/lib/posSales";
import {
  QUIET_FROM_HOUR,
  QUIET_TO_HOUR,
  WEEKDAY_LABELS,
  averageGrid,
  buildTrafficBook,
  busiestSlots,
  hourLabel,
  hourlyAverages,
  peakHourByWeekday,
  quietestSlots,
  slotValue,
  trafficSourceLabels,
  trafficSources,
  weekdayAveragesOf,
  type Metric,
  type RankedSlot,
} from "@/lib/trafficAnalysis";
import { toNowInTimeZone } from "@/lib/time";
import { requireAdmin } from "@/server/auth";
import { readPosSales } from "@/server/posSales";
import { listAllReservations } from "@/server/reservations";

/** 시간대 분석 — 요일·시간대별 손님 수·매출, 붐비는 때·한가한 때 (2026-12-26 사용자 요청, 매장 전용) */

const PERIODS = [
  { weeks: 4, label: "4주" },
  { weeks: 8, label: "8주" },
  { weeks: 13, label: "3달" },
  { weeks: 26, label: "6달" },
  { weeks: 52, label: "1년" },
];

const people = (n: number) => `${n >= 10 ? Math.round(n).toLocaleString("ko-KR") : (Math.round(n * 10) / 10).toString()}명`;
const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
const valueText = (n: number, metric: Metric) => (metric === "customers" ? people(n) : won(n));
const shortDate = (key: string) => {
  const d = parseDateKey(key);
  return `${d.getMonth() + 1}/${d.getDate()}(${["일", "월", "화", "수", "목", "금", "토"][d.getDay()]})`;
};
const slotText = (s: RankedSlot) => `${WEEKDAY_LABELS[s.weekday]}요일 ${hourLabel(s.hour)}`;

function Card({ title, note, children }: { title: string; note?: ReactNode; children: ReactNode }) {
  return (
    <section className="rounded-2xl bg-white px-4 py-3.5">
      <h2 className="text-[15px] font-extrabold text-ink">{title}</h2>
      {note && <p className="mt-0.5 text-[12px] text-sub">{note}</p>}
      <div className="mt-2.5">{children}</div>
    </section>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-panel px-3 py-2.5">
      <p className="text-[12px] text-sub">{label}</p>
      <p className="mt-0.5 text-[18px] font-extrabold leading-tight text-ink">{value}</p>
      {sub && <p className="mt-0.5 text-[12px] text-body">{sub}</p>}
    </div>
  );
}

function Toggle({ href, active, children }: { href: string; active: boolean; children: ReactNode }) {
  return (
    <Link
      href={href}
      prefetch={false}
      aria-current={active ? "page" : undefined}
      className={`rounded-full px-3 py-1.5 text-[13px] font-bold transition ${
        active ? "bg-brand text-white" : "border border-field bg-white text-body hover:border-brand"
      }`}
    >
      {children}
    </Link>
  );
}

function RankList({ title, slots, metric, tone }: { title: string; slots: RankedSlot[]; metric: Metric; tone: "busy" | "quiet" }) {
  return (
    <div className="rounded-xl bg-panel px-3 py-2.5">
      <p className="text-[13px] font-extrabold text-ink">{title}</p>
      {slots.length === 0 ? (
        <p className="mt-1 text-[12.5px] text-sub">자료가 없어요</p>
      ) : (
        <ol className="mt-1 space-y-0.5 text-[13px]">
          {slots.map((s, i) => (
            <li key={`${s.weekday}-${s.hour}`} className="flex items-baseline justify-between gap-2">
              <span className="text-body">
                <span className={`mr-1 font-bold ${tone === "busy" ? "text-brand-dark" : "text-sub"}`}>{i + 1}</span>
                {slotText(s)}
              </span>
              <span className="font-semibold tabular-nums text-ink">{valueText(s.value, metric)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export default async function TrafficPage({
  searchParams,
}: {
  searchParams: Promise<{ weeks?: string; metric?: string; delivery?: string }>;
}) {
  const email = await requireAdmin();
  const params = await searchParams;
  const weeks = PERIODS.find((p) => String(p.weeks) === params.weeks)?.weeks ?? 8;
  const metric: Metric = params.metric === "sales" ? "sales" : "customers";
  const withDelivery = params.delivery === "1";

  const [pos, reservations] = await Promise.all([
    readPosSales().catch(() => emptyPosSales),
    listAllReservations().catch(() => []),
  ]);
  const today = toNowInTimeZone(new Date()).dateKey;
  const yesterday = addDaysToKey(today, -1);
  const coverage = posCoverage(pos);
  // 매장 결제(포스)는 엑셀을 올린 날까지만 알아서, 그날까지만 봄 (그 뒤를 넣으면 손님이 갑자기 준 것처럼 보임)
  const end = coverage && coverage.last < yesterday ? coverage.last : yesterday;
  const from = addDaysToKey(end, -(weeks * 7) + 1);
  const book = buildTrafficBook(pos, reservations, from, end);

  const grid = averageGrid(book, metric, withDelivery);
  const busiest = busiestSlots(grid, 5);
  const quietest = quietestSlots(grid, 5);
  const peaks = peakHourByWeekday(grid);
  const hourly = hourlyAverages(book, metric);
  const weekdayAvg = weekdayAveragesOf(book, metric, withDelivery);
  const busiestDay = weekdayAvg.reduce((best, v, i) => (v > weekdayAvg[best] ? i : best), 0);
  const quietestDay = weekdayAvg.reduce((best, v, i) => (v < weekdayAvg[best] ? i : best), 0);
  const hourTotals = hourly.pos.map((_, h) => hourly.pos[h] + hourly.pickup[h] + (withDelivery ? hourly.delivery[h] : 0));
  const busiestHour = hourTotals.reduce((best, v, i) => (v > hourTotals[best] ? i : best), 0);

  const dayCount = book.days.length || 1;
  const totalCustomers = book.days.reduce((s, d) => s + slotValue(d.slot, "customers", withDelivery), 0);
  const totalSales = book.days.reduce((s, d) => s + slotValue(d.slot, "sales", true), 0);

  // 일자별 — 3달까지는 하루씩, 그보다 길면 한 주씩 묶음
  const byWeek = weeks > 13;
  const sources = trafficSources.filter((s) => withDelivery || s !== "delivery");
  const dailyBars: { label: string; values: number[] }[] = [];
  for (let i = 0; i < book.days.length; i += byWeek ? 7 : 1) {
    const chunk = book.days.slice(i, i + (byWeek ? 7 : 1));
    dailyBars.push({
      label: byWeek ? `${shortDate(chunk[0].date)}주` : shortDate(chunk[0].date),
      values: sources.map((s) => chunk.reduce((sum, d) => sum + d.slot[s][metric], 0)),
    });
  }
  const busiestDates = [...book.days]
    .map((d) => ({ date: d.date, value: slotValue(d.slot, metric, withDelivery) }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5);

  const query = (next: Partial<{ weeks: number; metric: Metric; delivery: boolean }>) => {
    const w = next.weeks ?? weeks;
    const m = next.metric ?? metric;
    const d = next.delivery ?? withDelivery;
    return `/admin/traffic?weeks=${w}&metric=${m}${d ? "&delivery=1" : ""}`;
  };
  const metricWord = metric === "customers" ? "손님 수" : "매출";
  const who = withDelivery ? "매장 손님 + 배송 예약" : "매장 손님(포스 결제 + 예약 픽업)";

  return (
    <>
      <AdminHeader email={email} />
      <main className="mx-auto max-w-3xl space-y-3 px-4 py-4">
        <div>
          <h1 className="text-[19px] font-extrabold text-ink">⏰ 시간대 분석</h1>
          <p className="mt-0.5 text-[12.5px] text-sub">
            {shortDate(from)} ~ {shortDate(end)} ({dayCount}일) · {who} · 하루 평균
          </p>
        </div>

        {/* 고르기 — 기간 · 손님 수/매출 · 배송 포함 */}
        <div className="space-y-2 rounded-2xl bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 w-10 text-[12.5px] font-bold text-sub">기간</span>
            {PERIODS.map((p) => (
              <Toggle key={p.weeks} href={query({ weeks: p.weeks })} active={p.weeks === weeks}>
                {p.label}
              </Toggle>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 w-10 text-[12.5px] font-bold text-sub">보기</span>
            <Toggle href={query({ metric: "customers" })} active={metric === "customers"}>
              👥 손님 수
            </Toggle>
            <Toggle href={query({ metric: "sales" })} active={metric === "sales"}>
              💰 매출
            </Toggle>
            <Toggle href={query({ delivery: !withDelivery })} active={withDelivery}>
              🚚 배송 예약 포함
            </Toggle>
          </div>
        </div>

        {/* 요약 */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile label="하루 평균 손님" value={people(totalCustomers / dayCount)} sub={`기간 합계 ${totalCustomers.toLocaleString("ko-KR")}명`} />
          <Tile label="하루 평균 매출" value={`${Math.round(totalSales / dayCount / 10_000).toLocaleString("ko-KR")}만 원`} sub="포스 + 예약(배송 포함)" />
          <Tile label="가장 붐비는 때" value={busiest[0] ? slotText(busiest[0]) : "-"} sub={busiest[0] ? `평균 ${valueText(busiest[0].value, metric)}` : undefined} />
          <Tile
            label={`가장 한가한 때 (${QUIET_FROM_HOUR}~${QUIET_TO_HOUR}시대)`}
            value={quietest[0] ? slotText(quietest[0]) : "-"}
            sub={quietest[0] ? `평균 ${valueText(quietest[0].value, metric)}` : undefined}
          />
        </div>

        <Card
          title={`🗓 요일 × 시간대 ${metricWord}`}
          note={`색이 진할수록 붐벼요. 칸 숫자 = 그 요일·그 시간대의 하루 평균 ${metric === "customers" ? "손님 수" : "매출(만 원)"} · 가로 숫자는 시(0~23시)`}
        >
          <TrafficHeatmap grid={grid} unit={metric === "customers" ? "count" : "won"} />
        </Card>

        <div className="grid gap-2 sm:grid-cols-2">
          <RankList title="🔥 가장 붐비는 때 TOP 5" slots={busiest} metric={metric} tone="busy" />
          <RankList title={`😌 가장 한가한 때 TOP 5 (${QUIET_FROM_HOUR}~${QUIET_TO_HOUR}시대)`} slots={quietest} metric={metric} tone="quiet" />
        </div>

        <Card title="요일마다 가장 붐비는 시간" note="직원 배치·꽃 미리 만들어 둘 시간 참고">
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-[13px] sm:grid-cols-4">
            {peaks.map((p, weekday) => (
              <li key={weekday} className="flex items-baseline justify-between gap-2">
                <span className={`font-bold ${weekday >= 5 ? "text-brand-dark" : "text-body"}`}>{WEEKDAY_LABELS[weekday]}</span>
                <span className="text-ink">{p ? `${hourLabel(p.hour)} · ${valueText(p.value, metric)}` : "-"}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card
          title={`⏱ 시간대별 ${metricWord} (하루 평균)`}
          note={`가장 많은 시간: ${hourLabel(busiestHour)} · 막대를 누르면 경로별 숫자`}
        >
          <StackedBars
            bars={hourly.pos.map((_, h) => ({ label: `${h}시`, values: sources.map((s) => hourly[s][h]) }))}
            seriesLabels={sources.map((s) => trafficSourceLabels[s])}
            unit={metric === "customers" ? "count" : "won"}
            ariaLabel={`시간대별 하루 평균 ${metricWord}`}
            labelStep={3}
          />
        </Card>

        <Card
          title={`📅 요일별 ${metricWord} (하루 평균)`}
          note={`가장 붐비는 요일 ${WEEKDAY_LABELS[busiestDay]}요일 · 가장 한가한 요일 ${WEEKDAY_LABELS[quietestDay]}요일`}
        >
          <SimpleBars
            bars={weekdayAvg.map((value, i) => ({ label: WEEKDAY_LABELS[i], value }))}
            ariaLabel={`요일별 하루 평균 ${metricWord}`}
            unit={metric === "customers" ? "count" : "won"}
          />
        </Card>

        <Card
          title={byWeek ? `📈 주별 ${metricWord}` : `📈 일자별 ${metricWord}`}
          note={byWeek ? "기간이 길어서 한 주(월~일)씩 묶었어요 · 막대를 누르면 숫자" : "막대를 누르면 그날 숫자"}
        >
          <StackedBars
            bars={dailyBars}
            seriesLabels={sources.map((s) => trafficSourceLabels[s])}
            unit={metric === "customers" ? "count" : "won"}
            ariaLabel={`${byWeek ? "주별" : "일자별"} ${metricWord}`}
            labelStep={Math.max(1, Math.ceil(dailyBars.length / 8))}
          />
          <p className="mt-2 text-[12.5px] font-bold text-ink">{metricWord} 많았던 날</p>
          <ol className="mt-0.5 grid grid-cols-1 gap-x-4 text-[13px] sm:grid-cols-2">
            {busiestDates.map((d, i) => (
              <li key={d.date} className="flex justify-between gap-2">
                <span className="text-body">
                  <span className="mr-1 font-bold text-brand-dark">{i + 1}</span>
                  {shortDate(d.date)}
                </span>
                <span className="font-semibold tabular-nums text-ink">{valueText(d.value, metric)}</span>
              </li>
            ))}
          </ol>
        </Card>

        <section className="rounded-2xl bg-white px-4 py-3 text-[12.5px] leading-relaxed text-body">
          <p className="font-bold text-ink">이렇게 셌어요</p>
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            <li>매장 결제(포스): 페이히어 결제 1건 = 손님 1명, 결제한 시각 기준 (환불 제외)</li>
            <li>예약 픽업·배송: 꽃 받는 시간 기준 · 취소·입금 전 예약은 뺌</li>
            <li>매출: 통합 매출과 같은 기준 — 카드(단말기)로 결제한 예약은 포스 매출에 이미 있어서 예약 매출로 다시 안 셈</li>
            <li>
              포스 자료는 {coverage ? `${shortDate(coverage.last)}까지` : "아직 없어요"} — 최신으로 보려면{" "}
              <Link href="/admin/sales" prefetch={false} className="font-semibold text-brand-dark underline">
                통합 매출
              </Link>
              에서 페이히어 엑셀을 올려 주세요
            </li>
            {book.posCountMissingDays > 0 && (
              <li className="font-semibold text-danger">
                {book.posCountMissingDays}일은 시간대별 결제 건수가 없어 손님 수에서 빠졌어요(매출은 들어 있음) — 그 기간 페이히어 엑셀을 한 번 더
                올리면 채워져요
              </li>
            )}
          </ul>
        </section>
      </main>
    </>
  );
}
