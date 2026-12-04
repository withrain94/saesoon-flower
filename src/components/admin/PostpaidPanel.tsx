"use client";

import { useState, useTransition } from "react";
import Checkbox from "@/components/ui/Checkbox";
import ErrorText from "@/components/ui/ErrorText";
import { ko } from "@/i18n/ko";
import { formatAdminDateTime } from "@/lib/adminFormat";
import { outstandingAmount } from "@/lib/postpaid";
import { savePostpaidBilling } from "@/server/actions/admin";
import type { ReservationRequest, ReservationStatus } from "@/types/reservation";

const inputClass = "w-full rounded-lg border border-field bg-white px-2.5 py-1.5 text-[14px] text-ink";

/**
 * 기업 후불(선입금 없이 진행 + 세금계산서 청구) — 관리자 예약 상세 "결제" 칸 (2026-12-04 사용자 요청).
 * 미리 받은 금액·계산서 금액·이메일·발행 완료·미수금 다 받음. 이메일은 같은 사업자번호로 예전에 적은 값을 미리 채움
 */
export default function PostpaidPanel({
  id,
  status,
  request,
  suggestedEmail,
}: {
  id: string;
  status: ReservationStatus;
  request: ReservationRequest;
  /** 같은 사업자등록번호 예전 예약의 계산서 이메일 */
  suggestedEmail: string | null;
}) {
  const billing = request.postpaid;
  const [open, setOpen] = useState(Boolean(billing));
  const [paidAmount, setPaidAmount] = useState(String(billing?.paidAmount ?? 0));
  const [invoiceAmount, setInvoiceAmount] = useState(String(billing?.invoiceAmount ?? request.totalPrice));
  const [invoiceEmail, setInvoiceEmail] = useState(billing?.invoiceEmail || suggestedEmail || "");
  const [invoiceIssued, setInvoiceIssued] = useState(Boolean(billing?.invoiceIssuedAt));
  const [settled, setSettled] = useState(Boolean(billing?.settledAt));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (status === "canceled" && !billing) return null;

  const save = (off = false) => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await savePostpaidBilling(
        id,
        off
          ? null
          : {
              paidAmount: Number(paidAmount.replace(/[^\d]/g, "") || 0),
              invoiceAmount: Number(invoiceAmount.replace(/[^\d]/g, "") || 0),
              invoiceEmail,
              invoiceIssued,
              settled,
            },
      );
      if (result.error) setError(result.error);
      else {
        setNotice(result.notice ?? "저장했어요.");
        if (off) setOpen(false);
      }
    });
  };

  if (!open) {
    return (
      <div className="space-y-1">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-lg border border-field bg-white px-3 py-1.5 text-[13px] font-semibold text-brand-dark transition hover:border-brand"
        >
          💼 기업 후불로 진행 (선입금 없이 · 세금계산서)
        </button>
        {notice && <p className="text-[12px] text-brand-dark">{notice}</p>}
      </div>
    );
  }

  const left = billing ? outstandingAmount(request) : Math.max(0, request.totalPrice - Number(paidAmount.replace(/[^\d]/g, "") || 0));

  return (
    <div className="space-y-2 rounded-xl border border-line bg-soft/40 p-3">
      <p className="text-[13.5px] font-bold text-ink">
        💼 기업 후불 · 합계 {ko.format.price(request.totalPrice)} · {left > 0 ? `미수 ${ko.format.price(left)}` : "미수 없음"}
      </p>
      {!billing && (
        <p className="text-[12px] text-sub">
          저장하면 자동 취소에서 빠지고{status === "received" ? ", 상태가 '입금·결제 확인'으로 바뀌어 예약자에게 '예약 완료' 문자가 나가요" : ""}.
        </p>
      )}
      <div className="grid grid-cols-2 gap-2">
        <label className="text-[12px] font-semibold text-sub">
          미리 받은 금액(원)
          <input inputMode="numeric" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} className={inputClass} />
        </label>
        <label className="text-[12px] font-semibold text-sub">
          계산서 금액(원)
          <input inputMode="numeric" value={invoiceAmount} onChange={(e) => setInvoiceAmount(e.target.value)} className={inputClass} />
        </label>
      </div>
      <label className="block text-[12px] font-semibold text-sub">
        계산서 받을 이메일
        <input type="email" value={invoiceEmail} onChange={(e) => setInvoiceEmail(e.target.value)} className={inputClass} />
      </label>
      {!billing?.invoiceEmail && suggestedEmail && (
        <p className="text-[11.5px] text-sub">같은 사업자번호의 예전 예약에서 이메일을 가져왔어요.</p>
      )}
      <div className="flex flex-col gap-1.5">
        <Checkbox checked={invoiceIssued} onChange={setInvoiceIssued}>
          🧾 계산서 발행 완료{billing?.invoiceIssuedAt ? ` · ${formatAdminDateTime(billing.invoiceIssuedAt)}` : ""}
        </Checkbox>
        <Checkbox checked={settled} onChange={setSettled}>
          💰 남은 돈(미수금) 다 받음{billing?.settledAt ? ` · ${formatAdminDateTime(billing.settledAt)}` : ""}
        </Checkbox>
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={() => save()}
          className="rounded-lg bg-brand px-3 py-1.5 text-[13px] font-bold text-white disabled:opacity-60"
        >
          {isPending ? "저장 중…" : billing ? "저장" : "후불로 진행"}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => (billing ? save(true) : setOpen(false))}
          className="rounded-lg border border-field bg-white px-3 py-1.5 text-[13px] font-semibold text-sub disabled:opacity-60"
        >
          {billing ? "후불 끄기" : "닫기"}
        </button>
      </div>
      {notice && (
        <p aria-live="polite" className="text-[12px] text-brand-dark">
          {notice}
        </p>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
