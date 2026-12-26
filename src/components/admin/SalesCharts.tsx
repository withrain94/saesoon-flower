"use client";

import { useState, type ReactNode } from "react";

/**
 * 통합 매출 화면(/admin/sales) 그래프 — SVG로 직접 그림 (그래프 부품 설치 없음).
 * 색은 globals.css 의 --color-series-1~4 (순서 고정). 마우스를 올리거나 누르면 그 자리 금액이 뜸.
 */

const SERIES = ["var(--color-series-1)", "var(--color-series-2)", "var(--color-series-3)", "var(--color-series-4)"];
export const seriesColor = (index: number) => SERIES[index % SERIES.length];

const won = (n: number) => `${Math.round(n).toLocaleString("ko-KR")}원`;
/** 축 글자 — 만원 단위 */
const man = (n: number) => (n === 0 ? "0" : `${Math.round(n / 10_000).toLocaleString("ko-KR")}만`);

/** 그래프 단위 — 원(매출) / 명(손님 수, 평균이라 소수 한 자리) */
export type ChartUnit = "won" | "count";
const people = (n: number) => `${n >= 10 ? Math.round(n).toLocaleString("ko-KR") : (Math.round(n * 10) / 10).toString()}명`;
const valueText = (n: number, unit: ChartUnit) => (unit === "count" ? people(n) : won(n));
const axisText = (n: number, unit: ChartUnit) => (unit === "count" ? (n >= 10 ? Math.round(n).toString() : (Math.round(n * 10) / 10).toString()) : man(n));

/** 축 눈금 — 보기 좋은 간격 */
function niceTicks(max: number, count = 4) {
  if (max <= 0) return [0, 1];
  const raw = max / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw) ?? raw;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.001; v += step) ticks.push(v);
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}

const W = 640;
const PAD = { top: 14, right: 44, bottom: 26, left: 44 };

function Frame({
  height,
  ticks,
  yOf,
  unit = "won",
  children,
}: {
  height: number;
  ticks: number[];
  yOf: (v: number) => number;
  unit?: ChartUnit;
  children: ReactNode;
}) {
  return (
    <>
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.left} x2={W - PAD.right} y1={yOf(t)} y2={yOf(t)} stroke="var(--color-line)" strokeWidth={1} />
          <text x={PAD.left - 6} y={yOf(t) + 4} textAnchor="end" fontSize={11} fill="var(--color-sub)">
            {axisText(t, unit)}
          </text>
        </g>
      ))}
      <line x1={PAD.left} x2={W - PAD.right} y1={height - PAD.bottom} y2={height - PAD.bottom} stroke="var(--color-faint)" strokeWidth={1} />
      {children}
    </>
  );
}

export function Legend({ items }: { items: { label: string; color: string; dashed?: boolean }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-[12px] text-body">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span
            className="inline-block h-2.5 w-2.5 rounded-[3px]"
            style={{ background: item.dashed ? "transparent" : item.color, border: item.dashed ? `2px dashed ${item.color}` : undefined }}
          />
          {item.label}
        </li>
      ))}
    </ul>
  );
}

function Tooltip({ leftPercent, children }: { leftPercent: number; children: ReactNode }) {
  const alignRight = leftPercent > 60;
  return (
    <div
      className="pointer-events-none absolute top-1 z-10 min-w-[140px] rounded-lg border border-line bg-white px-2.5 py-1.5 text-[12px] shadow-md"
      style={alignRight ? { right: `${100 - leftPercent + 2}%` } : { left: `${leftPercent + 2}%` }}
    >
      {children}
    </div>
  );
}

function TipRow({ color, label, value, bold }: { color?: string; label: string; value: string; bold?: boolean }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="flex items-center gap-1.5 text-body">
        {color && <span className="inline-block h-2 w-2 rounded-full" style={{ background: color }} />}
        {label}
      </span>
      <span className={bold ? "font-bold text-ink" : "text-ink"}>{value}</span>
    </div>
  );
}

const rateText = (current: number | null, previous: number | null) => {
  if (current === null || previous === null || previous <= 0) return null;
  const rate = ((current - previous) / previous) * 100;
  return `${rate >= 0 ? "▲" : "▼"} ${Math.abs(rate).toFixed(1)}%`;
};

