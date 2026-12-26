"use client";

import { useState } from "react";

/**
 * 요일 × 시간대 붐빔 지도 (시간대 분석 /admin/traffic, 2026-12-26 사용자 요청).
 * 칸 색이 진할수록 붐빔(한 가지 색 — --color-series-1). 칸을 누르거나 마우스를 올리면 아래에 자세히.
 */

const WEEKDAYS = ["월", "화", "수", "목", "금", "토", "일"];

export default function TrafficHeatmap({
  grid,
  unit,
  fromHour = 0,
  toHour = 23,
}: {
  /** [요일 0=월][시 0~23] 하루 평균 */
  grid: number[][];
  unit: "count" | "won";
  fromHour?: number;
  toHour?: number;
}) {
  const [picked, setPicked] = useState<{ weekday: number; hour: number } | null>(null);
  const hours = Array.from({ length: toHour - fromHour + 1 }, (_, i) => fromHour + i);
  const max = Math.max(0, ...grid.flatMap((row) => hours.map((h) => row[h])));

  const valueText = (v: number) =>
    unit === "count" ? `${v >= 10 ? Math.round(v) : (Math.round(v * 10) / 10).toString()}명` : `${Math.round(v).toLocaleString("ko-KR")}원`;
  const cellText = (v: number) => {
    if (v <= 0) return "";
    if (unit === "count") return v >= 10 ? String(Math.round(v)) : (Math.round(v * 10) / 10).toString();
    return v >= 10_000 ? String(Math.round(v / 10_000)) : "·";
  };
  const hourText = (h: number) => (h === 0 ? "0" : String(h));
  const detail = picked ? grid[picked.weekday][picked.hour] : null;

  return (
    <div>
      <div className="overflow-x-auto pb-1">
        <table className="w-full min-w-[620px] border-separate border-spacing-[2px] text-center">
          <thead>
            <tr>
              <th className="w-7" />
              {hours.map((h) => (
                <th key={h} scope="col" className="text-[10.5px] font-semibold text-sub">
                  {hourText(h)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {grid.map((row, weekday) => (
              <tr key={weekday}>
                <th scope="row" className={`pr-1 text-[12px] font-bold ${weekday >= 5 ? "text-brand-dark" : "text-body"}`}>
                  {WEEKDAYS[weekday]}
                </th>
                {hours.map((hour) => {
                  const value = row[hour];
                  const share = max > 0 ? value / max : 0;
                  const isPicked = picked?.weekday === weekday && picked.hour === hour;
                  return (
                    <td key={hour} className="p-0">
                      <button
                        type="button"
                        onMouseEnter={() => setPicked({ weekday, hour })}
                        onFocus={() => setPicked({ weekday, hour })}
                        onClick={() => setPicked({ weekday, hour })}
                        aria-label={`${WEEKDAYS[weekday]}요일 ${hour}시 평균 ${valueText(value)}`}
                        className={`flex h-7 w-full items-center justify-center rounded-[4px] text-[10.5px] font-semibold tabular-nums ${
                          isPicked ? "ring-2 ring-ink" : ""
                        } ${share > 0.55 ? "text-white" : "text-ink"}`}
                        style={{
                          background:
                            value > 0
                              ? `color-mix(in srgb, var(--color-series-1) ${Math.round(12 + share * 88)}%, white)`
                              : "var(--color-soft)",
                        }}
                      >
                        {cellText(value)}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="min-h-[20px] text-[13px] text-body">
          {picked && detail !== null ? (
            <>
              <b className="text-ink">
                {WEEKDAYS[picked.weekday]}요일 {picked.hour}시대
              </b>{" "}
              ({picked.hour}:00~{picked.hour}:59) 하루 평균 <b className="text-ink">{valueText(detail)}</b>
            </>
          ) : (
            <span className="text-sub">칸을 누르면 평균 {unit === "count" ? "손님 수" : "매출"}가 보여요</span>
          )}
        </p>
        <div className="flex items-center gap-1.5 text-[11.5px] text-sub" aria-hidden>
          한가함
          {[0.12, 0.34, 0.56, 0.78, 1].map((p) => (
            <span
              key={p}
              className="inline-block h-3 w-5 rounded-[3px]"
              style={{ background: `color-mix(in srgb, var(--color-series-1) ${Math.round(p * 100)}%, white)` }}
            />
          ))}
          붐빔
        </div>
      </div>
      {unit === "won" && <p className="mt-1 text-[11.5px] text-sub">칸 숫자는 만 원 단위 (· = 1만 원 미만)</p>}
    </div>
  );
}
