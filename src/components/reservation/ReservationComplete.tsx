import Link from "next/link";
import { lookupPath } from "@/data/shop";
import { useT } from "@/hooks/useLocale";
import { useLookupT } from "@/hooks/useLookupT";
import { formatReceiptNumber } from "@/lib/format";
import type { SelectionSummary } from "@/lib/selection";
import {
  describeMessage,
  describeRecipient,
  describeTopper,
  fullRecipientAddress,
  getUnitLabel,
  needsDeliveryAddress,
  type ResolvedUnit,
} from "@/lib/units";
import BankAccountCard from "./BankAccountCard";
import StorePayCard from "./StorePayCard";
import DocumentsPanel from "./DocumentsPanel";
import OrderSummary from "./OrderSummary";
import ShareReservationButtons from "./ShareReservationButtons";
import TossPaymentCard from "./TossPaymentCard";
import type { SubmittedReservation } from "./useReservation";

export default function ReservationComplete({
  submitted,
  summary,
  units,
}: {
  submitted: SubmittedReservation;
  summary: SelectionSummary;
  units: ResolvedUnit[];
}) {
  const t = useT();
  const l = useLookupT();
  const reservation = submitted.request;
  const payment = t.payment.methods[reservation.paymentMethod];
  const { orchidDelivery } = reservation;

  return (
    <div role="status" className="mt-5 text-center">
      {/* 1. 완료 */}
      <div className="rounded-2xl bg-brand-tint px-5 py-7">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand text-3xl text-white shadow-sm">
          ✓
        </span>
        <p className="mt-3 text-[20px] font-extrabold text-ink">{t.complete.title}</p>
        <p className="mx-auto mt-3 inline-block rounded-xl bg-white px-4 py-2 text-[18px] font-extrabold tracking-wide text-brand-dark">
          {t.complete.receiptNumber(formatReceiptNumber(submitted.id))}
        </p>
        <p className="mt-1.5 text-[12.5px] text-sub">{t.complete.receiptNote}</p>
        <p className="mt-2 text-[13px] text-body">{t.complete.orderer(reservation.ordererName, reservation.ordererPhone)}</p>
      </div>

      {/* 결제 방법별 다음 할 일 — 완료 바로 아래에 크게 (2026-12-26 사용자 요청 "보기 쉽게") */}
      <section className="mt-4 space-y-2 rounded-2xl border-2 border-brand bg-white p-3 text-left">
        <p className="px-1 text-[15px] font-extrabold text-ink">👉 {t.complete.nextTitle}</p>
        <p className="px-1 text-[13px] font-bold text-brand-dark">{t.complete.paymentMethod(payment.label)}</p>
        {!reservation.tossPayment && reservation.cardKind !== "store" && <p className="px-1 text-[14px] text-body">{payment.complete}</p>}
        {reservation.tossPayment && (
          <TossPaymentCard
            reservationId={submitted.id}
            phone={reservation.ordererPhone}
            method={reservation.paymentMethod}
            status="received"
            payment={null}
          />
        )}
        {reservation.paymentMethod === "bank" && !reservation.tossPayment && (
          <>
            <BankAccountCard deadline={submitted.paymentDeadline} />
            {reservation.cashReceiptType !== "none" && (
              <p className="px-1 text-[13px] text-body">
                {reservation.cashReceiptType === "taxInvoice"
                  ? t.complete.taxInvoice(reservation.taxInvoiceCompany ?? "", reservation.cashReceiptNumber, reservation.taxInvoiceEmail ?? "")
                  : t.complete.cashReceipt(
                      t.payment.cashReceiptOptions[reservation.cashReceiptType],
                      reservation.cashReceiptNumber,
                    )}
              </p>
            )}
          </>
        )}
        {reservation.paymentMethod === "card" && reservation.cardKind === "store" && (
          <StorePayCard deadline={submitted.paymentDeadline} />
        )}
        {reservation.paymentMethod === "card" && !reservation.tossPayment && reservation.cardKind !== "store" && (
          <p className="px-1 text-[13px] text-body">
            {t.complete.cardPayer(
              reservation.cardPayer === "other" ? reservation.cardPayerContact : t.complete.cardPayerSame,
            )}
          </p>
        )}
        {reservation.paymentMethod === "paypal" && (
          <p className="px-1 text-[13px] text-body">
            {t.complete.paypal(t.format.price(reservation.paypalAmount), reservation.paypalEmail)}
          </p>
        )}
      </section>

      {/* 3. 버튼 — 처음 화면으로 / 예약 조회 (2026-12-26 사용자 요청: 완료 후 홈으로 돌아가는 단추) */}
      <div className="mt-4 grid grid-cols-2 gap-2">
        <HomeButton label={t.complete.homeButton} primary />
        <Link
          href={lookupPath}
          className="flex h-12 items-center justify-center rounded-xl border-2 border-brand bg-white px-2 text-[14px] font-bold text-brand-dark transition hover:bg-brand-tint"
        >
          {l.completeLookup}
        </Link>
      </div>
      <p className="mt-1.5 text-[12px] text-sub">{l.completeLookupNote}</p>
      <p className="mx-auto mt-3 rounded-xl bg-soft px-4 py-2.5 text-[13px] font-semibold text-body">📱 {t.complete.reminder}</p>
      <ShareReservationButtons id={submitted.id} request={reservation} />

      {/* 4. 예약 내용 */}
      <h3 className="mt-7 border-t border-line pt-5 text-left text-[16px] font-extrabold text-ink">{t.complete.detailsTitle}</h3>

      {reservation.documents.length > 0 && <DocumentsPanel id={submitted.id} reservation={reservation} />}

      <div className="mt-3">
        <OrderSummary summary={summary} />
      </div>

      <p className="mt-3 rounded-xl border border-line px-4 py-3 text-left text-[13px] font-bold text-ink">
        {t.complete.receiveMethod(t.receive.methods[reservation.receiveMethod].label)}
      </p>

      {orchidDelivery && (
        <p className="mt-2 rounded-xl border border-line px-4 py-3 text-left text-[13px] text-body">
          {t.complete.orchidDelivery(
            orchidDelivery.method === "restaurant"
              ? t.orchidDelivery.describeRestaurant(
                  t.restaurants[orchidDelivery.restaurant as keyof typeof t.restaurants] ?? orchidDelivery.restaurant,
                  orchidDelivery.reservationName,
                )
              : t.orchidDelivery.describePickup,
          )}
        </p>
      )}

      <ul className="mt-3 space-y-2 text-left text-[13px]">
        {units.map(({ unit, recipient, topper, topperAvailable, message }, index) => (
          <li key={unit.key} className="rounded-xl border border-line px-4 py-3">
            <p className="font-bold text-ink">
              {index + 1}. {getUnitLabel(unit, t)}
            </p>
            <p className="mt-1 text-body">{t.complete.recipient(describeRecipient(recipient, t))}</p>
            {needsDeliveryAddress(reservation.receiveMethod, unit.product.category) && (
              <p className="text-body">{t.complete.address(fullRecipientAddress(recipient))}</p>
            )}
            {topperAvailable && <p className="text-body">{describeTopper(topper, t)}</p>}
            <p className="text-body">{t.complete.message(describeMessage(message, t))}</p>
          </li>
        ))}
      </ul>

      <div className="mt-6">
        <HomeButton label={t.complete.homeButton} />
      </div>
    </div>
  );
}

/** 처음 화면으로 — 페이지를 새로 열어 신청서를 깨끗하게 (같은 주소라 Link로는 완료 화면이 그대로 남음) */
function HomeButton({ label, primary = false }: { label: string; primary?: boolean }) {
  return (
    <button
      type="button"
      onClick={() => window.location.assign(window.location.origin)}
      className={`flex h-12 w-full items-center justify-center rounded-xl px-2 text-[14px] font-bold transition ${
        primary ? "bg-brand text-white hover:bg-brand-dark" : "border border-field bg-white text-body hover:border-brand"
      }`}
    >
      {label}
    </button>
  );
}
