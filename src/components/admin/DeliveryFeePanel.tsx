"use client";

import { useState, useTransition } from "react";
import Checkbox from "@/components/ui/Checkbox";
import ErrorText from "@/components/ui/ErrorText";
import { formatAdminDateTime } from "@/lib/adminFormat";
import { ALWAYS_FREE_DELIVERY_PRICE, getDeliveryFeeState, isNightSurcharge } from "@/lib/deliveryFee";
import { describeDeliveryQuote } from "@/lib/deliveryQuote";
import { setDeliveryFee, switchToPickup } from "@/server/actions/admin";
import type { ReservationRequest, ReservationStatus } from "@/types/reservation";

/**
 * 배송 예약의 배송비 확인 + 매장 픽업으로 바꾸기 (관리자 상세, 2026-12-29 사용자 요청).
 * 10만원 이상·목록 식당 호접난만이면 자동 "무료배송"이라 체크 없이 끝난 것으로 보임 (규칙 lib/deliveryFee)
 */
export default function DeliveryFeePanel({
  id,
  status,
  request,
}: {
  id: string;
  status: ReservationStatus;
  request: ReservationRequest;
}) {
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [notify, setNotify] = useState(true);
  const [isPending, startTransition] = useTransition();
  const state = getDeliveryFeeState(request);
  // 픽업으로 바꾼 뒤엔 칸이 사라지므로 결과 안내만 남김
  if (state === null) return notice ? <p aria-live="polite" className="text-[12.5px] font-semibold text-brand-dark">✅ {notice}</p> : null;

  const run = (action: () => Promise<{ error: string | null; notice?: string }>) => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await action();
      if (result.error) setError(result.error);
      else {
        setNotice(result.notice ?? null);
        setAsking(false);
      }
    });
  };

  const fee = request.deliveryFee;
  return (
    <div className="space-y-2 rounded-xl border border-line bg-soft px-3 py-3">
      <p className="text-[14px] font-bold text-ink">🚚 배송비</p>
      {/* 카카오퀵 배송비를 신청 때 계산한 예약 (2026-12-29) — 픽업 시간·배송지별 금액 */}
      {request.deliveryQuote && (
        <div className="space-y-1 rounded-lg bg-white px-3 py-2 text-[13px] text-body">
          <p className="font-bold text-brand-dark">✅ {describeDeliveryQuote(request.deliveryQuote)}</p>
          <ul className="space-y-0.5 text-[12.5px]">
            {request.deliveryQuote.legs.map((leg) => (
              <li key={leg.address}>
                · {leg.address}{leg.km !== undefined ? ` (${leg.km}km)` : ""} —{" "}
                {leg.fee > 0
                  ? `${leg.fee.toLocaleString("ko-KR")}원`
                  : `무료 (${request.deliveryQuote?.pricing === "table" ? "배송비표" : "카카오퀵"} ${leg.quickPrice.toLocaleString("ko-KR")}원)`}
              </li>
            ))}
          </ul>
          <p className="text-[12px] font-semibold text-danger">
            📌 카카오 T에서 픽업 {request.deliveryQuote.pickupTime} · 소형차(승용차)로 접수해 주세요.
            {request.deliveryQuote.sandbox ? " (시험 서버 금액)" : ""}
            {request.deliveryQuote.pricing === "table" ? " 손님 배송비는 새순 배송비표 금액이고, 기사님 정산은 아래 기사님 칸의 카카오퀵 요금이에요." : ""}
          </p>
        </div>
      )}
      {state === "included" ? null : state === "autoFree" ? (
        <p className="text-[13px] font-semibold text-brand-dark">
          ✅ 무료배송 —{" "}
          {request.deliveryQuote
            ? "주소 지역의 무료배송 기준을 넘어 배송비 0원"
            : request.totalPrice >= ALWAYS_FREE_DELIVERY_PRICE
            ? `${(ALWAYS_FREE_DELIVERY_PRICE / 10000).toLocaleString("ko-KR")}만원 이상이라 확인할 것 없음`
            : "전주 상견례 식당 호접난 배송이라 확인할 것 없음"}
        </p>
      ) : (
        <>
          {isNightSurcharge(request) && (
            <p className="text-[13px] font-bold text-danger">🌙 저녁 6시 ~ 아침 8시 배송(기관·학교 제외) — 무료배송 기준과 관계없이 할증이 붙을 수 있어요. 할증을 받았으면 &lsquo;배송비 입금 확인&rsquo;, 안 받으면 &lsquo;무료배송&rsquo;을 체크해요.</p>
          )}
          {state === "unpaid" && !isNightSurcharge(request) && (
            <p className="text-[13px] font-bold text-danger">
              무료배송 기준을 확인해 주세요. 배송비를 받았으면 아래 &lsquo;배송비 입금 확인&rsquo;, 기준을 넘으면 &lsquo;무료배송&rsquo;을 체크해요.
            </p>
          )}
          <div className="flex flex-col gap-1.5">
            <Checkbox
              checked={state === "paid"}
              onChange={(checked) => !isPending && run(() => setDeliveryFee(id, checked ? "paid" : "none"))}
            >
              {state === "paid" && fee?.paidAt ? `💰 배송비 입금 확인 · ${formatAdminDateTime(fee.paidAt)}` : "💰 배송비 입금 확인"}
            </Checkbox>
            <Checkbox
              checked={state === "free"}
              onChange={(checked) => !isPending && run(() => setDeliveryFee(id, checked ? "free" : "none"))}
            >
              {state === "free" && fee?.freeAt ? `🆓 무료배송 (기준 충족) · ${formatAdminDateTime(fee.freeAt)}` : "🆓 무료배송 (기준 충족)"}
            </Checkbox>
          </div>
        </>
      )}

      {status !== "canceled" && (
        <div className="border-t border-line pt-2">
          {asking ? (
            <div className="space-y-2">
              <p className="text-[13px] text-body">
                매장 픽업으로 바꿀까요? 배송지는 지워지고 매장 메모 맨 위에 남아요.
              </p>
              <label className="flex items-center gap-2 text-[12.5px] text-sub">
                <input
                  type="checkbox"
                  checked={notify}
                  onChange={(event) => setNotify(event.target.checked)}
                  className="h-3.5 w-3.5 accent-brand"
                />
                예약자에게 변경 안내 문자 보내기 (픽업 장소 포함)
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => run(() => switchToPickup(id, notify))}
                  className="rounded-full bg-brand px-4 py-2 text-[13px] font-bold text-white disabled:opacity-60"
                >
                  {isPending ? "바꾸는 중…" : "🏪 픽업으로 바꾸기"}
                </button>
                <button
                  type="button"
                  disabled={isPending}
                  onClick={() => setAsking(false)}
                  className="rounded-full border border-line bg-white px-4 py-2 text-[13px] font-bold text-body"
                >
                  그만두기
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setAsking(true)}
              className="rounded-full border border-brand bg-white px-4 py-2 text-[13px] font-bold text-brand-dark hover:bg-brand-tint"
            >
              🏪 매장 픽업으로 바꾸기
            </button>
          )}
        </div>
      )}

      {isPending && !asking && <p className="text-[12px] text-sub">저장 중…</p>}
      {notice && (
        <p aria-live="polite" className="text-[12px] text-brand-dark">
          {notice}
        </p>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
