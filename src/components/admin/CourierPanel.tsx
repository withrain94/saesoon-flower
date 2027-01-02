"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import Checkbox from "@/components/ui/Checkbox";
import ErrorText from "@/components/ui/ErrorText";
import { ko } from "@/i18n/ko";
import { formatAdminDateTime } from "@/lib/adminFormat";
import { parseCourierCost, withholding } from "@/lib/courierSettlement";
import { canSendDriverReadySms, courierAnswer, DRIVER_NOTE_MAX, DRIVER_SMS_WAIT_MS, type DriverReadySmsStatus } from "@/lib/driverJobs";
import { courierDriverId, driverLabel, type DriverOption } from "@/lib/drivers";
import { recalcCourierCost, setCourier } from "@/server/actions/admin";
import { removeDriverPhotoByAdmin, resendDriverRequestSms, sendDriverReadySms, setCourierNote, type DriverPhotoResult } from "@/server/actions/driver";
import type { CompletionPhoto } from "@/server/completionPhotos";
import type { ReservationRequest, ReservationStatus } from "@/types/reservation";

/** 문자 결과를 기다리는 동안 화면을 다시 불러오는 간격 */
const SMS_POLL_MS = 5_000;

/**
 * 기사님께 부탁 + 카카오퀵 기준 요금 (관리자 상세, 2026-12-29 사용자 요청) — 배송 예약만.
 * 정산(일자별 카카오퀵 기준 요금·3.3% 원천징수·실지급)은 /admin/courier
 */
