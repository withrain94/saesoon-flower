"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import Checkbox from "@/components/ui/Checkbox";
import ErrorText from "@/components/ui/ErrorText";
import { ko } from "@/i18n/ko";
import { formatAdminDateTime } from "@/lib/adminFormat";
import { parseCourierCost, withholding } from "@/lib/courierSettlement";
import { setCourier } from "@/server/actions/admin";
import type { ReservationRequest } from "@/types/reservation";

/**
 * 기사님께 부탁 + 카카오퀵 비용 (관리자 상세, 2026-12-29 사용자 요청) — 배송 예약만.
 * 정산(일자별 카카오퀵 비용·3.3% 원천징수·실지급)은 /admin/courier
 */
export default function CourierPanel({ id, request }: { id: string; request: ReservationRequest }) {
  const courier = request.courier;
  const [costText, setCostText] = useState(courier?.cost != null ? String(courier.cost) : "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();
  if (request.receiveMethod !== "delivery") return null;

  const save = (requested: boolean, text: string) => {
    const cost = parseCourierCost(text);
    if (requested && text.trim() && cost === null) {
      setError("카카오퀵 비용을 숫자로 적어 주세요.");
      return;
    }
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await setCourier(id, requested, requested ? cost : null);
      if (result.error) setError(result.error);
      else setSaved(true);
    });
  };

  const typed = parseCourierCost(costText);
  const preview = typed !== null ? withholding(typed) : null;
  return (
    <div className="space-y-2 rounded-xl border border-line bg-soft px-3 py-3">
      <Checkbox checked={Boolean(courier)} onChange={(checked) => !isPending && save(checked, costText)}>
        {courier ? `🛵 기사님께 부탁 · ${formatAdminDateTime(courier.requestedAt)}` : "🛵 기사님께 부탁"}
      </Checkbox>
      {courier && (
        <div className="space-y-1.5 pl-1">
          <label className="flex flex-wrap items-center gap-2 text-[13px] text-body">
            카카오퀵 비용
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
          {preview ? (
            <p className="text-[12.5px] text-sub">
              3.3% 원천징수 {ko.format.price(preview.tax)} → 실지급 <b className="text-ink">{ko.format.price(preview.net)}</b>
              {" "}(그날 합계로 다시 계산해요)
            </p>
          ) : (
            <p className="text-[12.5px] font-semibold text-danger">카카오퀵 비용을 아직 안 적었어요.</p>
          )}
          <Link prefetch={false} href={`/admin/courier?month=${request.date.slice(0, 7)}`} className="text-[12.5px] font-semibold text-brand-dark underline">
            기사님 배송 정산 보기 ›
          </Link>
        </div>
      )}
      {saved && !isPending && (
        <p aria-live="polite" className="text-[12px] text-brand-dark">
          저장했어요.
        </p>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
