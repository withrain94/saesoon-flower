import Link from "next/link";
import AdminHeader from "@/components/admin/AdminHeader";
import CourierDayPaidButton from "@/components/admin/CourierDayPaidButton";
import CourierDriverChanger from "@/components/admin/CourierDriverChanger";
import DriverPhoneForm from "@/components/admin/DriverPhoneForm";
import { bookingSiteUrl } from "@/data/shop";
import { formatDriverPhone } from "@/lib/driverJobs";
import { courierDriverId, DEFAULT_DRIVER_ID, driverLabel } from "@/lib/drivers";
import { ko } from "@/i18n/ko";
import { formatAdminDate, formatAdminTime } from "@/lib/adminFormat";
import { cashReceiptMonthKey, formatMonthLabel } from "@/lib/cashReceipts";
import { buildCourierMonth, courierMonths } from "@/lib/courierSettlement";
import { toNowInTimeZone } from "@/lib/time";
import { formatReceiptNumber } from "@/lib/format";
import { requireAdmin } from "@/server/auth";
import { readDrivers } from "@/server/driverAccess";
import { listCourierReservations } from "@/server/reservations";

const won = (amount: number) => ko.format.price(amount);

/**
 * 기사님 배송 정산 (2026-12-29 사용자 요청) — 배송 예약 상세에서 "기사님께 부탁"을 체크하고 카카오퀵 기준 요금을 적은 건.
 * 받는 날(배송한 날) 기준 일자별 카카오퀵 기준 요금 · 3.3% 원천징수 · 실지급 + 달 합계. 규칙 lib/courierSettlement
 * 기사님이 여러 명이면 기사님마다 따로 정산 (원천징수·지급이 사람마다라서, 2027-01-01 사용자 요청)
 */
/** 기사님 바꾸기 뒤 요청 문자 발송 결과를 응답 뒤에 40초까지 확인 */
export const maxDuration = 60;

