"use client";

import { useEffect } from "react";
import { useT } from "@/hooks/useLocale";

/**
 * 토퍼(인재개발원 행사 꽃·졸업토퍼)가 들어가는 꽃에 메시지를 고르면 먼저 뜨는 창 (2026-12-17 사용자 요청).
 * "토퍼에 축하 문구가 들어가요! 메시지를 또 추가하실 건가요?" — 메시지가 많으면 꽃 디자인이 복잡해져서.
 */
export default function TopperMessagePrompt({
  open,
  onKeepNone,
  onAddAnyway,
}: {
  open: boolean;
  /** 메시지 없이 (창 닫기·바깥 누르기·Esc도 이것) */
  onKeepNone: () => void;
  /** 그래도 메시지 추가 */
  onAddAnyway: () => void;
}) {
  const t = useT();
  const copy = t.recipient.topperMessagePrompt;

  // 창이 떠 있는 동안 뒤 화면이 스크롤되지 않게 + Esc로 닫기
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onKeepNone();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onKeepNone]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <button type="button" aria-label={copy.keepNone} onClick={onKeepNone} className="absolute inset-0 bg-black/40" />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="topper-message-prompt-title"
        className="relative w-full max-w-lg rounded-t-2xl bg-white px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5 sm:mx-5 sm:rounded-2xl"
      >
        <p id="topper-message-prompt-title" className="text-[17px] font-extrabold text-ink">
          <span aria-hidden="true">🎓 </span>
          {copy.title}
        </p>
        <p className="mt-2 text-[15px] leading-relaxed text-body">{copy.body}</p>
        <div className="mt-5 grid gap-2">
          <button
            type="button"
            onClick={onKeepNone}
            className="h-[52px] w-full rounded-xl bg-brand text-[16px] font-bold text-white transition hover:bg-brand-dark active:scale-[0.99]"
          >
            {copy.keepNone}
          </button>
          <button
            type="button"
            onClick={onAddAnyway}
            className="h-12 w-full rounded-xl border border-field bg-white text-[15px] font-semibold text-body transition hover:border-brand"
          >
            {copy.addAnyway}
          </button>
        </div>
      </div>
    </div>
  );
}
