import Link from "next/link";
import AdminHeader from "@/components/admin/AdminHeader";
import StatusBadge from "@/components/admin/StatusBadge";
import { ko } from "@/i18n/ko";
import { formatAdminDate, formatAdminDateTime, formatAdminTime } from "@/lib/adminFormat";
import { formatReceiptNumber } from "@/lib/format";
import { needsPostpaidFollowUp, outstandingAmount } from "@/lib/postpaid";
import { requireAdmin } from "@/server/auth";
import { listPostpaidReservations } from "@/server/reservations";
import type { StoredReservation } from "@/types/reservation";

/** 기업 후불 예약 한 줄 */
function PostpaidRow({ reservation }: { reservation: StoredReservation }) {
  const { request } = reservation;
  const billing = request.postpaid!;
  const left = outstandingAmount(request);
  return (
    <li>
      <Link
        href={`/admin/${reservation.id}`}
        className="block rounded-xl border border-line bg-white px-4 py-3 transition hover:border-brand"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="text-[15px] font-extrabold text-ink">
            {formatAdminDate(request.date)} {formatAdminTime(request.time)}
            <span className="ml-2 text-[14px] font-bold text-body">{request.documentCompany || request.ordererName}</span>
          </p>
          <StatusBadge status={reservation.status} />
        </div>
        <p className="mt-1 text-[13px] text-body">
          예약자 {request.ordererName} · 합계 {ko.format.price(request.totalPrice)} · 받은 금액 {ko.format.price(billing.paidAmount)}
        </p>
        <div className="mt-1.5 flex flex-wrap gap-x-2 gap-y-1 text-[12px]">
          <span className={`rounded px-1.5 py-0.5 font-semibold ${left > 0 ? "bg-brand-tint text-brand-dark" : "bg-soft text-body"}`}>
            {left > 0 ? `💰 미수 ${ko.format.price(left)}` : `✅ 정산 완료${billing.settledAt ? ` ${formatAdminDateTime(billing.settledAt)}` : ""}`}
          </span>
          <span className={`rounded px-1.5 py-0.5 font-semibold ${billing.invoiceIssuedAt ? "bg-soft text-body" : "bg-brand-tint text-brand-dark"}`}>
            {billing.invoiceIssuedAt
              ? `🧾 계산서 ${ko.format.price(billing.invoiceAmount)} 발행 ${formatAdminDateTime(billing.invoiceIssuedAt)}`
              : `🧾 계산서 발행 전 (${ko.format.price(billing.invoiceAmount)})`}
          </span>
          {billing.invoiceEmail && <span className="text-sub">{billing.invoiceEmail}</span>}
          {request.documentBusinessNumber && <span className="text-sub">사업자 {request.documentBusinessNumber}</span>}
          <span className="text-sub">접수번호 {formatReceiptNumber(reservation.id)}</span>
        </div>
      </Link>
    </li>
  );
}

/** 기업 후불·미수금 — 선입금 없이 진행한 기업 예약의 미수금·계산서 발행 확인 (2026-12-04 사용자 요청) */
export default async function ReceivablesPage() {
  const email = await requireAdmin();
  const reservations = await listPostpaidReservations().catch(() => null);
  const active = (reservations ?? []).filter((r) => r.status !== "canceled");
  const followUp = active.filter(needsPostpaidFollowUp);
  const done = active.filter((r) => !needsPostpaidFollowUp(r));
  const totalLeft = followUp.reduce((sum, r) => sum + outstandingAmount(r.request), 0);
  const notIssued = followUp.filter((r) => !r.request.postpaid?.invoiceIssuedAt).length;

  return (
    <>
      <AdminHeader email={email} />
      <main className="mx-auto max-w-3xl px-4 py-4">
        <Link href="/admin" className="mb-3 inline-block text-[14px] font-semibold text-body">
          ← 예약 목록
        </Link>
        <h1 className="text-[18px] font-extrabold text-ink">💼 기업 후불·미수금</h1>
        <p className="mt-1 text-[12.5px] text-sub">
          선입금 없이 진행한 기업 예약이에요. 예약 상세 “결제” 칸에서 [기업 후불로 진행]을 누르면 여기에 나와요. 돈을 다 받으면 상세에서 “남은 돈 다
          받음”을 체크하세요.
        </p>
        {!reservations ? (
          <p className="mt-6 rounded-xl bg-white px-4 py-5 text-[14px] text-danger">예약을 불러오지 못했어요. 잠시 후 새로고침해 주세요.</p>
        ) : (
          <>
            <div className="mt-3 rounded-xl bg-white px-4 py-3">
              <p className="text-[20px] font-extrabold text-ink">미수금 합계 {ko.format.price(totalLeft)}</p>
              <p className="mt-0.5 text-[13px] text-sub">
                확인할 예약 {followUp.length}건 · 계산서 발행 전 {notIssued}건
              </p>
            </div>
            <h2 className="mb-2 mt-5 px-1 text-[15px] font-extrabold text-ink">확인할 예약 {followUp.length}건</h2>
            {followUp.length === 0 ? (
              <p className="px-1 text-[13px] text-sub">미수금·발행 전 계산서가 없어요.</p>
            ) : (
              <ul className="space-y-2">
                {followUp.map((r) => (
                  <PostpaidRow key={r.id} reservation={r} />
                ))}
              </ul>
            )}
            {done.length > 0 && (
              <>
                <h2 className="mb-2 mt-5 px-1 text-[15px] font-extrabold text-sub">정산·발행 끝난 예약 {done.length}건</h2>
                <ul className="space-y-2 opacity-80">
                  {done.map((r) => (
                    <PostpaidRow key={r.id} reservation={r} />
                  ))}
                </ul>
              </>
            )}
          </>
        )}
      </main>
    </>
  );
}
