"use client";

import type { ReactNode } from "react";
import BankAccountCard from "@/components/reservation/BankAccountCard";
import StorePayCard from "@/components/reservation/StorePayCard";
import DocumentsPanel from "@/components/reservation/DocumentsPanel";
import TossPaymentCard from "@/components/reservation/TossPaymentCard";
import { getAddOnIcon, type ChocolateId } from "@/data/chocolates";
import { findBlackboardPreset } from "@/data/reservationOptions";
import { maskReceiptNumber } from "@/lib/customerLookup";
import { useLookupT } from "@/hooks/useLookupT";
import { useT } from "@/hooks/useLocale";
import { parseDateKey } from "@/lib/date";
import { getSavedItemName } from "@/lib/selection";
import { getSlotHour } from "@/lib/time";
import type { CustomerReservationView, ReservationDelivery } from "@/types/reservation";

/** 손님 예약 조회 결과 — 신청한 내용을 손님 언어로 (매장 메모 등은 받지 않음) */
/** phone: 조회할 때 적은 예약자 연락처 — 온라인 결제 [결제하기]에 씀 (모르면 null) */
export default function LookupReservationDetails({
  reservation,
  phone = null,
}: {
  reservation: CustomerReservationView;
  phone?: string | null;
}) {
  const t = useT();
  const l = useLookupT();
  const { request, status, cancelRequestedAt } = reservation;
  const date = parseDateKey(request.date);
  const payment = t.payment.methods[request.paymentMethod];
  const quantities = Object.fromEntries(request.items.map((item) => [item.productId, item.quantity]));

  const describeMessage = (delivery: ReservationDelivery) => {
    switch (delivery.messageType) {
      case "none":
        return t.message.describeNone;
      case "memo":
        return t.message.describeMemo(delivery.memo);
      case "ribbon":
        return t.message.describeRibbon(delivery.ribbonLeft, delivery.ribbonRight);
      case "blackboard": {
        const preset = findBlackboardPreset(delivery.category, delivery.blackboardPreset);
        return t.message.describeBlackboard(preset && !preset.text ? t.blackboardPresets[preset.id] : delivery.blackboard);
      }
    }
  };

  const canceled = status === "canceled";
  const statusText = canceled ? l.status.canceled : cancelRequestedAt ? l.cancelRequested : l.status[status];

  // 아직 입금(결제) 전이면 계좌·결제 칸을 맨 위로 — 조회하는 가장 큰 이유라 아래까지 안 내려가도 되게
  const payFirst = status === "received" && !cancelRequestedAt;
  const paymentCard = (
    <Card title={l.sections.payment}>
      <p className="text-[14px] font-bold text-ink">{payment.label}</p>
      {request.tossPayment && !cancelRequestedAt && (
        <div className="mt-2 rounded-xl bg-panel p-2">
          <TossPaymentCard
            reservationId={reservation.id}
            phone={phone}
            method={request.paymentMethod}
            status={status}
            payment={reservation.payment}
          />
        </div>
      )}
      {request.paymentMethod === "bank" && !request.tossPayment && status === "received" && !cancelRequestedAt && (
        <div className="mt-2 rounded-xl bg-panel p-2">
          <p className="px-1 pb-2 text-[13px] text-body">{payment.complete}</p>
          <BankAccountCard deadline={reservation.paymentDeadline} />
        </div>
      )}
      {request.paymentMethod === "bank" && request.cashReceiptType !== "none" && (
        <p className="mt-1 text-[13px] text-body">
          {request.cashReceiptType === "taxInvoice"
            ? t.complete.taxInvoice(request.taxInvoiceCompany ?? "", request.cashReceiptNumber, request.taxInvoiceEmail ?? "")
            : t.complete.cashReceipt(t.payment.cashReceiptOptions[request.cashReceiptType], request.cashReceiptNumber)}
        </p>
      )}
      {request.paymentMethod === "card" && request.cardKind === "store" && status === "received" && !cancelRequestedAt && (
        <div className="mt-2 rounded-xl bg-panel p-2">
          <StorePayCard deadline={reservation.paymentDeadline} />
        </div>
      )}
      {request.paymentMethod === "card" && !request.tossPayment && request.cardKind !== "store" && (
        <p className="mt-1 text-[13px] text-body">
          {t.complete.cardPayer(request.cardPayer === "other" ? request.cardPayerContact : t.complete.cardPayerSame)}
        </p>
      )}
      {request.paymentMethod === "paypal" && (
        <p className="mt-1 text-[13px] text-body">
          {t.complete.paypal(t.format.price(request.paypalAmount), request.paypalEmail)}
        </p>
      )}
    </Card>
  );

  return (
    <div className="space-y-3">
      <div
        className={`rounded-2xl px-4 py-4 ${canceled ? "bg-soft" : cancelRequestedAt ? "border border-danger/40 bg-white" : "bg-panel"}`}
      >
        <p className="text-[13px] text-sub">
          {l.receiptLabel}{" "}
          <span className="font-mono font-bold text-ink">{maskReceiptNumber(reservation.receiptNumber)}</span>
        </p>
        <p className={`mt-1 text-[17px] font-extrabold ${canceled ? "text-sub" : cancelRequestedAt ? "text-danger" : "text-brand-dark"}`}>
          {statusText}
        </p>
        {!canceled && !cancelRequestedAt && <ProgressSteps status={status} labels={l.progress} />}
        {/* 언제 받는지 — 상태와 한 칸에 */}
        <div className="mt-4 rounded-xl bg-white px-4 py-3">
          <p className="text-[13px] font-bold text-sub">{l.sections.schedule}</p>
          <p className={`mt-0.5 text-[20px] font-extrabold leading-snug ${canceled ? "text-sub" : "text-ink"}`}>
            {t.format.dateLong(date.getMonth() + 1, date.getDate(), date.getDay())} {t.format.time(getSlotHour(request.time))}
          </p>
          <p className="mt-0.5 text-[13.5px] font-semibold text-body">{t.receive.methods[request.receiveMethod].label}</p>
          <p className="mt-0.5 text-[13px] text-sub">{t.complete.orderer(request.ordererName, request.ordererPhone)}</p>
        </div>
      </div>

      {payFirst && paymentCard}

      <Card title={l.sections.items}>
        <ul className="divide-y divide-line">
          {request.items.map((item) => (
            <li key={item.productId} className="flex justify-between gap-3 py-2 text-[14px]">
              <span className="text-ink">
                {getSavedItemName(item, t)} × {item.quantity}
              </span>
              <span className="shrink-0 text-body">{t.format.price(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>
        {(request.chocolates ?? []).length > 0 && (
          <ul className="divide-y divide-line border-t border-line">
            {request.chocolates.map((chocolate) => (
              <li key={chocolate.chocolateId} className="flex justify-between gap-3 py-2 text-[14px]">
                <span className="text-ink">
                  {getAddOnIcon(chocolate.chocolateId)} {t.chocolate.items[chocolate.chocolateId as ChocolateId]?.name ?? chocolate.chocolateId} ×{" "}
                  {chocolate.quantity}
                </span>
                <span className="shrink-0 text-body">{t.format.price(chocolate.price * chocolate.quantity)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-1 flex justify-between border-t border-line pt-2 text-[15px] font-extrabold text-ink">
          <span>{l.sections.total(request.totalQuantity)}</span>
          <span>{t.format.price(request.totalPrice)}</span>
        </p>
        {request.orchidDelivery && (
          <p className="mt-1 text-[13px] text-body">
            {t.complete.orchidDelivery(
              request.orchidDelivery.method === "restaurant"
                ? t.orchidDelivery.describeRestaurant(
                    t.restaurants[request.orchidDelivery.restaurant as keyof typeof t.restaurants] ??
                      request.orchidDelivery.restaurant,
                    request.orchidDelivery.reservationName,
                  )
                : t.orchidDelivery.describePickup,
            )}
          </p>
        )}
      </Card>

      <Card title={l.sections.deliveries}>
        <ul className="space-y-2 text-[13px]">
          {request.deliveries.map((delivery) => {
            const name = getSavedItemName(delivery, t);
            const quantity = quantities[delivery.productId] ?? 1;
            const recipient = [delivery.recipientName, delivery.recipientPhone].filter(Boolean).join(" · ");
            return (
              <li key={`${delivery.productId}-${delivery.unitNo}`} className="rounded-xl bg-soft px-3 py-2.5">
                <p className="font-bold text-ink">
                  {quantity > 1 ? t.format.unitName(name, delivery.unitNo, quantity) : name}
                </p>
                <p className="mt-1 text-body">{t.complete.recipient(recipient || t.recipient.describeEmpty)}</p>
                {delivery.recipientAddress && (
                  <p className="text-body">{t.complete.address(delivery.recipientAddress)}</p>
                )}
                {(delivery.topperSender || delivery.topperCourse) && (
                  <p className="text-body">{t.topper.describe(delivery.topperSender, delivery.topperCourse)}</p>
                )}
                <p className="text-body">{t.complete.message(describeMessage(delivery))}</p>
              </li>
            );
          })}
        </ul>
      </Card>

      {!payFirst && paymentCard}

      {request.documents.length > 0 && !canceled && <DocumentsPanel id={reservation.id} reservation={request} />}
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-2xl border border-line px-4 py-3">
      <h2 className="mb-1.5 text-[13px] font-bold text-sub">{title}</h2>
      {children}
    </section>
  );
}

const PROGRESS = ["received", "confirmed", "made", "delivered"] as const;

/** 진행 단계 — 접수 → 입금 확인 → 제작 완료 → 전달 완료 (2026-12-26 사용자 요청 "알기 쉽게") */
function ProgressSteps({
  status,
  labels,
}: {
  status: CustomerReservationView["status"];
  labels: Record<(typeof PROGRESS)[number], string>;
}) {
  const current = PROGRESS.indexOf(status as (typeof PROGRESS)[number]);
  return (
    <ol className="mt-3 grid grid-cols-4 gap-1" aria-label={labels[PROGRESS[Math.max(0, current)]]}>
      {PROGRESS.map((step, index) => {
        const done = index <= current;
        return (
          <li key={step} className="flex flex-col items-center gap-1 text-center">
            <span
              className={`h-1.5 w-full rounded-full ${done ? "bg-brand" : "bg-white"}`}
              aria-hidden
            />
            <span
              className={`text-[11.5px] leading-tight ${index === current ? "font-extrabold text-brand-dark" : done ? "font-semibold text-body" : "text-sub"}`}
            >
              {done ? "✓ " : ""}
              {labels[step]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