export default function CourierPanel({
  id,
  request,
  status,
  readySms,
  driverPhotos = [],
  drivers = [],
}: {
  id: string;
  request: ReservationRequest;
  status: ReservationStatus;
  readySms: DriverReadySmsStatus | null;
  /** 기사님이 기사님 화면(/driver)에서 올린 배송 완료 사진 */
  driverPhotos?: CompletionPhoto[];
  /** 부탁할 수 있는 기사님 — 여러 명이면 골라서 부탁 (2027-01-01 사용자 요청) */
  drivers?: DriverOption[];
}) {
  const courier = request.courier;
  const [driverId, setDriverId] = useState<string | null>(null);
  const assigned = driverLabel(drivers.find((driver) => driver.id === courierDriverId(courier))?.name);
  const [note, setNote] = useState(courier?.note ?? "");
  const [noteSaved, setNoteSaved] = useState(false);
  const [photos, setPhotos] = useState(driverPhotos);
  const [costText, setCostText] = useState(courier?.cost != null ? String(courier.cost) : "");
  // 서버가 요금을 자동으로 채우면(카카오퀵) 입력 칸도 따라감
  const [shownCost, setShownCost] = useState(courier?.cost ?? null);
  if ((courier?.cost ?? null) !== shownCost) {
    setShownCost(courier?.cost ?? null);
    setCostText(courier?.cost != null ? String(courier.cost) : "");
  }
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  // 요청 문자·제작 완료 문자는 저장 뒤 서버가 따로 보냄 → 결과가 적힐 때까지 잠깐씩 화면을 새로 불러옴
  const router = useRouter();
  const [stoppedWaiting, setStoppedWaiting] = useState<string | null>(null);
  const requestStartedAt =
    courier && courierAnswer(courier) === "waiting" && !courier.smsSentAt && !courier.notifiedAt && !courier.smsError
      ? (courier.smsStartedAt ?? courier.requestedAt)
      : null;
  const waitingFor = requestStartedAt ?? (readySms?.state === "sending" ? readySms.updatedAt : null);
  const smsSending = waitingFor !== null && stoppedWaiting !== waitingFor;
  useEffect(() => {
    if (!smsSending || !waitingFor) return;
    const expired = () => Date.now() - new Date(waitingFor).getTime() > DRIVER_SMS_WAIT_MS;
    const first = setTimeout(() => expired() && setStoppedWaiting(waitingFor), 0);
    const timer = setInterval(() => (expired() ? setStoppedWaiting(waitingFor) : router.refresh()), SMS_POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [smsSending, waitingFor, router]);
  if (request.receiveMethod !== "delivery") return null;

  const save = (requested: boolean, text: string) => {
    const cost = parseCourierCost(text);
    if (requested && text.trim() && cost === null) {
      setError("카카오퀵 기준 요금을 숫자로 적어 주세요.");
      return;
    }
    // 체크하면 바로 문자가 나가므로 기사님이 여러 명이면 먼저 고르게
    if (requested && !courier && drivers.length > 1 && !driverId) {
      setError("부탁할 기사님을 먼저 골라 주세요.");
      return;
    }
    setError(null);
    setSaved(false);
    setNotice(null);
    startTransition(async () => {
      const result: Awaited<ReturnType<typeof setCourier>> = await setCourier(id, requested, requested ? cost : null, driverId).catch(() => ({
        error: "저장됐는지 확인하지 못했어요. 새로고침해서 확인해 주세요.",
      }));
      if (result.error) setError(result.error);
      else {
        setSaved(true);
        setNotice(result.notice ?? null);
      }
    });
  };

  const recalc = () => {
    setError(null);
    setSaved(false);
    setNotice(null);
    startTransition(async () => {
      const result = await recalcCourierCost(id).catch(() => ({ error: "카카오퀵 요금을 불러오지 못했어요." }));
      if (result.error) setError(result.error);
      else setNotice("🔄 카카오퀵 요금을 다시 계산했어요.");
    });
  };

  const resend = () => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await resendDriverRequestSms(id).catch(() => ({ error: "문자를 보내지 못했어요." }));
      if (result.error) setError(result.error);
    });
  };

  const answer = courierAnswer(courier);
  const showReadySms = canSendDriverReadySms(status, request);
  const sendReady = () => {
    const checkOnly = readySms?.state === "sending";
    if (!checkOnly && !window.confirm(`이 배송 건의 제작이 완료되었다고 ${assigned}께 문자 보낼까요?`)) return;
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await sendDriverReadySms(id, checkOnly).catch(() => ({ error: "발송을 확인하지 못했어요. 매장 폰의 보낸 문자함을 확인해 주세요." }));
      if (result.error) setError(result.error);
    });
  };

  const saveNote = () => {
    setError(null);
    setNoteSaved(false);
    startTransition(async () => {
      const result = await setCourierNote(id, note).catch(() => ({ error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." }));
      if (result.error) setError(result.error);
      else setNoteSaved(true);
    });
  };

  const removePhoto = (name: string) => {
    if (!window.confirm("기사님이 올린 이 사진을 지울까요?")) return;
    startTransition(async () => {
      const result: DriverPhotoResult = await removeDriverPhotoByAdmin(id, name).catch(() => ({ error: "지우지 못했어요." }));
      if (result.error !== null) setError(result.error);
      else setPhotos(result.photos);
    });
  };

  const typed = parseCourierCost(costText);
  const preview = typed !== null ? withholding(typed) : null;
  return (
    <div className="space-y-2 rounded-xl border border-line bg-soft px-3 py-3">
      {!courier && drivers.length > 1 && (
        <div role="radiogroup" aria-label="부탁할 기사님" className="flex flex-wrap items-center gap-1.5">
          <span className="text-[13px] font-semibold text-body">어느 기사님께?</span>
          {drivers.map((driver) => (
            <button
              key={driver.id}
              type="button"
              role="radio"
              aria-checked={driverId === driver.id}
              disabled={isPending}
              onClick={() => {
                setDriverId(driver.id);
                setError(null);
              }}
              className={`rounded-full px-3 py-1.5 text-[13px] font-bold disabled:opacity-60 ${
                driverId === driver.id ? "bg-brand text-white" : "border border-field bg-white text-body"
              }`}
            >
              {driverLabel(driver.name)}
            </button>
          ))}
        </div>
      )}
      <Checkbox checked={Boolean(courier)} onChange={(checked) => !isPending && save(checked, costText)}>
        {courier ? `🛵 ${assigned}께 부탁 · ${formatAdminDateTime(courier.requestedAt)}` : isPending ? "🛵 기사님께 부탁하는 중…" : "🛵 기사님께 부탁"}
      </Checkbox>
      {courier && (
        <div className="space-y-1.5 pl-1">
          {/* 기사님 답 — 수락해야 최종 결정 (2026-12-29 사용자 요청) */}
          {answer === "accepted" ? (
            <p className="rounded-lg bg-white px-2.5 py-1.5 text-[13.5px] font-bold text-brand-dark">
              ✅ {assigned} 수락 — 확정{courier.answeredAt ? ` · ${formatAdminDateTime(courier.answeredAt)}` : ""}
              {courier.deliveredSmsAt && (
                <span className="block text-[12.5px] font-semibold text-body">
                  📱 배송 완료 사진 올라옴 → 주문자에게 배송 완료 문자 · {formatAdminDateTime(courier.deliveredSmsAt)}
                </span>
              )}
              <span className={`block text-[12.5px] font-semibold ${courier.paidAt ? "text-body" : "text-danger"}`}>
                {courier.paidAt ? `💸 기사님께 배송비 지급 완료 · ${formatAdminDateTime(courier.paidAt)}` : "💸 기사님께 배송비 아직 안 드림 (기사님 정산 화면에서 날짜별 [지급 완료])"}
              </span>
            </p>
          ) : answer === "declined" ? (
            <p className="rounded-lg bg-white px-2.5 py-1.5 text-[13.5px] font-bold text-danger">
              ❌ {assigned} 거절{courier.answeredAt ? ` · ${formatAdminDateTime(courier.answeredAt)}` : ""} — 다른 방법으로 배송해 주세요. 다시 부탁하거나 다른 기사님께 부탁하려면 체크를 껐다 켜요.
            </p>
          ) : (
            <div className="rounded-lg bg-white px-2.5 py-1.5 text-[13.5px]">
              <p className="font-bold text-ink">⏳ {assigned} 수락 기다리는 중 (아직 확정 아님)</p>
              {smsSending ? (
                <p aria-live="polite" className="text-[12.5px] text-sub">📱 요청 문자 보내는 중… 기다리지 않고 다른 일을 하셔도 돼요.</p>
              ) : (
              <p className="text-[12.5px] text-sub">
                {courier.smsSentAt
                  ? `📱 요청 문자 발송 확인 · ${formatAdminDateTime(courier.smsSentAt)}`
                  : courier.notifiedAt
                    ? `📱 이전 문자 요청 접수 · ${formatAdminDateTime(courier.notifiedAt)} (발송 미확인)`
                    : courier.smsError
                      ? <span className="font-semibold text-danger">⚠️ {courier.smsError}</span>
                      : "📱 요청 문자 발송이 아직 확인되지 않았어요."}{" "}
                <button type="button" disabled={isPending} onClick={resend} className="font-semibold text-brand-dark underline disabled:opacity-50">
                  {courier.smsSentAt || courier.notifiedAt ? "문자 다시 보내기" : "문자 보내기"}
                </button>
              </p>
              )}
            </div>
          )}
          {showReadySms && (
            <div className="rounded-lg bg-white px-2.5 py-2 text-[13px]">
              {readySms?.state === "sent" ? (
                <p className="font-semibold text-brand-dark">제작 완료 문자 발송 확인 · {formatAdminDateTime(readySms.updatedAt)}</p>
              ) : readySms?.state === "sending" && smsSending ? (
                <p aria-live="polite" className="text-sub">📱 제작 완료 문자 보내는 중… 기다리지 않고 다른 일을 하셔도 돼요.</p>
              ) : (
                <>
                  <button type="button" disabled={isPending} onClick={sendReady} className="rounded-full bg-brand px-3 py-1.5 font-semibold text-white disabled:opacity-50">
                    {readySms?.state === "sending" ? "제작 완료 문자 발송 상태 확인" : readySms?.state === "failed" ? "기사님께 제작 완료 문자 다시 보내기" : "기사님께 제작 완료 문자 보내기"}
                  </button>
                  {readySms?.state === "sending" && <p className="mt-1 text-sub">아직 매장 폰에서 발송이 확인되지 않았어요.</p>}
                  {readySms?.state === "failed" && <p className="mt-1 text-danger">이전 발송에 실패했어요.</p>}
                </>
              )}
            </div>
          )}
          <label className="flex flex-wrap items-center gap-2 text-[13px] text-body">
            카카오퀵 기준 요금
            <input
              inputMode="numeric"
              value={costText}
              onChange={(event) => {
                setCostText(event.target.value);
                setSaved(false);
              }}
              placeholder="예: 15000"
              className="h-9 w-28 rounded-lg border border-field bg-white px-2 text-right text-[14px] text-ink"
            />
            원
            <button
              type="button"
              disabled={isPending}
              onClick={() => save(true, costText)}
              className="rounded-full bg-brand px-3 py-1.5 text-[12.5px] font-bold text-white disabled:opacity-60"
            >
              {isPending ? "저장 중…" : "저장"}
            </button>
          </label>
          {courier.costQuote && courier.costQuote.cost === courier.cost ? (
            <p className="text-[12px] text-sub">
              🤖 카카오퀵 소형차 자동 계산 · 픽업 {courier.costQuote.pickupTime}
              {courier.costQuote.legs > 1
                ? courier.costQuote.separateCost === undefined
                  ? ` · 배송지 ${courier.costQuote.legs}곳 합계`
                  : courier.costQuote.separateCost > courier.costQuote.cost
                  ? ` · 배송지 ${courier.costQuote.legs}곳 경유 요금(따로 부르면 ${ko.format.price(courier.costQuote.separateCost)})`
                  : ` · 배송지 ${courier.costQuote.legs}곳 합계(따로 부르는 게 더 싸요)`
                : ""}
              {courier.costQuote.source === "customer" ? " · 손님 신청 때 금액" : ""}
              {courier.costQuote.estimated ? " · 지금 시각 기준 금액" : ""}
              {courier.costQuote.sandbox && <b className="text-danger"> · 카카오 시험 서버 금액이라 실제와 다를 수 있어요</b>}
            </p>
          ) : courier.cost != null ? (
            <p className="text-[12px] text-sub">✍️ 직접 적은 금액</p>
          ) : null}
          <button
            type="button"
            disabled={isPending}
            onClick={recalc}
            className="rounded-full border border-field bg-white px-3 py-1 text-[12.5px] font-semibold text-body disabled:opacity-60"
          >
            🔄 카카오퀵으로 {courier.cost != null ? "다시 " : ""}계산
          </button>
          <p className="text-[12px] text-sub">기록용이에요 · 실제 카카오퀵 주문·결제는 안 돼요 · 금액은 직접 고쳐 저장할 수 있어요</p>
          {preview ? (
            <p className="text-[12.5px] text-sub">
              3.3% 원천징수 {ko.format.price(preview.tax)} → 실지급 <b className="text-ink">{ko.format.price(preview.net)}</b>
              {" "}(그날 합계로 다시 계산해요)
            </p>
          ) : (
            <p className="text-[12.5px] font-semibold text-danger">카카오퀵 기준 요금을 아직 안 적었어요.</p>
          )}
          <div className="space-y-1 pt-1">
            <label className="block text-[13px] font-semibold text-body">
              기사님께 전할 특이사항 <span className="font-normal text-sub">(기사님 화면에 보여요 · 가격은 안 보여요)</span>
              <textarea
                value={note}
                maxLength={DRIVER_NOTE_MAX}
                rows={2}
                onChange={(event) => {
                  setNote(event.target.value);
                  setNoteSaved(false);
                }}
                placeholder="예: 경비실에 맡기지 말고 직접 전달 / 2층 사무실"
                className="mt-1 w-full rounded-lg border border-field bg-white px-2 py-1.5 text-[14px] text-ink"
              />
            </label>
            <button
              type="button"
              disabled={isPending || note === (courier.note ?? "")}
              onClick={saveNote}
              className="rounded-full bg-brand px-3 py-1.5 text-[12.5px] font-bold text-white disabled:opacity-50"
            >
              특이사항 저장
            </button>
            {noteSaved && !isPending && <span className="ml-2 text-[12px] text-brand-dark">저장했어요.</span>}
          </div>
          <div className="pt-1">
            <p className="text-[13px] font-semibold text-body">
              🛵 기사님 배송 완료 사진 {photos.length > 0 ? `${photos.length}장` : "— 아직 없어요"}
            </p>
            {photos.length > 0 && (
              <ul className="mt-1 grid grid-cols-3 gap-2">
                {photos.map((photo) => (
                  <li key={photo.name} className="relative overflow-hidden rounded-lg bg-white">
                    <a href={photo.url} target="_blank" rel="noreferrer">
                      {/* 비공개 보관함 임시 주소 */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={photo.url} alt="배송 완료 사진" className="aspect-square w-full object-cover" />
                    </a>
                    <button
                      type="button"
                      disabled={isPending}
                      onClick={() => removePhoto(photo.name)}
                      className="absolute right-1 top-1 rounded-md bg-white/90 px-1.5 py-0.5 text-[12px] font-semibold text-danger disabled:opacity-40"
                    >
                      지우기
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Link prefetch={false} href={`/admin/courier?month=${request.date.slice(0, 7)}&driver=${courierDriverId(courier)}`} className="text-[12.5px] font-semibold text-brand-dark underline">
            기사님 배송 정산 보기 ›
          </Link>
        </div>
      )}
      {notice && !isPending && <p className="whitespace-pre-line text-[12.5px] font-semibold text-brand-dark">{notice}</p>}
      {saved && !isPending && (
        <p aria-live="polite" className="text-[12px] text-brand-dark">
          저장했어요.
        </p>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
