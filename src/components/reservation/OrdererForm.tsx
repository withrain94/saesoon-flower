"use client";

import type { FormEvent } from "react";
import Field, { inputClassName } from "@/components/ui/Field";
import { PHONE_PATTERN } from "@/data/reservationOptions";
import { useT } from "@/hooks/useLocale";
import { countGraduationToppers, isGraduationTopperDate } from "@/lib/graduationTopper";
import { needsColorChoice, type SelectionSummary } from "@/lib/selection";
import type { OrdererContact, ResolvedUnit } from "@/lib/units";
import type { ReceiveMethod } from "@/types/reservation";
import type { SpecialEvent } from "@/data/events";
import ColorField from "./ColorField";
import GraduationSchoolField from "./GraduationSchoolField";
import OrderSummary from "./OrderSummary";
import DocumentRequestField from "./DocumentRequestField";
import PaymentMethodField from "./PaymentMethodField";
import MarketingConsentField from "./MarketingConsentField";
import PrivacyConsentField from "./PrivacyConsentField";
import ReceiveMethodField from "./ReceiveMethodField";
import RecipientMessageField from "./RecipientMessageField";
import DeliveryQuoteField from "./DeliveryQuoteField";
import { RESERVATION_FORM_ID } from "./sections";
import type { DeliveryQuoteState, UnitActions } from "./useReservation";

/**
 * 신청서 — 예약자·색감은 input name(ReservationFormField)으로, 받는 분·메시지는 상태로 관리.
 * 예약자 성함·연락처와 받는 방법은 받는 분 칸("예약자와 같음"·배송지)에 바로 쓰이므로 상태로도 둠
 */
export default function OrdererForm({
  summary,
  units,
  unitActions,
  orderer,
  onOrdererChange,
  ordererPrefilled = false,
  onForgetOrderer,
  receiveMethod,
  onReceiveMethodChange,
  event,
  forEvent,
  graduationTopper,
  date,
  onSubmit,
  tossEnabled,
  tossTestMode = false,
  payableTotal,
  deliveryQuote,
}: {
  /** 결제할 금액 (상품 + 카카오퀵 배송비) — PayPal 수수료 계산 */
  payableTotal: number;
  /** 카카오퀵 배송비 칸 (안 보이면 null) */
  deliveryQuote: DeliveryQuoteState | null;
  summary: SelectionSummary;
  units: ResolvedUnit[];
  unitActions: UnitActions;
  orderer: OrdererContact;
  onOrdererChange: (patch: Partial<OrdererContact>) => void;
  /** 지난 예약 정보로 미리 채웠는지 — 연락처 칸 아래 안내 + [지우기] */
  ordererPrefilled?: boolean;
  onForgetOrderer?: () => void;
  receiveMethod: ReceiveMethod;
  onReceiveMethodChange: (value: ReceiveMethod) => void;
  /** 받는 날이 특별한 날이면 그 행사 (아니면 null) */
  event: SpecialEvent | null;
  forEvent: boolean | null;
  graduationTopper: boolean;
  date: string | null;
  onSubmit: (formData: FormData) => void;
  /** 토스페이먼츠 온라인 결제가 켜져 있는지 (서버 환경변수) */
  tossEnabled: boolean;
  /** 토스 심사용 시험 결제 화면인지 (결제 칸에 "시험 결제" 안내) */
  tossTestMode?: boolean;
}) {
  const t = useT();
  const hasOrchid = summary.items.some((item) => item.product.category === "orchid");
  const hasAddressItems = summary.items.some((item) => item.product.category !== "orchid");
  /** 졸업토퍼를 골랐고 졸업 기간 날짜 + 토퍼 꽂는 꽃이 있으면 학교 칸 (2026-12-15 사용자 요청) */
  const graduationTopperCount = countGraduationToppers(
    summary.items.map((item) => ({ category: item.product.category, quantity: item.quantity })),
  );
  const asksSchool = graduationTopper && isGraduationTopperDate(date) && graduationTopperCount > 0;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onSubmit(new FormData(event.currentTarget));
  }

  return (
    <form id={RESERVATION_FORM_ID} onSubmit={handleSubmit} className="mt-5 space-y-6">
      <OrderSummary summary={summary} />

      <Field label={t.reserve.ordererName} htmlFor="ordererName" required>
        <input
          id="ordererName"
          name="ordererName"
          type="text"
          required
          autoComplete="name"
          value={orderer.name}
          onChange={(event) => onOrdererChange({ name: event.target.value })}
          placeholder={t.reserve.ordererNamePlaceholder}
          className={inputClassName}
        />
      </Field>

      <Field label={t.reserve.ordererPhone} htmlFor="ordererPhone" required>
        <input
          id="ordererPhone"
          name="ordererPhone"
          type="tel"
          inputMode="tel"
          required
          pattern={PHONE_PATTERN}
          title={t.reserve.phoneTitle}
          autoComplete="tel"
          value={orderer.phone}
          onChange={(event) => onOrdererChange({ phone: event.target.value })}
          placeholder={t.reserve.phonePlaceholder}
          className={inputClassName}
        />
        {ordererPrefilled && (
          <p className="mt-1.5 flex items-center gap-2 text-[12.5px] text-sub">
            <span>{t.reserve.prefilled}</span>
            {onForgetOrderer && (
              <button type="button" onClick={onForgetOrderer} className="shrink-0 font-semibold text-brand-dark underline">
                {t.reserve.prefilledForget}
              </button>
            )}
          </p>
        )}
      </Field>

      {needsColorChoice(summary.items) && <ColorField />}

      {asksSchool && <GraduationSchoolField count={graduationTopperCount} />}

      <div className="h-px bg-line" />

      {/* "승진식 꽃인가요?"는 날짜 칸에서 물음 (시간이 답에 따라 달라서) — 신청서엔 같은 답을 숨은 칸으로 */}
      {event !== null && event.topperCategories.length > 0 && forEvent !== null && (
        <input type="hidden" name="forEvent" value={forEvent ? "yes" : "no"} />
      )}

      <ReceiveMethodField
        value={receiveMethod}
        onChange={onReceiveMethodChange}
        hasOrchid={hasOrchid}
        hasAddressItems={hasAddressItems}
        totalPrice={summary.totalPrice}
      />

      <RecipientMessageField
        units={units}
        actions={unitActions}
        receiveMethod={receiveMethod}
        graduationTopper={graduationTopper && isGraduationTopperDate(date)}
      />

      {deliveryQuote && <DeliveryQuoteField quote={deliveryQuote} />}

      <div className="h-px bg-line" />

      <PaymentMethodField totalPrice={payableTotal} tossEnabled={tossEnabled} tossTestMode={tossTestMode} />

      <div className="h-px bg-line" />

      <DocumentRequestField />

      <PrivacyConsentField />

      <MarketingConsentField />
    </form>
  );
}
