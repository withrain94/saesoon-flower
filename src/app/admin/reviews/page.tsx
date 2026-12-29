import Link from "next/link";
import AdminHeader from "@/components/admin/AdminHeader";
import ReviewVisibilityButton from "@/components/admin/ReviewVisibilityButton";
import { formatAdminDate, formatAdminDateTime, formatAdminItemName } from "@/lib/adminFormat";
import { formatReceiptNumber } from "@/lib/format";
import { maskReviewerName, ratingStars } from "@/lib/review";
import { requireAdmin } from "@/server/auth";
import { listReviewedReservations } from "@/server/reservations";

/** 손님 후기 — 전달 완료 뒤 손님이 예약 조회 화면에서 쓴 후기, 첫 화면 공개 고르기 (2026-12-30 사용자 요청) */
export default async function ReviewsPage() {
  const email = await requireAdmin();
  const reservations = await listReviewedReservations().catch(() => null);
  const shownCount = (reservations ?? []).filter((r) => r.request.review?.shownAt).length;
  const ratings = (reservations ?? []).map((r) => r.request.review!.rating);
  const average = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;

  return (
    <>
      <AdminHeader email={email} />
      <main className="mx-auto max-w-3xl px-4 py-4">
        <Link href="/admin" className="mb-3 inline-block text-[14px] font-semibold text-body">
          ← 예약 목록
        </Link>
        <h1 className="text-[18px] font-extrabold text-ink">⭐ 손님 후기</h1>
        <p className="mt-1 text-[12.5px] text-sub">
          전달 완료된 예약의 예약자가 예약 조회 화면에서 쓴 후기예요(받는 날 다음 날 후기 부탁 문자가 나가요). [첫 화면에 보이기]를 누른 후기만
          첫 화면 “손님 후기”에 이름 첫 글자만(예: 김○○) 보여요.
        </p>
        {!reservations ? (
          <p className="mt-6 rounded-xl bg-white px-4 py-5 text-[14px] text-danger">후기를 불러오지 못했어요. 잠시 후 새로고침해 주세요.</p>
        ) : reservations.length === 0 ? (
          <p className="mt-6 rounded-xl bg-white px-4 py-5 text-[14px] text-sub">아직 들어온 후기가 없어요.</p>
        ) : (
          <>
            <div className="mt-3 rounded-xl bg-white px-4 py-3">
              <p className="text-[18px] font-extrabold text-ink">
                후기 {reservations.length}건 · 평균 {average.toFixed(1)}점
              </p>
              <p className="mt-0.5 text-[13px] text-sub">첫 화면에 보이는 후기 {shownCount}건</p>
            </div>
            <ul className="mt-3 space-y-2">
              {reservations.map((reservation) => {
                const { request } = reservation;
                const review = request.review!;
                return (
                  <li key={reservation.id} className="rounded-xl border border-line bg-white px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className="text-[16px] tracking-wide text-brand-dark">{ratingStars(review.rating)}</p>
                        <p className="text-[12.5px] text-sub">
                          {formatAdminDateTime(review.createdAt)} · 첫 화면 이름 {maskReviewerName(request.ordererName)}
                        </p>
                      </div>
                      <ReviewVisibilityButton id={reservation.id} shown={Boolean(review.shownAt)} />
                    </div>
                    <p className="mt-2 whitespace-pre-line text-[14px] text-ink">{review.text}</p>
                    <Link href={`/admin/${reservation.id}`} className="mt-2 block text-[12.5px] text-body hover:underline">
                      {request.ordererName} · {formatAdminDate(request.date)} · {request.items.map(formatAdminItemName).join(", ")} · 접수번호{" "}
                      {formatReceiptNumber(reservation.id)} ›
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </main>
    </>
  );
}
