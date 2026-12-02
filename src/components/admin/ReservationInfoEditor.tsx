"use client";

import { useState, useTransition } from "react";
import ErrorText from "@/components/ui/ErrorText";
import { getEventOn } from "@/data/events";
import {
  BLACKBOARD_CUSTOM,
  blackboardPresetsByCategory,
  messageOptionsByCategory,
} from "@/data/reservationOptions";
import { ko } from "@/i18n/ko";
import { describeDeliveryName, formatAdminTime } from "@/lib/adminFormat";
import { hasTopper, type MessageEdit } from "@/lib/recipientEdit";
import { needsDeliveryAddress } from "@/lib/units";
import { editReservationInfo } from "@/server/actions/admin";
import type {
  MessageType,
  ReservationDelivery,
  ReservationRequest,
} from "@/types/reservation";

/** 관리자가 고를 수 있는 받는 시간 — 오전 6시~오후 10시 (손님 예약 시간대보다 넓게, 예약 마감 규칙은 안 봄) */
const ADMIN_TIME_SLOTS = Array.from(
  { length: 17 },
  (_, index) => `${String(index + 6).padStart(2, "0")}:00`,
);

/** 저장된 메시지 → 고치기 칸 처음 값 (블랙보드 선택지가 없거나 모르는 id면 직접 입력) */
function initialMessage(delivery: ReservationDelivery): MessageEdit {
  const presets = blackboardPresetsByCategory[delivery.category];
  const known = presets?.some(
    (preset) => preset.id === delivery.blackboardPreset,
  );
  return {
    messageType: delivery.messageType,
    memo: delivery.memo,
    ribbonLeft: delivery.ribbonLeft,
    ribbonRight: delivery.ribbonRight,
    blackboard: known ? "" : delivery.blackboard,
    blackboardPreset: known ? delivery.blackboardPreset : BLACKBOARD_CUSTOM,
  };
}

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
 * 토퍼 보내는 분(수료식이면 수료 과정), 메시지(메모지·리본·블랙보드, 같은 날 추가), 호접난 식당. 검사는 손님 고치기와 같은 lib/recipientEdit, 기한 제한 없음
 */
