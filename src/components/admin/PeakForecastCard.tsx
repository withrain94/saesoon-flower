import Link from "next/link";
import { parseDateKey } from "@/lib/date";
import {
  peakPresets,
  type PeakForecast,
  type PriceBand,
} from "@/lib/peakForecast";

/** 통합 매출 화면의 "대목 예측" 칸 (2026-12-14 사용자 요청) — 계산은 lib/peakForecast */

const manwon = (n: number) =>
  `${Math.round(n / 10_000).toLocaleString("ko-KR")}만 원`;
const shortDate = (key: string) => {
  const d = parseDateKey(key);
  return `${d.getMonth() + 1}/${d.getDate()}(${["일", "월", "화", "수", "목", "금", "토"][d.getDay()]})`;
};
const period = (from: string, to: string) =>
  `${shortDate(from)}~${shortDate(to)}`;
const signed = (rate: number) =>
  `${rate >= 0 ? "+" : "−"}${Math.abs(rate).toFixed(1)}%`;

function Rate({ rate }: { rate: number | null }) {
  if (rate === null) return <span className="text-sub">-</span>;
  return (
    <span className={`font-bold ${rate >= 0 ? "text-up" : "text-down"}`}>
      {rate >= 0 ? "▲" : "▼"} {Math.abs(rate).toFixed(1)}%
    </span>
  );
}

type Props = {
  forecast: PeakForecast;
  bands: PriceBand[];
  /** 예측할 대목 기간에 이미 들어온 사이트·네이버 예약 */
  booked: { count: number; amount: number };
  /** 주소에 붙일 다른 값 (주간 위치 유지) */
  keep: Record<string, string>;
  /** 지금 주소의 대목 값 — 직접 입력 칸에 채움 */
  current: { pf?: string; pt?: string };
};

