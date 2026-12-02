"use client";

import { useState, useTransition } from "react";
import Checkbox from "@/components/ui/Checkbox";
import ErrorText from "@/components/ui/ErrorText";
import { formatAdminDateTime } from "@/lib/adminFormat";
import { setRefundCompleted } from "@/server/actions/admin";

/**
 * 취소된 예약의 "환불 완료" 체크 (2026-12-02 사용자 요청) — 매장 전용, 누르면 바로 저장.
 * 체크할 때 "예약자에게 환불 완료 문자 보내기"(기본 켜짐)면 문자도 같이 (문구는 lib/autoSms의 buildRefundCompletedSmsText)
 */
export default function RefundCompletedCheckbox({ id, completedAt }: { id: string; completedAt: string | null }) {
  const [notify, setNotify] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const toggle = (done: boolean) => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await setRefundCompleted(id, done, done && notify);
      if (result.error) setError(result.error);
      else if (result.notice) setNotice(result.notice);
    });
  };

  return (
    <div className="space-y-1.5">
      <Checkbox checked={completedAt !== null} onChange={(checked) => !isPending && toggle(checked)}>
        {isPending ? "저장 중…" : completedAt ? `💸 환불 완료 · ${formatAdminDateTime(completedAt)}` : "💸 환불 완료"}
      </Checkbox>
      {completedAt === null && (
        <label className="flex items-center gap-2 pl-1 text-[12px] text-sub">
          <input
            type="checkbox"
            checked={notify}
            onChange={(event) => setNotify(event.target.checked)}
            className="h-3.5 w-3.5 accent-brand"
          />
          체크할 때 예약자에게 환불 완료 문자도 보내기
        </label>
      )}
      {notice && (
        <p aria-live="polite" className="text-[12px] text-brand-dark">
          {notice}
        </p>
      )}
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