export default function ReservationInfoEditor({
  id,
  request,
}: {
  id: string;
  request: ReservationRequest;
}) {
  const [open, setOpen] = useState(false);
  const [schedule, setSchedule] = useState({
    date: request.date,
    time: request.time,
  });
  const timeSlots = ADMIN_TIME_SLOTS.includes(request.time)
    ? ADMIN_TIME_SLOTS
    : [...ADMIN_TIME_SLOTS, request.time].sort();
  const [orderer, setOrderer] = useState({
    name: request.ordererName,
    phone: request.ordererPhone,
  });
  const [deliveries, setDeliveries] = useState(() =>
    request.deliveries.map((delivery) => ({
      recipientName: delivery.recipientName,
      recipientPhone: delivery.recipientPhone,
      recipientAddress: delivery.recipientAddress,
      topperSender: delivery.topperSender,
      topperCourse: delivery.topperCourse,
      message: initialMessage(delivery),
    })),
  );
  const orchidRestaurant =
    request.orchidDelivery?.method === "restaurant"
      ? request.orchidDelivery
      : null;
  const [orchid, setOrchid] = useState(() =>
    orchidRestaurant
      ? {
          restaurant: orchidRestaurant.restaurant,
          reservationName: orchidRestaurant.reservationName,
        }
      : null,
  );
  /** 저장하면서 주문자에게 "예약 내용이 변경되었습니다" 문자 (2026-12-02 사용자 요청, 기본 켜짐) */
  const [notify, setNotify] = useState(true);
  const [result, setResult] = useState<{ error: boolean; text: string } | null>(
    null,
  );
  const [isPending, startTransition] = useTransition();
  const asksCourse = Boolean(getEventOn(request.date)?.topperAsksCourse);

  type TextKey =
    | "recipientName"
    | "recipientPhone"
    | "recipientAddress"
    | "topperSender"
    | "topperCourse";
  const setDelivery = (index: number, key: TextKey, value: string) =>
    setDeliveries((current) =>
      current.map((item, i) =>
        i === index ? { ...item, [key]: value } : item,
      ),
    );
  const setMessage = (index: number, patch: Partial<MessageEdit>) =>
    setDeliveries((current) =>
      current.map((item, i) =>
        i === index
          ? { ...item, message: { ...item.message, ...patch } }
          : item,
      ),
    );

  if (!open) {
    return (
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => {
            setOpen(true);
            setResult(null);
          }}
          className="rounded-lg border border-field bg-white px-3 py-2 text-[13px] font-semibold text-brand-dark transition hover:border-brand"
        >
          ✏️ 날짜·예약자·받는 분·메시지 고치기
        </button>
        {result && !result.error && (
          <span aria-live="polite" className="text-[12px] text-sub">
            {result.text}
          </span>
        )}
      </div>
    );
  }

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (isPending) return;
    setResult(null);
    startTransition(async () => {
      try {
        const saved = await editReservationInfo(
          id,
          {
            schedule,
            orderer,
            deliveries: deliveries.map((item, index) => ({
              recipientName: item.recipientName,
              recipientPhone: item.recipientPhone,
              recipientAddress: item.recipientAddress,
              message: item.message,
              ...(hasTopper(request, request.deliveries[index])
                ? {
                    topperSender: item.topperSender,
                    ...(asksCourse ? { topperCourse: item.topperCourse } : {}),
                  }
                : {}),
            })),
            orchid,
          },
          notify,
        );
        if (saved.error) {
          setResult({ error: true, text: saved.error });
          return;
        }
        setOpen(false);
        setResult({
          error: false,
          text: ["저장됐어요 ✓", saved.notice].filter(Boolean).join(" "),
        });
      } catch {
        setResult({
          error: true,
          text: "저장하지 못했어요. 잠시 후 다시 시도해 주세요.",
        });
      }
    });
  };

  return (
    <form
      onSubmit={submit}
      className="space-y-3 rounded-xl border border-brand/40 bg-white p-3"
    >
      <p className="text-[14px] font-bold text-ink">
        ✏️ 날짜·예약자·받는 분·메시지 고치기
      </p>
      <div className="space-y-2 rounded-lg bg-soft p-2.5">
        <p className="text-[13px] font-bold text-ink">받는 날짜·시간</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="block">
            <span className="text-[12px] font-semibold text-sub">날짜</span>
            <input
              type="date"
              value={schedule.date}
              onChange={(event) =>
                setSchedule({ ...schedule, date: event.target.value })
              }
              required
              className={`${inputClass} mt-0.5`}
            />
          </label>
          <label className="block">
            <span className="text-[12px] font-semibold text-sub">시간</span>
            <select
              value={schedule.time}
              onChange={(event) =>
                setSchedule({ ...schedule, time: event.target.value })
              }
              className={`${inputClass} mt-0.5`}
            >
              {timeSlots.map((slot) => (
                <option key={slot} value={slot}>
                  {formatAdminTime(slot)}
                </option>
              ))}
            </select>
          </label>
        </div>
        <p className="text-[12px] text-sub">
          예약 마감·시간대 규칙은 보지 않아요. 날짜를 바꾸면 노션에서도 새 날짜
          표로 옮겨요.
        </p>
      </div>
      <div className="space-y-2 rounded-lg bg-soft p-2.5">
        <p className="text-[13px] font-bold text-ink">예약자 (보내는 분)</p>
        <div className="grid gap-2 sm:grid-cols-2">
          <Input
            label="성함"
            value={orderer.name}
            onChange={(name) => setOrderer({ ...orderer, name })}
            maxLength={50}
          />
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
        const needsAddress = needsDeliveryAddress(
          request.receiveMethod,
          delivery.category,
        );
        const topper = hasTopper(request, delivery);
        return (
          <div
            key={`${delivery.productId}-${delivery.unitNo}`}
            className="space-y-2 rounded-lg bg-soft p-2.5"
          >
            <p className="text-[13px] font-bold text-ink">
              {describeDeliveryName(request, delivery)}
            </p>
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
                onChange={(text) =>
                  setDelivery(index, "recipientAddress", text)
                }
                maxLength={200}
              />
            )}
            <MessageFields
              delivery={delivery}
              value={value.message}
              onChange={(patch) => setMessage(index, patch)}
            />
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
                    onChange={(text) =>
                      setDelivery(index, "topperCourse", text)
                    }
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
            onChange={(reservationName) =>
              setOrchid({ ...orchid, reservationName })
            }
            maxLength={50}
          />
        </div>
      )}
      <p className="text-[12px] text-sub">저장하면 노션 표도 같이 고쳐져요.</p>
      <label className="flex items-center gap-2 text-[13px] font-semibold text-ink">
        <input
          type="checkbox"
          checked={notify}
          onChange={(event) => setNotify(event.target.checked)}
          className="h-4 w-4 accent-brand"
        />
        주문자에게 변경 안내 문자 보내기 (매장 폰으로)
      </label>
      {result?.error && <ErrorText>{result.text}</ErrorText>}
      <div className="flex justify-end gap-2">
        <button
          type="button"
          onClick={() => {
            setOpen(false);
            setResult(null);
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

/** 메시지 고치기 — 그 종류에서 고를 수 있는 방식만 (data/reservationOptions의 messageOptionsByCategory) */
function MessageFields({
  delivery,
  value,
  onChange,
}: {
  delivery: ReservationDelivery;
  value: MessageEdit;
  onChange: (patch: Partial<MessageEdit>) => void;
}) {
  const types = messageOptionsByCategory[delivery.category];
  const presets = blackboardPresetsByCategory[delivery.category];
  return (
    <div className="space-y-2">
      <label className="block">
        <span className="text-[12px] font-semibold text-sub">메시지</span>
        <select
          value={value.messageType}
          onChange={(event) =>
            onChange({ messageType: event.target.value as MessageType })
          }
          disabled={types.length === 1}
          className={`${inputClass} mt-0.5`}
        >
          {types.map((type) => (
            <option key={type} value={type}>
              {ko.message.types[type]}
            </option>
          ))}
        </select>
      </label>
      {value.messageType === "memo" && (
        <label className="block">
          <span className="text-[12px] font-semibold text-sub">
            메모지 문구
          </span>
          <textarea
            value={value.memo}
            onChange={(event) => onChange({ memo: event.target.value })}
            rows={3}
            maxLength={500}
            className={`${inputClass} mt-0.5`}
          />
        </label>
      )}
      {value.messageType === "ribbon" && (
        <div className="grid gap-2 sm:grid-cols-2">
          <Input
            label="리본 한쪽"
            value={value.ribbonLeft}
            onChange={(ribbonLeft) => onChange({ ribbonLeft })}
            maxLength={50}
          />
          <Input
            label="리본 다른 쪽"
            value={value.ribbonRight}
            onChange={(ribbonRight) => onChange({ ribbonRight })}
            maxLength={50}
          />
        </div>
      )}
      {value.messageType === "blackboard" && (
        <>
          {presets && (
            <label className="block">
              <span className="text-[12px] font-semibold text-sub">
                블랙보드 문구 고르기
              </span>
              <select
                value={value.blackboardPreset}
                onChange={(event) =>
                  onChange({ blackboardPreset: event.target.value })
                }
                className={`${inputClass} mt-0.5`}
              >
                {presets.map((preset) => (
                  <option key={preset.id} value={preset.id}>
                    {ko.blackboardPresets[preset.id]}
                  </option>
                ))}
                <option value={BLACKBOARD_CUSTOM}>{ko.message.custom}</option>
              </select>
            </label>
          )}
          {(!presets || value.blackboardPreset === BLACKBOARD_CUSTOM) && (
            <Input
              label="블랙보드 문구"
              value={value.blackboard}
              onChange={(blackboard) => onChange({ blackboard })}
              maxLength={100}
            />
          )}
        </>
      )}
    </div>
  );
}