/** 해마다 매출 추이 — 1~12월, 해마다 선 하나 */
export function YearTrendChart({
  series,
  partialMonth = null,
}: {
  series: { year: number; months: (number | null)[] }[];
  /** 가장 최근 해의 아직 안 끝난 달(0 = 1월) — 그 달로 가는 선은 점선 */
  partialMonth?: number | null;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const H = 260;
  const max = Math.max(1, ...series.flatMap((s) => s.months.map((v) => v ?? 0)));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const plotW = W - PAD.left - PAD.right;
  const xOf = (i: number) => PAD.left + (plotW / 11) * i;
  const yOf = (v: number) => H - PAD.bottom - ((H - PAD.top - PAD.bottom) * v) / top;
  const colorOf = (year: number) => seriesColor(year - 2024 < 0 ? 0 : year - 2024);
  const newest = series[series.length - 1]?.year;

  return (
    <div>
      <Legend items={series.map((s) => ({ label: `${s.year}년`, color: colorOf(s.year) }))} />
      <div className="relative mt-1.5">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="해마다 달별 매출 추이" onMouseLeave={() => setHover(null)}>
          <Frame height={H} ticks={ticks} yOf={yOf}>
            {Array.from({ length: 12 }, (_, i) => (
              <text key={i} x={xOf(i)} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--color-sub)">
                {i + 1}월
              </text>
            ))}
            {hover !== null && <line x1={xOf(hover)} x2={xOf(hover)} y1={PAD.top} y2={H - PAD.bottom} stroke="var(--color-faint)" strokeWidth={1} />}
            {series.map((s) => {
              const points = s.months.map((v, i) => (v === null ? null : ([xOf(i), yOf(v)] as const)));
              const isNewest = s.year === newest;
              const dashFrom = isNewest && partialMonth !== null && points[partialMonth] ? partialMonth : null;
              const d = points.reduce((path, p, i) => {
                if (!p || (dashFrom !== null && i >= dashFrom)) return path;
                const prev = points[i - 1];
                return `${path}${prev ? "L" : "M"}${p[0]},${p[1]}`;
              }, "");
              const dashPrev = dashFrom !== null ? points[dashFrom - 1] : null;
              const dashPoint = dashFrom !== null ? points[dashFrom] : null;
              const lastIndex = points.map((p) => !!p).lastIndexOf(true);
              const last = points[lastIndex];
              return (
                <g key={s.year}>
                  <path d={d} fill="none" stroke={colorOf(s.year)} strokeWidth={isNewest ? 2.5 : 2} strokeLinejoin="round" strokeLinecap="round" />
                  {dashPrev && dashPoint && (
                    <path
                      d={`M${dashPrev[0]},${dashPrev[1]}L${dashPoint[0]},${dashPoint[1]}`}
                      fill="none"
                      stroke={colorOf(s.year)}
                      strokeWidth={2.5}
                      strokeDasharray="5 4"
                      strokeLinecap="round"
                    />
                  )}
                  {points.map((p, i) =>
                    p && (hover === i || i === lastIndex) ? (
                      <circle key={i} cx={p[0]} cy={p[1]} r={4} fill={colorOf(s.year)} stroke="white" strokeWidth={2} />
                    ) : null,
                  )}
                  {last && (
                    <text x={last[0] + 7} y={last[1] + 4} fontSize={11} fontWeight={700} fill="var(--color-ink)">
                      {String(s.year).slice(2)}년
                    </text>
                  )}
                </g>
              );
            })}
            {Array.from({ length: 12 }, (_, i) => (
              <rect
                key={i}
                x={xOf(i) - plotW / 22}
                y={PAD.top}
                width={plotW / 11}
                height={H - PAD.top - PAD.bottom}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onClick={() => setHover(i)}
              />
            ))}
          </Frame>
        </svg>
        {hover !== null && (
          <Tooltip leftPercent={(xOf(hover) / W) * 100}>
            <p className="mb-0.5 font-bold text-ink">{hover + 1}월</p>
            {[...series].reverse().map((s, index, list) => {
              const value = s.months[hover];
              const older = list[index + 1]?.months[hover] ?? null;
              const rate = rateText(value, older);
              return (
                <TipRow
                  key={s.year}
                  color={colorOf(s.year)}
                  label={`${s.year}년`}
                  value={value === null ? "-" : `${won(value)}${rate ? ` (${rate})` : ""}`}
                  bold={s.year === newest}
                />
              );
            })}
          </Tooltip>
        )}
      </div>
    </div>
  );
}