export default function PeakForecastCard({
  forecast,
  bands,
  booked,
  keep,
  current,
}: Props) {
  const { window, history, next, base, growth, latestPeak, scenarios } =
    forecast;
  const mid = scenarios.find((s) => s.id === "mid");
  const low = scenarios.find((s) => s.id === "low");
  const high = scenarios.find((s) => s.id === "high");
  const hrefFor = (peak: string) =>
    `/admin/sales?${new URLSearchParams({ ...keep, peak }).toString()}#peak`;
  const nextLabel = `${next.year}년 ${window.label}`;

  return (
    <section id="peak" className="scroll-mt-4 rounded-2xl bg-white px-4 py-3.5">
      <h2 className="text-[15px] font-extrabold text-ink">
        🎯 대목 예측 · {nextLabel}
      </h2>
      <p className="mt-0.5 text-[12px] text-sub">
        1년 평균 성장률과 대목 성장률은 달라요(평소 날은 줄어도 대목 당일은
        늘기도 해요). 그래서 대목을 <b>매출 큰 날 상위 {window.top}일</b>과{" "}
        <b>나머지 날</b>로 나눠 따로 예측해요.
      </p>

      <div className="mt-2 flex flex-wrap gap-1 text-[12.5px] font-semibold">
        {peakPresets.map((p) => (
          <Link
            key={p.id}
            prefetch={false}
            href={hrefFor(p.id)}
            className={`rounded-lg px-2 py-1 ${p.id === window.id ? "bg-brand text-white" : "bg-panel text-brand-dark"}`}
          >
            {p.label}
          </Link>
        ))}
      </div>
      <details className="mt-1.5" open={window.id === "custom"}>
        <summary className="cursor-pointer text-[12.5px] font-semibold text-brand-dark">
          기간 직접 입력
        </summary>
        <form
          method="get"
          action="/admin/sales#peak"
          className="mt-1.5 flex flex-wrap items-end gap-2 text-[12.5px]"
        >
          {Object.entries(keep).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          <input type="hidden" name="peak" value="custom" />
          <label className="flex flex-col text-sub">
            시작 (월-일)
            <input
              name="pf"
              required
              pattern="(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])"
              placeholder="12-23"
              defaultValue={current.pf ?? ""}
              className="w-20 rounded-lg border border-field px-2 py-1 text-ink"
            />
          </label>
          <label className="flex flex-col text-sub">
            끝 (월-일)
            <input
              name="pt"
              required
              pattern="(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])"
              placeholder="02-26"
              defaultValue={current.pt ?? ""}
              className="w-20 rounded-lg border border-field px-2 py-1 text-ink"
            />
          </label>
          <label className="flex flex-col text-sub">
            매출 큰 날 몇 일
            <input
              name="top"
              type="number"
              min={1}
              max={31}
              placeholder="자동"
              className="w-20 rounded-lg border border-field px-2 py-1 text-ink"
            />
          </label>
          <button
            type="submit"
            className="rounded-lg bg-brand px-3 py-1.5 font-semibold text-white"
          >
            보기
          </button>
        </form>
        <p className="mt-1 text-[11.5px] text-sub">
          예: 12-23 ~ 02-26 (사이트 졸업시즌). 끝이 시작보다 앞이면 해를 넘겨요.
        </p>
      </details>

      {/* 1) 해마다 같은 대목 비교 */}
      <p className="mb-1 mt-3 text-[12.5px] font-bold text-ink">
        ① 해마다 {window.label} 비교
      </p>
      {history.length === 0 ? (
        <p className="text-[12.5px] text-sub">
          이 기간의 포스 매출이 아직 없어요.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[440px] text-[12.5px]">
            <thead>
              <tr className="border-b border-line text-left text-sub">
                <th className="py-1 font-semibold">해 · 기간</th>
                <th className="py-1 text-right font-semibold">전체</th>
                <th className="py-1 text-right font-semibold">
                  매출 큰 {window.top}일
                </th>
                <th className="py-1 text-right font-semibold">나머지 날</th>
              </tr>
            </thead>
            <tbody>
              {history.map((y) => (
                <tr key={y.year} className="border-b border-line/60 align-top">
                  <td className="py-1 text-body">
                    <b className="text-ink">{y.year}</b>{" "}
                    <span className="text-[11.5px]">
                      {period(y.from, y.to)}
                    </span>
                  </td>
                  {[
                    [y.total, y.totalRate],
                    [y.top, y.topRate],
                    [y.rest, y.restRate],
                  ].map(([value, rate], i) => (
                    <td key={i} className="py-1 text-right">
                      <span className="text-ink">
                        {manwon(value as number)}
                      </span>
                      <span className="block text-[11.5px]">
                        <Rate rate={rate as number | null} />
                      </span>
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <ul className="mt-1.5 space-y-0.5 text-[12.5px]">
        <li className="flex justify-between gap-2">
          <span className="text-body">
            {growth.annual.label} 평균 (
            {period(growth.annual.from, growth.annual.to)})
          </span>
          <Rate rate={growth.annual.rate} />
        </li>
        <li className="flex justify-between gap-2">
          <span className="text-body">
            {growth.recent.label} (
            {period(growth.recent.from, growth.recent.to)})
          </span>
          <Rate rate={growth.recent.rate} />
        </li>
        {latestPeak && (
          <li className="flex justify-between gap-2">
            <span className="text-body">
              가장 최근 대목: {latestPeak.year} {latestPeak.label} 매출 큰{" "}
              {latestPeak.top}일
            </span>
            <Rate rate={latestPeak.rate} />
          </li>
        )}
      </ul>
      <p className="mt-0.5 text-[11.5px] text-sub">
        모두 작년 같은 기간 대비. 포스 + 사이트·네이버 예약 합계라 예약이 늘어난
        만큼 최근 성장률이 높게 나와요.
      </p>

      {/* 2) 예상 매출 */}
      <p className="mb-1 mt-3 text-[12.5px] font-bold text-ink">
        ② {nextLabel} 예상 매출 ({period(next.from, next.to)})
      </p>
      {!base || !mid ? (
        <p className="text-[12.5px] text-sub">
          비교할 지난 {window.label} 자료가 없어서 예측하지 못해요.
        </p>
      ) : (
        <>
          <div className="rounded-xl bg-panel px-3 py-2.5">
            <p className="text-[12px] text-sub">기준 예상</p>
            <p className="text-[22px] font-extrabold leading-tight text-ink">
              약 {manwon(mid.total)}
            </p>
            <p className="text-[12.5px] text-body">
              {base.year}년({manwon(base.total)}) 대비 <Rate rate={mid.rate} />{" "}
              · 범위 {manwon(low!.total)} ~ {manwon(high!.total)}
            </p>
          </div>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full min-w-[360px] text-[12.5px]">
              <thead>
                <tr className="border-b border-line text-left text-sub">
                  <th className="py-1 font-semibold">경우</th>
                  <th className="py-1 text-right font-semibold">큰 날 성장</th>
                  <th className="py-1 text-right font-semibold">나머지 성장</th>
                  <th className="py-1 text-right font-semibold">예상 매출</th>
                </tr>
              </thead>
              <tbody>
                {scenarios.map((s) => (
                  <tr
                    key={s.id}
                    className={`border-b border-line/60 ${s.id === "mid" ? "font-bold" : ""}`}
                  >
                    <td className="py-1 text-ink">{s.label}</td>
                    <td className="py-1 text-right text-body">
                      {signed(s.topRate)}
                    </td>
                    <td className="py-1 text-right text-body">
                      {signed(s.restRate)}
                    </td>
                    <td className="py-1 text-right text-ink">
                      {manwon(s.total)}{" "}
                      <span className="text-[11.5px] font-normal">
                        ({signed(s.rate)})
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-1 text-[11.5px] text-sub">
            큰 날 성장 = 지난 {window.label} 큰 날 성장률
            {latestPeak
              ? `과 가장 최근 대목(${latestPeak.year} ${latestPeak.label}) 큰 날 성장률`
              : ""}{" "}
            사이 · 나머지 성장 = 최근 1년과 최근 3달 성장률 사이. 낮게 = 작은
            값, 기준 = 평균, 높게 = 큰 값.{" "}
            {next.year - base.year > 1
              ? `(바로 전 해 자료가 없어 ${base.year}년 기준)`
              : ""}
          </p>

          <p className="mt-2 text-[12.5px] text-body">
            <b className="text-ink">{base.year}년 매출 큰 날</b> (올해 날짜는
            학교·행사 일정으로 다시 확인):{" "}
            {base.topDays
              .map((d) => `${shortDate(d.date)} ${manwon(d.total)}`)
              .join(" · ")}
          </p>
          <p className="mt-1 text-[12.5px] text-body">
            이미 들어온 사이트·네이버 예약:{" "}
            <b className="text-ink">
              {booked.count}건 · {manwon(booked.amount)}
            </b>{" "}
            <span className="text-sub">(예상 매출의 일부예요)</span>
          </p>

          {/* 3) 준비 개수 */}
          <p className="mb-1 mt-3 text-[12.5px] font-bold text-ink">
            ③ 꽃 준비 개수 (포스 꽃 상품 금액대별)
          </p>
          {bands.length === 0 ? (
            <p className="text-[12.5px] text-sub">
              이 기간 포스 꽃 상품 판매 기록이 없어요.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[400px] text-[12.5px]">
                <thead>
                  <tr className="border-b border-line text-left text-sub">
                    <th className="py-1 font-semibold">금액대</th>
                    <th className="py-1 text-right font-semibold">
                      {base.year}년 판매
                    </th>
                    <th className="py-1 text-right font-semibold">
                      준비 (기준)
                    </th>
                    <th className="py-1 text-right font-semibold">범위</th>
                    <th className="py-1 text-right font-semibold">더 필요</th>
                  </tr>
                </thead>
                <tbody>
                  {bands.map((b) => {
                    const plan = (rate: number) =>
                      Math.ceil(b.qty * (1 + rate / 100));
                    const target = plan(mid.rate);
                    return (
                      <tr key={b.label} className="border-b border-line/60">
                        <td className="py-1 text-body">{b.label}</td>
                        <td className="py-1 text-right text-body">
                          {b.qty.toLocaleString("ko-KR")}개
                        </td>
                        <td className="py-1 text-right font-bold text-ink">
                          {target.toLocaleString("ko-KR")}개
                        </td>
                        <td className="py-1 text-right text-body">
                          {plan(low!.rate).toLocaleString("ko-KR")}~
                          {plan(high!.rate).toLocaleString("ko-KR")}
                        </td>
                        <td className="py-1 text-right">
                          <span
                            className={
                              target >= b.qty ? "text-up" : "text-down"
                            }
                          >
                            {target >= b.qty ? "+" : "−"}
                            {Math.abs(target - b.qty).toLocaleString("ko-KR")}개
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="mt-1 text-[11.5px] text-sub">
            {base.year}년 같은 기간 포스에서 팔린 꽃(생화·꽃다발, 이름 숫자 =
            금액) 개수 × (1 + 예상 성장률). 낱개꽃·식물은 빠져요. 매입은{" "}
            <b>작년 매입량 × {(1 + mid.rate / 100).toFixed(2)}</b>로 잡고, 늘린
            양은 매출 큰 날 앞뒤로 몰아 주세요.
          </p>
        </>
      )}
    </section>
  );
}
