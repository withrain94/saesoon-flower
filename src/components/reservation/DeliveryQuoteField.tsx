import { useT } from "@/hooks/useLocale";
import { DELIVERY_QUOTE_ID } from "./sections";
import type { DeliveryQuoteState } from "./useReservation";

/**
 * 카카오퀵 배송비 칸 (2026-12-29 사용자 요청) — 받는 분 칸 아래. 픽업 시간(받는 시간 1~3시간 전)을 고르고 [배송비 계산하기] →
 * 배송지마다 금액(무료 지역이면 무료배송) + 결제 금액 합계. 상태는 useReservation, 계산은 server/actions/deliveryQuote
 */
export default function DeliveryQuoteField({ quote }: { quote: DeliveryQuoteState }) {
  const t = useT();
  const copy = t.deliveryQuote;
  const { result } = quote;

  return (
    <section id={DELIVERY_QUOTE_ID} className="scroll-mt-32 rounded-2xl border border-brand bg-brand-tint px-4 py-4">
      <p className="text-[15px] font-bold text-ink">🚚 {copy.title}</p>
      <p className="mt-1 text-[13px] text-body">{copy.intro}</p>
      {quote.testMode && <p className="mt-1 text-[12.5px] font-bold text-danger">{copy.testBadge}</p>}

      {!quote.hasSchedule ? (
        <p className="mt-3 text-[13px] font-semibold text-brand-dark">{copy.needSchedule}</p>
      ) : quote.pickupOptions.length === 0 ? (
        <p className="mt-3 text-[13px] font-semibold text-danger">{copy.noPickupOptions}</p>
      ) : (
        <div className="mt-3">
          <label htmlFor="delivery-pickup-time" className="text-[13.5px] font-bold text-ink">
            {copy.pickupLabel}
          </label>
          <select
            id="delivery-pickup-time"
            value={quote.pickupTime ?? ""}
            onChange={(event) => quote.setPickupTime(event.target.value)}
            className="mt-1.5 h-12 w-full rounded-lg border border-field bg-white px-3 text-[15px] text-ink focus:border-brand focus:outline-none"
          >
            {quote.pickupOptions.map((option) => (
              <option key={option.time} value={option.time}>
                {copy.pickupOption(option.time, option.minutesBefore)}
              </option>
            ))}
          </select>
          <p className="mt-1 text-[12.5px] text-sub">{copy.pickupNote}</p>
        </div>
      )}

      {quote.hasSchedule && !quote.hasAddress && (
        <p className="mt-3 text-[13px] font-semibold text-brand-dark">{copy.needAddress}</p>
      )}

      {quote.hasSchedule && quote.hasAddress && quote.pickupTime !== null && (
        <button
          type="button"
          onClick={() => void quote.calculate()}
          disabled={quote.quoting}
          className="mt-3 h-11 w-full rounded-xl bg-brand px-4 text-[14px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
        >
          {quote.quoting ? copy.calculating : copy.calculate}
        </button>
      )}

      {quote.stale && <p className="mt-2 text-[12.5px] font-semibold text-danger">{copy.stale}</p>}

      {result?.ok && (
        <div aria-live="polite" className="mt-3 rounded-xl bg-white px-3 py-3">
          <ul className="space-y-1 text-[13px] text-body">
            {result.quote.legs.map((leg) => (
              <li key={leg.address}>
                <div className="flex justify-between gap-3">
                  <span className="min-w-0 break-words">{leg.address}</span>
                  <span className="shrink-0 font-bold text-ink">{leg.fee > 0 ? t.format.price(leg.fee) : copy.legFree}</span>
                </div>
                {/* 10만원 이상인데 배송비가 1.5만원을 넘으면 — 넘는 돈만 손님 부담 (2027-01-01 사용자 요청) */}
                {(leg.storeCovered ?? 0) > 0 && leg.fee > 0 && (
                  <p className="mt-0.5 text-[12.5px] font-semibold text-brand-dark">
                    {copy.storeCovered(t.format.price(leg.quickPrice), t.format.price(leg.storeCovered ?? 0))}
                  </p>
                )}
              </li>
            ))}
          </ul>
          <p className="mt-2 border-t border-line pt-2 text-[14px] font-extrabold text-brand-dark">
            {copy.total(t.format.price(result.quote.fee))}
          </p>
          <p className="mt-0.5 text-[13px] font-semibold text-ink">
            {copy.payTotal(
              t.format.price(quote.orderTotal),
              t.format.price(result.quote.fee),
              t.format.price(quote.orderTotal + result.quote.fee),
            )}
          </p>
          {result.quote.estimated && <p className="mt-1 text-[12px] text-sub">{copy.estimated}</p>}
        </div>
      )}
      {result && !result.ok && (
        <p aria-live="polite" className="mt-3 text-[13px] font-semibold text-danger">
          {result.reason === "address"
            ? copy.addressNotFound(result.address)
            : result.reason === "busy"
              ? copy.busy
              : result.reason === "pickup"
                ? copy.pickupInvalid
                : copy.failed}
        </p>
      )}
    </section>
  );
}