/** 막대 묶음 — 같은 칸에 막대 여러 개(예: 이번 주 / 지난주) */
export function GroupedBars({
  groups,
  seriesLabels,
}: {
  groups: { label: string; values: (number | null)[] }[];
  seriesLabels: string[];
}) {
  const [hover, setHover] = useState<number | null>(null);
  const H = 220;
  const max = Math.max(1, ...groups.flatMap((g) => g.values.map((v) => v ?? 0)));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const plotW = W - PAD.left - PAD.right;
  const slot = plotW / groups.length;
  const barW = Math.min(22, (slot * 0.7) / seriesLabels.length);
  const yOf = (v: number) => H - PAD.bottom - ((H - PAD.top - PAD.bottom) * v) / top;
  const base = H - PAD.bottom;

  return (
    <div>
      <Legend items={seriesLabels.map((label, i) => ({ label, color: seriesColor(i) }))} />
      <div className="relative mt-1.5">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={seriesLabels.join(" · ")} onMouseLeave={() => setHover(null)}>
          <Frame height={H} ticks={ticks} yOf={yOf}>
            {groups.map((group, gi) => {
              const center = PAD.left + slot * gi + slot / 2;
              const start = center - (barW * group.values.length + 2 * (group.values.length - 1)) / 2;
              return (
                <g key={gi} opacity={hover === null || hover === gi ? 1 : 0.55}>
                  {group.values.map((v, si) =>
                    v === null || v <= 0 ? null : (
                      <path key={si} d={roundedTop(start + si * (barW + 2), yOf(v), barW, base - yOf(v))} fill={seriesColor(si)} />
                    ),
                  )}
                  <text x={center} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--color-sub)">
                    {group.label}
                  </text>
                  <rect x={center - slot / 2} y={PAD.top} width={slot} height={base - PAD.top} fill="transparent" onMouseEnter={() => setHover(gi)} onClick={() => setHover(gi)} />
                </g>
              );
            })}
          </Frame>
        </svg>
        {hover !== null && (
          <Tooltip leftPercent={((PAD.left + slot * hover + slot / 2) / W) * 100}>
            <p className="mb-0.5 font-bold text-ink">{groups[hover].label}</p>
            {groups[hover].values.map((v, si) => (
              <TipRow key={si} color={seriesColor(si)} label={seriesLabels[si]} value={v === null ? "-" : won(v)} bold={si === 0} />
            ))}
            {groups[hover].values.length >= 2 && rateText(groups[hover].values[0], groups[hover].values[1]) && (
              <p className="mt-0.5 text-right text-[11.5px] text-sub">
                {seriesLabels[1]} 대비 {rateText(groups[hover].values[0], groups[hover].values[1])}
              </p>
            )}
          </Tooltip>
        )}
      </div>
    </div>
  );
}

/** 위가 둥근 막대 (바닥은 평평) */
function roundedTop(x: number, y: number, w: number, h: number, r = 4) {
  const rr = Math.min(r, w / 2, h);
  return `M${x},${y + h}V${y + rr}Q${x},${y} ${x + rr},${y}H${x + w - rr}Q${x + w},${y} ${x + w},${y + rr}V${y + h}Z`;
}

