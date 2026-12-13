import Link from "next/link";
import type { ReactNode } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import { formatAdminDate } from "@/lib/adminFormat";
import { addDaysToKey } from "@/lib/date";
import {
  LEAD_DAYS,
  buildForecast,
  defaultForecastDate,
  eventName,
  perDayMultipliers,
  pooledMultiplier,
  siteCountAt,
  upcomingEventDates,
} from "@/lib/reservationForecast";
import { toNowInTimeZone } from "@/lib/time";
import { requireAdmin } from "@/server/auth";
import { listAllReservations } from "@/server/reservations";

/** 예약 예상 — 고른 날짜에 최종 몇 건·꽃 몇 개 (2026-12-14 사용자 요청, 매장 전용). 계산은 lib/reservationForecast */

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const times = (value: number) => `×${value.toFixed(1)}`;
const leadLabel = (days: number) => (days === 0 ? "그날 0시" : `${days}일 전`);

function Card({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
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
      <p className="mt-0.5 text-[20px] font-extrabold text-ink">{value}</p>
      {sub && <p className="text-[12px] text-sub">{sub}</p>}
    </div>
  );
}

export default async function ForecastPage({ searchParams }: PageProps<"/admin/forecast">) {
  const email = await requireAdmin();
  const { date } = await searchParams;
  const now = new Date();
  const today = toNowInTimeZone(now).dateKey;
  const target = typeof date === "string" && DATE_PATTERN.test(date) ? date : defaultForecastDate(today);
  const all = await listAllReservations().catch(() => null);

  const quickDates = [
    { date: addDaysToKey(today, 1), label: "내일" },
    { date: addDaysToKey(today, 2), label: "모레" },
    ...upcomingEventDates(today).map((event) => ({ date: event.date, label: `${event.icon} ${eventName(event)}` })),
  ];

  const header = (
    <>
      <Link href="/admin" className="inline-block text-[14px] font-semibold text-body">
        ← 예약 목록
      </Link>
      <h1 className="px-1 text-[18px] font-extrabold text-ink">🔮 예약 예상</h1>
      <form method="get" className="flex flex-wrap items-center gap-2 rounded-xl bg-white px-3 py-2.5">
        <input
          type="date"
          name="date"
          defaultValue={target}
          required
          aria-label="예상할 날짜"
          className="rounded-lg border border-field bg-white px-2 py-1.5 text-[13px] text-ink"
        />
        <button
          type="submit"
          className="rounded-lg border border-field bg-white px-3 py-1.5 text-[13px] font-semibold text-brand-dark transition hover:border-brand"
        >
          이 날짜 보기
        </button>
        <div className="flex w-full flex-wrap gap-1.5">
          {quickDates.map((quick) => (
            <Link
              key={`${quick.date}-${quick.label}`}
              prefetch={false}
              href={`/admin/forecast?date=${quick.date}`}
              className={`rounded-full px-2.5 py-1 text-[12.5px] font-semibold ${
                quick.date === target ? "bg-brand text-white" : "bg-panel text-body"
              }`}
            >
              {quick.label} · {formatAdminDate(quick.date)}
            </Link>
          ))}
        </div>
      </form>
    </>
  );

  if (!all) {
    return (
      <>
        <AdminHeader email={email} />
        <main className="mx-auto max-w-3xl space-y-3 px-4 py-4">
          {header}
          <p className="rounded-xl bg-white px-4 py-5 text-[14px] text-danger">예약을 불러오지 못했어요. 잠시 후 새로고침해 주세요.</p>
        </main>
      </>
    );
  }

  const f = buildForecast(target, now, today, all);
  const title = `${formatAdminDate(target)}${f.event ? ` ${f.event.icon} ${eventName(f.event)}` : ""}`;
  const leadText = f.finished
    ? "지난 날짜예요 — 실제 결과"
    : f.leadNow > 0
      ? `받는 날까지 ${f.leadNow.toFixed(1)}일 남음`
      : "오늘 받는 날이에요";
  const range = (value: { mid: number; low: number; high: number }, unit: string) =>
    `${value.low}~${value.high}${unit}`;
  // 기준 날 2곳 이상(기준 날이 1곳이면 그 1곳)에 그 시점 예약이 있어야 보여줌 — 한 날만으로 나온 큰 배수(예: 14일 전 ×60)는 숨김
  const minDays = Math.min(2, f.references.length);
  const shownLeads = LEAD_DAYS.filter((lead) => perDayMultipliers(f.references, lead).length >= Math.max(1, minDays));
  const bouquetForecast = f.products.filter((row) => row.category === "bouquet");
  const basketForecast = f.products.filter((row) => row.category === "basket");
  const otherForecast = f.products.filter((row) => row.category !== "bouquet" && row.category !== "basket");
  const total = (rows: typeof f.products, key: "count" | "forecast") => rows.reduce((sum, row) => sum + row[key], 0);

  return (
    <>
      <AdminHeader email={email} />
      <main className="mx-auto max-w-3xl space-y-3 px-4 py-4">
        {header}

        <section className="rounded-2xl bg-white px-4 py-3.5">
          <h2 className="text-[16px] font-extrabold text-ink">{title}</h2>
          <p className="text-[12.5px] text-sub">
            {leadText} · 기준: {f.referenceLabel} {f.references.length}일
          </p>
          <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <Tile
              label="지금 들어온 예약"
              value={`${f.current.orders}건`}
              sub={`꽃 ${f.current.flowers}개 · 사이트 ${f.current.siteOrders}건`}
            />
            {f.finished ? (
              <Tile label="최종" value={`${f.current.orders}건`} sub={`꽃 ${f.current.flowers}개`} />
            ) : f.orders && f.flowers ? (
              <>
                <Tile label="최종 예상 예약" value={`약 ${f.orders.mid}건`} sub={`넓게 보면 ${range(f.orders, "건")}`} />
                <Tile label="최종 예상 꽃" value={`약 ${f.flowers.mid}개`} sub={`넓게 보면 ${range(f.flowers, "개")}`} />
              </>
            ) : (
              <Tile
                label="최종 예상"
                value="계산 전"
                sub={`사이트 예약이 들어오면 계산해요 · 기준 날 평균 ${f.referenceAverageOrders.toFixed(1)}건`}
              />
            )}
          </div>
          {!f.finished && f.orders && f.multiplier !== null && (
            <p className="mt-2 text-[12.5px] text-sub">
              계산: 지금 사이트 {f.current.siteOrders}건 {times(f.multiplier)}(기준 날이 이 시점부터 늘어난 배수) ×{" "}
              {f.allSourcesRatio.toFixed(2)}(네이버·매장 포함 비율) · 예약 1건에 꽃 {f.flowersPerOrder.toFixed(2)}개
            </p>
          )}
        </section>

        {f.products.length > 0 && (
          <Card
            title={f.finished ? "상품별 개수" : "상품별 준비 수량 예상"}
            note={
              f.finished
                ? undefined
                : "최근 기준 날에 팔린 비율로 나눔 · 지금 들어온 개수보다 적게 잡지 않음 · 매장 전용 단체 상품은 뺌"
            }
          >
            {[
              { name: "꽃다발", rows: bouquetForecast },
              { name: "꽃바구니", rows: basketForecast },
              { name: "그 밖", rows: otherForecast },
            ]
              .filter((group) => group.rows.length > 0)
              .map((group) => (
                <div key={group.name} className="mb-2 last:mb-0">
                  <p className="flex justify-between border-b border-line pb-1 text-[13.5px] font-extrabold text-ink">
                    <span>{group.name}</span>
                    <span>
                      {f.finished ? `${total(group.rows, "count")}개` : `약 ${total(group.rows, "forecast")}개`}
                      {!f.finished && <span className="ml-1 font-semibold text-sub">(지금 {total(group.rows, "count")})</span>}
                    </span>
                  </p>
                  <ul>
                    {group.rows.map((row) => (
                      <li key={row.productId} className="flex justify-between py-1 text-[13px]">
                        <span className="text-ink">{row.label}</span>
                        <span className="text-ink">
                          {f.finished ? `${row.count}개` : <b>약 {row.forecast}개</b>}
                          {!f.finished && <span className="ml-1 text-sub">(지금 {row.count})</span>}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </Card>
        )}

        {shownLeads.length > 0 && (
          <Card
            title="며칠 전에 몇 건이면 → 최종 몇 건"
            note="사이트 예약만으로 계산 (네이버·매장 예약은 손님이 언제 예약했는지 몰라서) · 그때 사이트 예약 수 × 배수 = 최종 사이트 예약"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-[13px]">
                <thead className="text-[12px] text-sub">
                  <tr>
                    <th className="py-1 font-semibold">시점</th>
                    <th className="py-1 text-right font-semibold">배수</th>
                    <th className="py-1 text-right font-semibold">날마다</th>
                    <th className="py-1 text-right font-semibold">예: 그때 10건이면</th>
                  </tr>
                </thead>
                <tbody>
                  {shownLeads.map((lead) => {
                    const pooled = pooledMultiplier(f.references, lead);
                    const perDay = perDayMultipliers(f.references, lead);
                    return (
                      <tr key={lead} className="border-t border-line">
                        <td className="py-1.5 font-semibold text-ink">{leadLabel(lead)}</td>
                        <td className="py-1.5 text-right font-bold text-ink">{pooled === null ? "-" : times(pooled)}</td>
                        <td className="py-1.5 text-right text-sub">
                          {perDay.length <= 6 ? perDay.map((value) => value.toFixed(1)).join(" · ") : `${perDay.length}일`}
                        </td>
                        <td className="py-1.5 text-right">{pooled === null ? "-" : `약 ${Math.round(10 * pooled)}건`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <Card title={`기준 날 (${f.referenceLabel})`} note="사이트 예약이 그 시점까지 몇 건이었나 → 최종 · 전체는 네이버·매장 포함">
          {f.references.length === 0 ? (
            <p className="text-[13px] text-sub">비교할 지난 날이 아직 없어요.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[13px]">
                <thead className="text-[12px] text-sub">
                  <tr>
                    <th className="py-1 font-semibold">날짜</th>
                    {[7, 3, 1].map((lead) => (
                      <th key={lead} className="py-1 text-right font-semibold">
                        {lead}일 전
                      </th>
                    ))}
                    <th className="py-1 text-right font-semibold">사이트 최종</th>
                    <th className="py-1 text-right font-semibold">전체</th>
                    <th className="py-1 text-right font-semibold">꽃</th>
                  </tr>
                </thead>
                <tbody>
                  {[...f.references].reverse().map((day) => (
                    <tr key={day.date} className="border-t border-line">
                      <td className="py-1.5 font-semibold text-ink">
                        <Link prefetch={false} href={`/admin/forecast?date=${day.date}`} className="underline">
                          {formatAdminDate(day.date)}
                        </Link>
                      </td>
                      {[7, 3, 1].map((lead) => (
                        <td key={lead} className="py-1.5 text-right">
                          {siteCountAt(day, lead)}
                        </td>
                      ))}
                      <td className="py-1.5 text-right">{day.siteOrders}</td>
                      <td className="py-1.5 text-right font-bold">{day.orders}건</td>
                      <td className="py-1.5 text-right">{day.flowers}개</td>
                    </tr>
                  ))}
                  {!f.finished && (
                    <tr className="border-t-2 border-brand">
                      <td className="py-1.5 font-extrabold text-brand-dark">{formatAdminDate(target)} (지금)</td>
                      {[7, 3, 1].map((lead) => (
                        <td key={lead} className="py-1.5 text-right text-brand-dark">
                          {f.leadNow <= lead ? siteCountAt(f.current, lead) : "-"}
                        </td>
                      ))}
                      <td className="py-1.5 text-right text-brand-dark">{f.current.siteOrders}</td>
                      <td className="py-1.5 text-right font-bold text-brand-dark">{f.current.orders}건</td>
                      <td className="py-1.5 text-right text-brand-dark">{f.current.flowers}개</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <p className="px-1 text-[12px] leading-relaxed text-sub">
          취소 제외 · 날짜가 가까울수록 정확해져요(보통 3일 전부터 꽤 맞음) · 기준 날이 적거나 단체 주문이 들어오면 크게 달라질 수 있어요 ·
          평소 날은 최근 60일 같은 요일 종류(평일/주말), 특별한 날은 지난 같은 행사와 비교해요.
        </p>
      </main>
    </>
  );
}
