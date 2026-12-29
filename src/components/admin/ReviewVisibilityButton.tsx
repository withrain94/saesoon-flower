"use client";

import { useState, useTransition } from "react";
import { setReviewVisibility } from "@/server/actions/reviews";

/** 후기 [첫 화면에 보이기] / [✅ 첫 화면에 보이는 중] (2026-12-30 사용자 요청) */
export default function ReviewVisibilityButton({ id, shown }: { id: string; shown: boolean }) {
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const run = () => {
    setError(null);
    startTransition(async () => {
      const result = await setReviewVisibility(id, !shown);
      if (result.error) setError(result.error);
    });
  };
  return (
    <div className="flex flex-col items-end gap-0.5">
      <button
        type="button"
        disabled={isPending}
        onClick={run}
        title={shown ? "눌러서 첫 화면에서 숨기기" : undefined}
        className={`rounded-full px-3 py-1 text-[12.5px] font-bold disabled:opacity-60 ${
          shown ? "bg-soft text-body" : "bg-brand text-white hover:bg-brand-dark"
        }`}
      >
        {isPending ? "저장 중…" : shown ? "✅ 첫 화면에 보이는 중" : "첫 화면에 보이기"}
      </button>
      {error && <span className="text-[11px] font-bold text-danger">{error}</span>}
    </div>
  );
}
