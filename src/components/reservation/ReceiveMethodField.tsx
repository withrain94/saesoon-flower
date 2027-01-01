import { receiveMethods } from "@/data/reservationOptions";
import { useT } from "@/hooks/useLocale";
import { describeFreeRules } from "@/lib/deliveryFee";
import { NIGHT_EXTRA_EVENING, NIGHT_EXTRA_MORNING } from "@/lib/deliveryQuote";
import type { ReceiveMethod } from "@/types/reservation";
import OrchidDeliveryField from "./OrchidDeliveryField";

/**
 * 받는 방법 — 매장 픽업 / 배송 (예약 전체에 한 번, 받는 분 칸보다 먼저).
 * 무료배송 기준은 고르기 전에 늘 보임 + 지금 담은 금액으로 기준마다 되는지 (2026-12-29 사용자 요청 — 기준 미달 손님이 배송을 골랐다가
 * 배송비 안내를 받고 픽업으로 바꾸는 일이 많음). 배송이면 (호접난이 있으면) 호접난 배송 식당 칸. 꽃다발·꽃바구니 배송지는 받는 분 칸에서.
 * input name: receiveMethod
 */
export default function ReceiveMethodField({
  value,
  onChange,
  hasOrchid,
  hasAddressItems,
  totalPrice,
}: {
  value: ReceiveMethod;
  onChange: (value: ReceiveMethod) => void;
  /** 호접난을 담았는지 — 배송이면 식당 칸 */
  hasOrchid: boolean;
  /** 받는 분 칸에 배송지를 적는 상품(꽃다발·꽃바구니)을 담았는지 */
  hasAddressItems: boolean;
  /** 지금 담은 금액 (초콜릿 포함 합계) — 무료배송 기준 비교 */
  totalPrice: number;
}) {
  const t = useT();
  const copy = t.receive;

  return (
    <fieldset>
      <legend className="text-[15px] font-bold text-ink">
        {copy.title} <span className="text-brand">*</span>
      </legend>

      {/* 무료배송 기준 — 픽업/배송 고르기 전에 */}
      <div role="note" className="mt-2 rounded-2xl border border-brand bg-brand-tint px-4 py-3">
        <p className="text-[14px] font-bold text-brand-dark">🚚 {copy.freeTitle}</p>
        <ul className="mt-1.5 space-y-1 text-[13px] text-body">
          {describeFreeRules(totalPrice).map((rule) => (
            <li key={rule.id} className="flex flex-wrap items-baseline justify-between gap-x-2">
              <span>{copy.freeRules[rule.id](t.format.priceShort(rule.minPrice))}</span>
              {totalPrice > 0 && (
                <span className={`shrink-0 text-[12px] font-bold ${rule.met ? "text-brand-dark" : "text-sub"}`}>
                  {rule.met ? `✅ ${copy.ruleMet}` : copy.ruleShort(t.format.price(rule.shortBy))}
                </span>
              )}
            </li>
          ))}
        </ul>
        {totalPrice > 0 && (
          <p className="mt-1.5 text-[13px] font-semibold text-ink">{copy.currentTotal(t.format.price(totalPrice))}</p>
        )}
        <p className="mt-1 text-[13px] text-body">{copy.feeTitle}</p>
        <p className="mt-0.5 text-[13px] font-semibold text-brand-dark">🏪 {copy.pickupFree}</p>
        <p className="mt-1 text-[12.5px] font-semibold text-danger">🌙 {copy.nightSurcharge(t.format.price(NIGHT_EXTRA_EVENING), t.format.price(NIGHT_EXTRA_MORNING))}</p>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2">
        {receiveMethods.map((method) => {
          const active = method === value;
          return (
            <label
              key={method}
              className={`cursor-pointer rounded-xl border px-2 py-2.5 text-center transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${
                active ? "border-brand bg-brand text-white" : "border-field bg-white text-ink hover:border-brand"
              }`}
            >
              <input
                type="radio"
                name="receiveMethod"
                value={method}
                checked={active}
                onChange={() => onChange(method)}
                className="sr-only"
              />
              <span className="block text-[14px] font-bold leading-snug">{copy.methods[method].label}</span>
              <span className={`mt-0.5 block text-[11.5px] ${active ? "text-white/85" : "text-sub"}`}>
                {copy.methods[method].description}
              </span>
            </label>
          );
        })}
      </div>

      {value === "delivery" && (
        <div className="mt-3 space-y-3">
          <p className="px-1 text-[13px] font-semibold text-body">💳 {copy.feeContact}</p>
          {hasOrchid && <OrchidDeliveryField />}
          {hasAddressItems && <p className="px-1 text-[13px] text-sub">{copy.addressGuide}</p>}
        </div>
      )}
    </fieldset>
  );
}
