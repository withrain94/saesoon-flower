"use client";

import { useState, useTransition } from "react";
import { ko } from "@/i18n/ko";
import { formatAdminDateTime } from "@/lib/adminFormat";
import { setCourierDayPaid } from "@/server/actions/admin";

/**
 * 기사님 배송비 [💸 지급 완료] — 정산 화면 날짜마다 (2026-12-30 사용자 요청, 요금 지불 헷갈리지 않게).
 * 누르면 그날 실지급 금액을 드린 것으로 표시, 다시 누르면 되돌림
 */
export default function CourierDayPaidButton({
  dateKey,
  driverId,
  paid,
  paidAt,
  net,
}: {
  dateKey: string;
  driverId: string;
  paid: "all" | "none" | "partial";
  paidAt: string | null;
  net: number;
}) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const run = (next: boolean) => {
    if (!next && !window.confirm("지급 완료 표시를 지울까요?")) return;
    setError(null);
    startTransition(async () => {
      const result = await setCourierDayPaid(dateKey, next, driverId);
      if (result.error) setError(result.error);
    });
  };

  return (
    <div className="flex flex-col items-end gap-0.5">
      {paid === "all" ? (
        <button
          type="button"
          disabled={isPending}
          onClick={() => run(false)}
          className="rounded-full bg-soft px-3 py-1 text-[12.5px] font-bold text-body disabled:opacity-60"
          title="눌러서 되돌리기"
        >
          ✅ 지급 완료
        </button>
      ) : (
        <button
          type="button"
          disabled={isPending}
          onClick={() => run(true)}
          className="rounded-full bg-brand px-3 py-1 text-[12.5px] font-bold text-white hover:bg-brand-dark disabled:opacity-60"
        >
          {isPending ? "저장 중…" : `💸 ${ko.format.price(net)} 지급 완료`}
        </button>
      )}
      {paid === "all" && paidAt && <span className="text-[11px] text-sub">{formatAdminDateTime(paidAt)}</span>}
      {paid === "partial" && <span className="text-[11px] font-bold text-danger">드린 뒤 배송이 추가됐어요 — 다시 확인</span>}
      {error && <span className="text-[11px] font-bold text-danger">{error}</span>}
    </div>
  );
}