export default async function CourierPage({ searchParams }: PageProps<"/admin/courier">) {
  const email = await requireAdmin();
  const { month, driver, changed } = await searchParams;
  const [allReservations, drivers] = await Promise.all([
    listCourierReservations().catch(() => null),
    readDrivers(true).catch(() => []),
  ]);
  const driverId = drivers.find((candidate) => candidate.id === driver)?.id ?? drivers[0]?.id ?? DEFAULT_DRIVER_ID;
  const reservations = allReservations?.filter((r) => courierDriverId(r.request.courier) === driverId) ?? null;
  const thisMonth = cashReceiptMonthKey(new Date().toISOString());
  const monthKeys = courierMonths(reservations ?? [], thisMonth);
  const activeKey = typeof month === "string" && monthKeys.includes(month) ? month : thisMonth;
  const { days, total } = buildCourierMonth(reservations ?? [], activeKey);
  const driverOptions = drivers.map(({ id, name }) => ({ id, name }));
  // 기사님이 거절한 앞으로의 배송 — 다른 기사님께 다시 부탁할 수 있게 (2027-01-02 사용자 요청 "기사님 변경")
  const today = toNowInTimeZone(new Date()).dateKey;
  const declined = (allReservations ?? [])
    .filter((r) => r.request.courier?.answer === "declined" && r.status !== "canceled" && r.request.date >= today)
    .sort((a, b) => `${a.request.date} ${a.request.time}`.localeCompare(`${b.request.date} ${b.request.time}`));
  const nameOf = (id: string) => driverLabel(drivers.find((candidate) => candidate.id === id)?.name);

  return (
    <>
      <AdminHeader email={email} />
      <main className="mx-auto max-w-3xl px-4 py-4">
        <h1 className="text-[18px] font-extrabold text-ink">🛵 기사님 배송 정산</h1>
        <p className="mt-1 text-[12.5px] text-sub">
          배송 예약 상세의 &ldquo;🛵 기사님께 부탁&rdquo;을 체크하고 카카오퀵 기준 요금을 적으면 여기에 모여요. 날짜는 받는 날(배송한 날) 기준, 실지급 = 그날
          카카오퀵 기준 요금 합계 − 3.3%(소득세 3% + 지방소득세 0.3%, 각각 10원 미만 버림), 실지급도 10원 미만 버림. 여기 적는 요금은 기록용이라 실제 카카오퀵 주문·결제는 되지 않아요.
        </p>

        <DriverPhoneForm
          drivers={drivers.map(({ id, name, phone }) => ({ id, name, phone: formatDriverPhone(phone) }))}
          driverUrl={`${bookingSiteUrl}/driver`}
        />

        {typeof changed === "string" && changed && (
          <p role="status" className="mt-3 rounded-xl border-2 border-brand bg-white px-4 py-2.5 text-[13px] font-bold text-brand-dark">
            🔁 {changed}
          </p>
        )}

        {drivers.length > 1 && declined.length > 0 && (
          <section className="mt-3 rounded-xl border-2 border-danger bg-white px-4 py-3">
            <p className="text-[14px] font-extrabold text-danger">🙅 기사님이 거절한 배송 {declined.length}건 — 다른 기사님께 부탁해 주세요</p>
            <ul className="mt-1.5 space-y-1">
              {declined.map((r) => (
                <li key={r.id}>
                  <Link prefetch={false} href={`/admin/${r.id}`} className="block rounded-lg px-2 py-1.5 text-[13px] text-body hover:bg-panel">
                    {formatAdminDate(r.request.date)} {formatAdminTime(r.request.time)} · {r.request.ordererName}
                    <span className="text-sub"> · {nameOf(courierDriverId(r.request.courier))} 거절 · {formatReceiptNumber(r.id)}</span>
                  </Link>
                  <CourierDriverChanger
                    reservationId={r.id}
                    currentDriverId={courierDriverId(r.request.courier)}
                    drivers={driverOptions}
                    paid={false}
                    month={cashReceiptMonthKey(`${r.request.date}T12:00:00+09:00`)}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}

        {drivers.length > 1 && (
          <nav aria-label="기사님 고르기" className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
            {drivers.map(({ id, name }) => (
              <Link
                key={id}
                prefetch={false}
                href={`/admin/courier?month=${activeKey}&driver=${id}`}
                aria-current={id === driverId ? "page" : undefined}
                className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-bold ${
                  id === driverId ? "bg-ink text-white" : "border border-line bg-white text-body hover:border-brand"
                }`}
              >
                🛵 {driverLabel(name)}
              </Link>
            ))}
          </nav>
        )}

        <nav aria-label="달 고르기" className="mt-3 flex gap-1.5 overflow-x-auto pb-1">
          {monthKeys.map((key) => (
            <Link
              key={key}
              prefetch={false}
              href={`/admin/courier?month=${key}&driver=${driverId}`}
              className={`shrink-0 rounded-full px-3 py-1.5 text-[13px] font-bold ${
                key === activeKey ? "bg-brand text-white" : "border border-line bg-white text-body hover:border-brand"
              }`}
            >
              {formatMonthLabel(key)}
            </Link>
          ))}
        </nav>

        {!reservations ? (
          <p className="mt-6 rounded-xl bg-white px-4 py-5 text-[14px] text-danger">예약을 불러오지 못했어요. 잠시 후 새로고침해 주세요.</p>
        ) : (
          <>
            <section className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div className="rounded-xl bg-white px-4 py-3">
                <p className="text-[12px] text-sub">{formatMonthLabel(activeKey)} 카카오퀵 기준 요금</p>
                <p className="text-[19px] font-extrabold text-ink">{won(total.cost)}</p>
                <p className="text-[12px] text-sub">배송 {total.count}건</p>
              </div>
              <div className="rounded-xl bg-white px-4 py-3">
                <p className="text-[12px] text-sub">3.3% 원천징수</p>
                <p className="text-[19px] font-extrabold text-ink">{won(total.tax)}</p>
                <p className="text-[12px] text-sub">
                  소득세 {won(total.incomeTax)} · 지방세 {won(total.localTax)}
                </p>
              </div>
              <div className="col-span-2 rounded-xl border-2 border-brand bg-white px-4 py-3 sm:col-span-1">
                <p className="text-[12px] text-sub">실지급 합계</p>
                <p className="text-[19px] font-extrabold text-brand-dark">{won(total.net)}</p>
                {total.missingCost > 0 && <p className="text-[12px] font-bold text-danger">비용 안 적은 배송 {total.missingCost}건</p>}
              </div>
            </section>
            {/* 기사님께 드린 돈 / 아직 드릴 돈 (2026-12-30 사용자 요청 — 요금 지불 헷갈리지 않게) */}
            <section className="mt-2 grid grid-cols-2 gap-2">
              <div className={`rounded-xl px-4 py-3 ${total.unpaidNet > 0 ? "border-2 border-danger bg-white" : "bg-white"}`}>
                <p className="text-[12px] text-sub">💸 아직 드릴 돈</p>
                <p className={`text-[19px] font-extrabold ${total.unpaidNet > 0 ? "text-danger" : "text-ink"}`}>{won(total.unpaidNet)}</p>
                <p className="text-[12px] text-sub">{total.unpaidDays > 0 ? `${total.unpaidDays}일치` : "다 드렸어요"}</p>
              </div>
              <div className="rounded-xl bg-white px-4 py-3">
                <p className="text-[12px] text-sub">✅ 드린 돈</p>
                <p className="text-[19px] font-extrabold text-ink">{won(total.paidNet)}</p>
              </div>
            </section>

            {days.length === 0 ? (
              <p className="mt-5 px-1 text-[13px] text-sub">이 달에는 기사님께 부탁한 배송이 없어요.</p>
            ) : (
              <>
                <h2 className="mb-2 mt-5 px-1 text-[15px] font-extrabold text-ink">일자별 정산</h2>
                <div className="overflow-x-auto rounded-xl bg-white">
                  <table className="w-full min-w-[600px] text-[13px]">
                    <thead>
                      <tr className="border-b border-line text-left text-[12px] text-sub">
                        <th className="px-3 py-2 font-semibold">날짜</th>
                        <th className="px-2 py-2 text-right font-semibold">건수</th>
                        <th className="px-2 py-2 text-right font-semibold">카카오퀵 기준 요금</th>
                        <th className="px-2 py-2 text-right font-semibold">3.3%</th>
                        <th className="px-2 py-2 text-right font-semibold">실지급</th>
                        <th className="px-3 py-2 text-right font-semibold">기사님께 지급</th>
                      </tr>
                    </thead>
                    <tbody>
                      {days.map((day) => (
                        <tr key={day.date} className="border-b border-line last:border-0">
                          <td className="px-3 py-2 font-bold text-ink">
                            <a href={`#day-${day.date}`}>{formatAdminDate(day.date)}</a>
                          </td>
                          <td className="px-2 py-2 text-right text-body">{day.reservations.length}</td>
                          <td className="px-2 py-2 text-right text-body">
                            {won(day.cost)}
                            {day.missingCost > 0 && <span className="block text-[11.5px] font-bold text-danger">비용 없음 {day.missingCost}건</span>}
                          </td>
                          <td className="px-2 py-2 text-right text-sub">−{won(day.tax)}</td>
                          <td className="px-2 py-2 text-right font-extrabold text-ink">{won(day.net)}</td>
                          <td className="px-3 py-2 text-right">
                            <CourierDayPaidButton dateKey={day.date} driverId={driverId} paid={day.paid} paidAt={day.paidAt} net={day.net} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot>
                      <tr className="border-t-2 border-line bg-panel font-extrabold text-ink">
                        <td className="px-3 py-2">합계</td>
                        <td className="px-2 py-2 text-right">{total.count}</td>
                        <td className="px-2 py-2 text-right">{won(total.cost)}</td>
                        <td className="px-2 py-2 text-right">−{won(total.tax)}</td>
                        <td className="px-2 py-2 text-right text-brand-dark">{won(total.net)}</td>
                        <td className="px-3 py-2 text-right text-[12px] text-danger">{total.unpaidNet > 0 ? `남은 ${won(total.unpaidNet)}` : "다 드림"}</td>
                      </tr>
                    </tfoot>
                  </table>
                </div>

                <h2 className="mb-2 mt-5 px-1 text-[15px] font-extrabold text-ink">날짜별 배송 내역</h2>
                <div className="space-y-3">
                  {days.map((day) => (
                    <section key={day.date} id={`day-${day.date}`} className="rounded-xl bg-white px-4 py-3">
                      <p className="text-[14px] font-extrabold text-ink">
                        {formatAdminDate(day.date)} · 실지급 {won(day.net)}
                        <span className={`ml-2 text-[12.5px] ${day.paid === "all" ? "text-sub" : "text-danger"}`}>{day.paid === "all" ? "✅ 지급 완료" : "💸 아직 안 드림"}</span>
                      </p>
                      <ul className="mt-1.5 space-y-1">
                        {day.reservations.map((r) => (
                          <li key={r.id}>
                            <Link
                              prefetch={false}
                              href={`/admin/${r.id}`}
                              className="flex flex-wrap items-center justify-between gap-x-3 rounded-lg px-2 py-1.5 text-[13px] hover:bg-panel"
                            >
                              <span className="text-body">
                                {formatAdminTime(r.request.time)} · {r.request.ordererName}
                                {r.request.deliveries[0]?.recipientAddress && (
                                  <span className="text-sub"> · {r.request.deliveries[0].recipientAddress}</span>
                                )}
                                <span className="text-sub"> · {formatReceiptNumber(r.id)}</span>
                                {r.status === "canceled" && <span className="font-bold text-danger"> · 취소된 예약</span>}
                              </span>
                              <span className={r.request.courier?.cost == null ? "font-bold text-danger" : "font-bold text-ink"}>
                                {r.request.courier?.cost == null ? "비용 안 적음" : won(r.request.courier.cost)}
                              </span>
                            </Link>
                            {drivers.length > 1 && (
                              <CourierDriverChanger
                                reservationId={r.id}
                                currentDriverId={driverId}
                                drivers={driverOptions}
                                paid={Boolean(r.request.courier?.paidAt)}
                                month={activeKey}
                              />
                            )}
                          </li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}
