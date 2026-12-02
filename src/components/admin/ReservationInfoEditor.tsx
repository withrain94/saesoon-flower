"use client";

import { useState, useTransition } from "react";
import ErrorText from "@/components/ui/ErrorText";
import { getEventOn } from "@/data/events";
import { describeDeliveryName } from "@/lib/adminFormat";
import { hasTopper } from "@/lib/recipientEdit";
import { needsDeliveryAddress } from "@/lib/units";
import { editReservationInfo } from "@/server/actions/admin";
import type { ReservationRequest } from "@/types/reservation";

const inputClass =
  "w-full rounded-lg border border-field bg-white px-3 py-2 text-[14px] text-ink placeholder:text-faint focus:border-brand focus:outline-none";

function Input({
  label,
  value,
  onChange,
  maxLength,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  maxLength: number;
  placeholder?: string;
}) {
  return (
    <label className="block">
      <span className="text-[12px] font-semibold text-sub">{label}</span>
      <input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        maxLength={maxLength}
        placeholder={placeholder}
        className={`${inputClass} mt-0.5`}
      />
    </label>
  );
}

/**
 * 관리자 예약 상세 "✏️ 예약자·받는 분 고치기" (2026-12-02 사용자 요청) — 예약자 성함·연락처, 상품마다 받는 분 성함·연락처·배송지,
 * 토퍼 보내는 분(수료식이면 수료 과정), 호접난 식당. 검사는 손님 고치기와 같은 lib/recipientEdit, 기한 제한 없음
 */
export default function ReservationInfoEditor({ id, request }: { id: string; request: ReservationRequest }) {
  const [open, setOpen] = useState(false);
  const [orderer, setOrderer] = useState({ name: request.ordererName, phone: request.ordererPhone });
  const [deliveries, setDeliveries] = useState(() =>
    request.deliveries.map(({ recipientName, recipientPhone, recipientAddress, topperSender, topperCourse }) => ({
      recipientName,
      recipientPhone,
      recipientAddress,
      topperSender,
      topperCourse,
    })),
  );
  const orchidRestaurant = request.orchidDelivery?.method === "restaurant" ? request.orchidDelivery : null;
  const [orchid, setOrchid] = useState(() =>
    orchidRestaurant ? { restaurant: orchidRestaurant.restaurant, reservationName: orchidRestaurant.reservationName } : null,
  );
  const [message, setMessage] = useState<{ error: boolean; text: string } | null>(null);
  const [isPending, startTransition] = useTransition();
  const asksCourse = Boolean(getEventOn(request.date)?.topperAsksCourse);

  const setDelivery = (index: number, key: keyof (typeof deliveries)[number], value: string) =>
    setDeliveries((current) => current.map((item, i) => (i === index ? { ...item, [key]: value } : item)));

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setMessage(null);
          }}
          className="rounded-lg border border-field bg-white px-3 py-2 text-[13px] font-semibold text-brand-dark transition hover:border-brand"
        >
          ✏️ 예약자·받는 분·토퍼 고치기
        </button>
        {message && !message.error && (
          <span aria-live="polite" className="text-[12px] text-sub">
            {message.text}
          </span>
        )}
      </div>
    );
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isPending) return;
    setMessage(null);
    startTransition(async () => {
      try {
        const result = await editReservationInfo(id, {
          orderer,
          deliveries: deliveries.map((item, index) => ({
            recipientName: item.recipientName,
            recipientPhone: item.recipientPhone,
            recipientAddress: item.recipientAddress,
            ...(hasTopper(request, request.deliveries[index])
              ? { topperSender: item.topperSender, ...(asksCourse ? { topperCourse: item.topperCourse } : {}) }
              : {}),
          })),
          orchid,
        });
        if (result.error) {
          setMessage({ error: true, text: result.error });
          return;
        }
        setOpen(false);
        setMessage({ error: false, text: ["저장됐어요 ✓", result.notice].filter(Boolean).join(" ") });
      } catch {
        setMessage({ error: true, text: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." });
      }
    });
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border border-brand/40 bg-white p-3">
      <p className="text-[14px] font-bold text-ink">✏️ 예약자·받는 분·토퍼 고치기</p>
      <div className="space-y-2 rounded-lg bg-soft p-2.5">
        <p className="text-[13px] font-bold text-ink">예약자 (보내는 분)</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Input label="성함" value={orderer.name} onChange={(name) => setOrderer({ ...orderer, name })} maxLength={50} />
          <Input
            label="연락처"
            value={orderer.phone}
            onChange={(phone) => setOrderer({ ...orderer, phone })}
            maxLength={25}
            placeholder="010-0000-0000"
          />
        </div>
      </div>
      {request.deliveries.map((delivery, index) => {
        const value = deliveries[index];
        const needsAddress = needsDeliveryAddress(request.receiveMethod, delivery.category);
        const topper = hasTopper(request, delivery);
        return (
          <div key={`${delivery.productId}-${delivery.unitNo}`} className="space-y-2 rounded-lg bg-soft p-2.5">
            <p className="text-[13px] font-bold text-ink">{describeDeliveryName(request, delivery)}</p>
            <div className="grid gap-2 sm:grid-cols-2">
              <Input
                label="받는 분 성함"
                value={value.recipientName}
                onChange={(text) => setDelivery(index, "recipientName", text)}
                maxLength={50}
              />
              <Input
                label="받는 분 연락처"
                value={value.recipientPhone}
                onChange={(text) => setDelivery(index, "recipientPhone", text)}
                maxLength={25}
              />
            </div>
            {needsAddress && (
              <Input
                label="배송지"
                value={value.recipientAddress}
                onChange={(text) => setDelivery(index, "recipientAddress", text)}
                maxLength={200}
              />
            )}
            {topper && (
              <div className="grid gap-2 sm:grid-cols-2">
                <Input
                  label="토퍼 보내는 분"
                  value={value.topperSender}
                  onChange={(text) => setDelivery(index, "topperSender", text)}
                  maxLength={40}
                  placeholder="예: 총무과 일동"
                />
                {asksCourse && (
                  <Input
                    label="토퍼 수료 과정"
                    value={value.topperCourse}
                    onChange={(text) => setDelivery(index, "topperCourse", text)}
                    maxLength={40}
                  />
                )}
              </div>
            )}
          </div>
        );
      })}
      {orchid && (
        <div className="grid gap-2 rounded-lg bg-soft p-2.5 sm:grid-cols-2">
          <Input
            label="호접난 식당"
            value={orchid.restaurant}
            onChange={(restaurant) => setOrchid({ ...orchid, restaurant })}
            maxLength={200}
          />
          <Input
            label="식당 예약 이름"
            value={orchid.reservationName}
            onChange={(reservationName) => setOrchid({ ...orchid, reservationName })}
            maxLength={50}
          />
        </div>
      )}
      <p className="text-[12px] text-sub">저장하면 노션 표도 같이 고쳐져요. 손님에게 알림은 가지 않아요.</p>
      {message?.error && <ErrorText>{message.text}</ErrorText>}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setMessage(null);
          }}
          className="rounded-lg border border-field bg-white px-4 py-2 text-[13px] font-semibold text-body"
        >
          닫기
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-brand px-4 py-2 text-[13px] font-bold text-white transition hover:bg-brand-dark disabled:bg-disabled"
        >
          {isPending ? "저장 중…" : "고친 내용 저장"}
        </button>
      </div>
    </form>
  );
}