/** 쌓은 막대 — 달마다 경로별 */
export function StackedBars({
  bars,
  seriesLabels,
  unit = "won",
  ariaLabel = "달마다 매출 경로",
  labelStep = 1,
}: {
  bars: { label: string; values: number[] }[];
  seriesLabels: string[];
  unit?: ChartUnit;
  ariaLabel?: string;
  /** 칸이 많을 때 아래 글자를 몇 칸마다 쓸지 */
  labelStep?: number;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const H = 240;
  const max = Math.max(1, ...bars.map((b) => b.values.reduce((s, v) => s + Math.max(0, v), 0)));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const plotW = W - PAD.left - PAD.right;
  const slot = plotW / bars.length;
  const barW = Math.min(28, slot * 0.62);
  const scale = (H - PAD.top - PAD.bottom) / top;
  const yOf = (v: number) => H - PAD.bottom - v * scale;
  const base = H - PAD.bottom;

  return (
    <div>
      <Legend items={seriesLabels.map((label, i) => ({ label, color: seriesColor(i) }))} />
      <div className="relative mt-1.5">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
          <Frame height={H} ticks={ticks} yOf={yOf} unit={unit}>
            {bars.map((bar, bi) => {
              const center = PAD.left + slot * bi + slot / 2;
              const x = center - barW / 2;
              let acc = 0;
              const positive = bar.values.map((v) => Math.max(0, v));
              const lastIndex = positive.map((v) => v > 0).lastIndexOf(true);
              return (
                <g key={bi} opacity={hover === null || hover === bi ? 1 : 0.55}>
                  {positive.map((v, si) => {
                    if (v <= 0) return null;
                    const y0 = base - acc * scale;
                    acc += v;
                    const h = Math.max(0, v * scale - (si === lastIndex ? 0 : 2));
                    const y = y0 - v * scale;
                    return si === lastIndex ? (
                      <path key={si} d={roundedTop(x, y, barW, h)} fill={seriesColor(si)} />
                    ) : (
                      <rect key={si} x={x} y={y + 2} width={barW} height={h} fill={seriesColor(si)} />
                    );
                  })}
                  {bi % labelStep === 0 && (
                    <text x={center} y={H - 8} textAnchor="middle" fontSize={10.5} fill="var(--color-sub)">
                      {bar.label}
                    </text>
                  )}
                  <rect x={center - slot / 2} y={PAD.top} width={slot} height={base - PAD.top} fill="transparent" onMouseEnter={() => setHover(bi)} onClick={() => setHover(bi)} />
                </g>
              );
            })}
          </Frame>
        </svg>
        {hover !== null && (
          <Tooltip leftPercent={((PAD.left + slot * hover + slot / 2) / W) * 100}>
            <p className="mb-0.5 font-bold text-ink">{bars[hover].label}</p>
            {[...bars[hover].values.keys()].reverse().map((si) => (
              <TipRow key={si} color={seriesColor(si)} label={seriesLabels[si]} value={valueText(bars[hover].values[si], unit)} />
            ))}
            <div className="mt-0.5 border-t border-line pt-0.5">
              <TipRow label="합계" value={valueText(bars[hover].values.reduce((s, v) => s + v, 0), unit)} bold />
            </div>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

/** 막대 한 줄 (요일별·시간대별) */
export function SimpleBars({
  bars,
  ariaLabel,
  unit = "won",
}: {
  bars: { label: string; value: number; note?: string }[];
  ariaLabel: string;
  unit?: ChartUnit;
}) {
  const [hover, setHover] = useState<number | null>(null);
  const H = 200;
  const max = Math.max(1, ...bars.map((b) => b.value));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1];
  const plotW = W - PAD.left - PAD.right;
  const slot = plotW / bars.length;
  const barW = Math.min(24, slot * 0.66);
  const yOf = (v: number) => H - PAD.bottom - ((H - PAD.top - PAD.bottom) * v) / top;
  const base = H - PAD.bottom;
  const peak = bars.reduce((best, b, i) => (b.value > bars[best].value ? i : best), 0);
  const step = bars.length > 12 ? 3 : 1;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={ariaLabel} onMouseLeave={() => setHover(null)}>
        <Frame height={H} ticks={ticks} yOf={yOf} unit={unit}>
          {bars.map((bar, i) => {
            const center = PAD.left + slot * i + slot / 2;
            return (
              <g key={i} opacity={hover === null || hover === i ? 1 : 0.55}>
                {bar.value > 0 && <path d={roundedTop(center - barW / 2, yOf(bar.value), barW, base - yOf(bar.value))} fill={seriesColor(0)} />}
                {i === peak && bar.value > 0 && (
                  <text x={center} y={yOf(bar.value) - 5} textAnchor="middle" fontSize={11} fontWeight={700} fill="var(--color-ink)">
                    {unit === "count" ? people(bar.value) : man(bar.value)}
                  </text>
                )}
                {i % step === 0 && (
                  <text x={center} y={H - 8} textAnchor="middle" fontSize={11} fill="var(--color-sub)">
                    {bar.label}
                  </text>
                )}
                <rect x={center - slot / 2} y={PAD.top} width={slot} height={base - PAD.top} fill="transparent" onMouseEnter={() => setHover(i)} onClick={() => setHover(i)} />
              </g>
            );
          })}
        </Frame>
      </svg>
      {hover !== null && (
        <Tooltip leftPercent={((PAD.left + slot * hover + slot / 2) / W) * 100}>
          <p className="font-bold text-ink">{bars[hover].label}</p>
          <TipRow label={bars[hover].note ?? (unit === "count" ? "손님" : "매출")} value={valueText(bars[hover].value, unit)} bold />
        </Tooltip>
      )}
    </div>
  );
}
