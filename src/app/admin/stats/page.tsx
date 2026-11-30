import Link from "next/link";
import type { ReactNode } from "react";
import AdminHeader from "@/components/admin/AdminHeader";
import { formatAdminDate } from "@/lib/adminFormat";
import { bookingSourceLabels, buildCustomerStats, type CountRow } from "@/lib/customerStats";
import { requireAdmin } from "@/server/auth";
import { listAllReservations } from "@/server/reservations";

/** 고객 분석 — 신규·재구매·경로·상품·요일 (2026-11-30 사용자 요청, 매장 전용) */

const won = (amount: number) => `${amount.toLocaleString("ko-KR")}원`;
const percent = (part: number, whole: number) => (whole > 0 ? `${Math.round((part / whole) * 100)}%` : "-");
const monthLabel = (monthKey: string) => `${monthKey.slice(0, 4)}년 ${Number(monthKey.slice(5))}월`;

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
      <p className="mt-0.5 text-[18px] font-extrabold text-ink">{value}</p>
      {sub && <p className="text-[12px] text-sub">{sub}</p>}
    </div>
  );
}

/** 건수 막대 표 (가장 많은 줄 = 막대 가득) */
function Bars({ rows, total }: { rows: CountRow[]; total: number }) {
  const max = Math.max(1, ...rows.map((row) => row.count));
  return (
    <ul className="space-y-1.5">
      {rows.map((row) => (
        <li key={row.label} className="text-[13px]">
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-semibold text-ink">{row.label}</span>
            <span className="shrink-0 text-sub">
              {row.count}건 · {percent(row.count, total)} · {won(row.revenue)}
            </span>
          </div>
          <div className="mt-0.5 h-1.5 rounded-full bg-panel">
            <div className="h-1.5 rounded-full bg-brand" style={{ width: `${(row.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function StatsPage() {
  const email = await requireAdmin();
  const all = await listAllReservations().catch(() => null);

  if (!all) {
    return (
      <>
        <AdminHeader email={email} />
        <main className="mx-auto max-w-3xl px-4 py-4">
          <p className="rounded-xl bg-white px-4 py-5 text-[14px] text-danger">예약을 불러오지 못했어요. 잠시 후 새로고침해 주세요.</p>
        </main>
      </>
    );
  }

  const stats = buildCustomerStats(all);
  const productTotal = stats.products.reduce((sum, row) => sum + row.count, 0);

  return (
    <>
      <AdminHeader email={email} />
      <main className="mx-auto max-w-3xl space-y-3 px-4 py-4">
        <Link href="/admin" className="inline-block text-[14px] font-semibold text-body">
          ← 예약 목록
        </Link>
        <h1 className="px-1 text-[18px] font-extrabold text-ink">📊 고객 분석</h1>
        <p className="px-1 text-[12.5px] text-sub">
          취소 제외 · 고객은 예약자 휴대폰 번호로 구분 (다른 번호로 예약하면 다른 고객으로 셈)
          {stats.firstReservationDate && ` · ${formatAdminDate(stats.firstReservationDate)} 접수분부터`}
        </p>

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Tile label="예약" value={`${stats.reservations}건`} sub={won(stats.revenue)} />
          <Tile label="고객" value={`${stats.customers}명`} sub={`예약 1건 평균 ${won(Math.round(stats.revenue / Math.max(1, stats.reservations)))}`} />
          <Tile label="재구매 고객 (2번 이상)" value={`${stats.repeatCustomers}명`} sub={`고객의 ${percent(stats.repeatCustomers, stats.customers)}`} />
          <Tile label="할인·이벤트 문자 동의" value={`${stats.marketingAgreed}명`} sub="가장 최근 예약 기준" />
        </div>

        <Card
          title="달마다 신규·재구매"
          note="예약을 접수한 달 기준 · 재구매 고객 = 그 전 달에 예약한 적이 있는 고객 · 재주문 = 전에 예약한 적 있는 고객의 예약(같은 달 안 포함)"
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-[13px]">
              <thead className="text-[12px] text-sub">
                <tr>
                  <th className="py-1 font-semibold">달</th>
                  <th className="py-1 text-right font-semibold">예약</th>
                  <th className="py-1 text-right font-semibold">매출</th>
                  <th className="py-1 text-right font-semibold">신규 고객</th>
                  <th className="py-1 text-right font-semibold">재구매 고객</th>
                  <th className="py-1 text-right font-semibold">재주문</th>
                </tr>
              </thead>
              <tbody>
                {stats.months.map((month) => (
                  <tr key={month.monthKey} className="border-t border-line">
                    <td className="py-1.5 font-semibold text-ink">{monthLabel(month.monthKey)}</td>
                    <td className="py-1.5 text-right">{month.reservations}건</td>
                    <td className="py-1.5 text-right">{won(month.revenue)}</td>
                    <td className="py-1.5 text-right">{month.newCustomers}명</td>
                    <td className="py-1.5 text-right">
                      {month.returningCustomers}명 <span className="text-sub">({percent(month.returningCustomers, month.customers)})</span>
                    </td>
                    <td className="py-1.5 text-right">{month.repeatOrders}건</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="예약 경로">
          <Bars rows={stats.sources} total={stats.reservations} />
        </Card>

        <Card title="예약 종류">
          <Bars rows={stats.kinds} total={stats.reservations} />
        </Card>

        <Card title="꽃을 받은 분 → 직접 예약" note="꽃을 받은 분(예약자 본인 아님) 휴대폰 번호가 나중에 예약자로 들어온 경우">
          <p className="text-[14px] text-ink">
            받은 분 <b>{stats.recipients}명</b> 중 <b>{stats.recipientsWhoOrdered}명</b>이 나중에 직접 예약했어요 (
            {percent(stats.recipientsWhoOrdered, stats.recipients)})
          </p>
        </Card>

        <Card title="인기 상품" note="상품 1개당 1건 (초콜릿·쇼핑백 제외)">
          <Bars rows={stats.products.slice(0, 12)} total={productTotal} />
        </Card>

        <Card title="받는 요일">
          <Bars rows={stats.weekdays} total={stats.reservations} />
        </Card>

        <Card title="받는 시간" note={stats.medianLeadDays !== null ? `보통 받는 날 ${stats.medianLeadDays.toFixed(1)}일 전에 예약해요 (중간값)` : undefined}>
          <Bars rows={stats.hours} total={stats.reservations} />
        </Card>

        <Card title={`재구매 고객 (${stats.repeatList.length}명)`} note="주문 횟수·금액 많은 순 · 이름·연락처는 가장 최근 예약 기준">
          {stats.repeatList.length === 0 ? (
            <p className="text-[13px] text-sub">아직 두 번 이상 예약한 고객이 없어요.</p>
          ) : (
            <ul className="divide-y divide-line">
              {stats.repeatList.map((customer) => (
                <li key={customer.key} className="py-2 text-[13px]">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-bold text-ink">
                      {customer.name} <span className="font-normal text-sub">{customer.phone}</span>
                    </span>
                    <span className="shrink-0 font-semibold text-brand-dark">
                      {customer.orders}번 · {won(customer.total)}
                    </span>
                  </div>
                  <p className="text-[12px] text-sub">
                    {formatAdminDate(customer.firstDate)} ~ {formatAdminDate(customer.lastDate)} ·{" "}
                    {customer.sources.map((source) => bookingSourceLabels[source]).join("·")}
                    {customer.marketingAgreed && " · 📣 문자 동의"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </main>
    </>
  );
}
