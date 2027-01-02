import Link from "next/link";
import { ko } from "@/i18n/ko";
import { describeDeliveryAddress, formatAdminDateTime, formatAdminTime, localeNames, summarizeItems } from "@/lib/adminFormat";
import { deliveryFeeLabels, getDeliveryFeeState } from "@/lib/deliveryFee";
import { postpaidMark } from "@/lib/postpaid";
import type { StoredReservation } from "@/types/reservation";
import StatusBadge from "./StatusBadge";

/** 상태별 왼쪽 색 띠 (2026-12-26 사용자 요청 "보기 쉽게") — 입금 전은 빨강, 진행 중은 분홍, 제작 완료는 초록, 끝난 건 옅게 */
const statusBar: Record<StoredReservation["status"], string> = {
  received: "border-l-danger",
  confirmed: "border-l-brand",
  made: "border-l-series-3",
  delivered: "border-l-faint",
  canceled: "border-l-line",
};

/** 목록의 예약 한 건 — 누르면 상세 */
export default function ReservationListItem({ reservation }: { reservation: StoredReservation }) {
  const { request } = reservation;
  // 입금(결제)했다고 답한 취소 요청이 아직 처리 전일 때만
  const cancelRequested = reservation.cancelRequest?.paid === true && reservation.status !== "canceled";
  // 예약 전 안내 문자 — 진행 중인 예약에만 표시
  const reminderPending = reservation.status === "received" || reservation.status === "confirmed" || reservation.status === "made";
  const deliveryFee = getDeliveryFeeState(request);
  // 배송지 — 상세에 안 들어가도 어디로 가는지 (같은 곳은 한 번만)
  const addresses =
    request.receiveMethod === "delivery"
      ? [...new Set(request.deliveries.map((delivery) => describeDeliveryAddress(request, delivery)?.trim()).filter(Boolean))]
      : [];
  const tags = [
    request.documents.length > 0 && "서류 요청",
    request.orchidDelivery?.method === "restaurant" && "식당 배송",
    request.locale && request.locale !== "ko" && localeNames[request.locale],
    reservation.adminMemo && "메모",
  ].filter(Boolean);

  return (
    <Link
      href={`/admin/${reservation.id}`}
      // 예약마다 상세 화면을 미리 불러오지 않음 — 목록을 열 때 뒤에서 수십 번 서버를 불러 휴대폰에서 느려짐 (2026-12-13 사용자 요청)
      prefetch={false}
      className={`block rounded-xl border border-l-4 border-line bg-white px-4 py-3 transition hover:border-brand ${statusBar[reservation.status]} ${
        reservation.status === "canceled" ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <p className="text-[17px] font-extrabold text-ink">
          {formatAdminTime(request.time)}
          <span className="ml-2 text-[15px] font-bold text-body">{request.ordererName}</span>
          <span
            className={`ml-2 inline-block whitespace-nowrap rounded px-1.5 py-0.5 align-middle text-[11.5px] font-bold ${
              request.receiveMethod === "delivery" ? "bg-panel text-brand-dark" : "bg-soft text-body"
            }`}
          >
            {request.receiveMethod === "delivery" ? "🚚 배송" : "🏪 픽업"}
          </span>
          {request.receiveMethod === "delivery" && request.courier && (
            <span className="ml-1 inline-block whitespace-nowrap rounded bg-soft px-1.5 py-0.5 align-middle text-[11.5px] font-bold text-body">🛵 기사님</span>
          )}
        </p>
        <span className="flex shrink-0 items-center gap-1">
          {cancelRequested && (
            <span className="rounded-full bg-danger px-2.5 py-0.5 text-[12px] font-bold text-white">취소 요청</span>
          )}
          <StatusBadge status={reservation.status} />
        </span>
      </div>
      <p className="mt-1 text-[14.5px] font-semibold text-ink">{summarizeItems(request)}</p>
      {addresses.length > 0 && (
        <p className="mt-0.5 truncate text-[13px] text-body">
          📍 {addresses[0]}
          {addresses.length > 1 && ` 외 ${addresses.length - 1}곳`}
        </p>
      )}
      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-sub">
        <span className="font-semibold text-strong">{ko.format.price(request.totalPrice)}</span>
        {request.postpaid ? (
          <span className="rounded bg-brand-tint px-1.5 py-0.5 font-semibold text-brand-dark">💼 기업 후불 {postpaidMark(request)}</span>
        ) : request.naver ? (
          <span className="rounded bg-soft px-1.5 py-0.5 font-semibold text-strong">네이버 예약</span>
        ) : (
          <span>{ko.payment.methods[request.paymentMethod].label}</span>
        )}
        <span>접수 {formatAdminDateTime(reservation.createdAt)}</span>
        {reminderPending && (
          <span
            className={`rounded px-1.5 py-0.5 font-semibold ${
              reservation.reminderSentAt ? "bg-soft text-body" : "bg-brand-tint text-brand-dark"
            }`}
          >
            {reservation.reminderSentAt ? "✅ 문자 보냄" : "📱 문자 전"}
          </span>
        )}
        {reservation.status === "canceled" && reservation.refundCompletedAt && (
          <span className="rounded bg-soft px-1.5 py-0.5 font-semibold text-body">💸 환불 완료</span>
        )}
        {/* 배송비 확인 (2026-12-29 사용자 요청) — 상세에 안 들어가도 낸 분·안 낸 분이 보이게 */}
        {deliveryFee && reservation.status !== "canceled" && (
          <span
            className={`rounded px-1.5 py-0.5 font-bold ${
              deliveryFee === "unpaid" ? "bg-danger text-white" : "bg-soft text-body"
            }`}
          >
            {deliveryFeeLabels[deliveryFee]}
            {deliveryFee === "paid" ? " ✅" : ""}
          </span>
        )}
        {tags.map((tag) => (
          <span key={String(tag)} className="rounded bg-soft px-1.5 py-0.5 text-body">
            {tag}
          </span>
        ))}
      </div>
    </Link>
  );
}
