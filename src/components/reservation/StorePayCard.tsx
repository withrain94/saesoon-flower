"use client";

import { businessInfo } from "@/data/shop";
import { useT } from "@/hooks/useLocale";
import { paymentDeadlineParts } from "@/lib/autoCancel";
import { formatDateLong } from "@/lib/date";

/** 매장 결제 안내 — 매장 주소 + "○일 ○시까지 매장에서 결제해 주세요" (자동 취소 기한, 2026-12-30 사용자 요청) */
export default function StorePayCard({ deadline = null }: { deadline?: string | null }) {
  const t = useT();
  const parts = deadline ? paymentDeadlineParts(deadline) : null;
  const deadlineText = parts ? t.format.deadline(formatDateLong(parts.dateKey, t), parts.hour, parts.minute) : null;
  return (
    <div className="rounded-xl bg-white px-4 py-3 text-left">
      <p className="text-[15px] font-bold text-ink">🏪 {t.toss.storePay.title}</p>
      <p className="mt-0.5 text-[13.5px] text-body">{t.toss.storePay.where(businessInfo.address)}</p>
      {deadlineText ? (
        <p className="mt-1.5 text-[13px] font-bold text-danger">{t.toss.storePay.deadline(deadlineText)}</p>
      ) : (
        <p className="mt-1.5 text-[13px] text-sub">{t.toss.storePay.rule}</p>
      )}
    </div>
  );
}
