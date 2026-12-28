"use client";

import { useState, useTransition } from "react";
import ErrorText from "@/components/ui/ErrorText";
import { answerCourierRequest } from "@/server/actions/driver";

/** 새 배송 요청 — [✅ 수락] / [거절] (수락해야 최종 결정, 2026-12-29 사용자 요청) */
export default function DriverAnswerButtons({ id }: { id: string }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const answer = (accept: boolean) => {
    if (!accept && !window.confirm("이 배송 요청을 거절할까요? 거절하면 목록에서 사라져요.")) return;
    setError(null);
    startTransition(async () => {
      const result = await answerCourierRequest(id, accept).catch(() => ({ error: "저장하지 못했어요. 잠시 후 다시 해 주세요." }));
      if (result.error) setError(result.error);
    });
  };

  return (
    <div className="space-y-1.5 rounded-xl border-2 border-brand bg-brand-tint p-3">
      <p className="text-[14px] font-bold text-brand-dark">🔔 새 배송 요청이에요. 가능하시면 [수락]을 눌러 주세요.</p>
      <div className="flex gap-2">
        <button
          type="button"
          disabled={isPending}
          onClick={() => answer(true)}
          className="flex-[2] rounded-xl bg-brand py-3 text-[16px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-50"
        >
          {isPending ? "저장 중…" : "✅ 수락"}
        </button>
        <button
          type="button"
          disabled={isPending}
          onClick={() => answer(false)}
          className="flex-1 rounded-xl border border-field bg-white py-3 text-[15px] font-bold text-body disabled:opacity-50"
        >
          거절
        </button>
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
