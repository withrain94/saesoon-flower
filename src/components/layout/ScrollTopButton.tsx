"use client";

import { useEffect, useState } from "react";
import { useT } from "@/hooks/useLocale";

/** 이만큼(px) 내려가면 버튼이 보임 — 맨 위 사진 한 화면쯤 */
const SHOW_AFTER_PX = 600;

/**
 * 손님 예약 화면 "맨 위로" 버튼 (2027-01-03 사용자 요청 — 쭉 내려보다가 바로 맨 위로).
 * 오른쪽 아래 "💬 문의" 버튼 바로 위, 조금 내려갔을 때만 보임
 */
export default function ScrollTopButton() {
  const t = useT();
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const update = () => setShown(window.scrollY > SHOW_AFTER_PX);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, []);

  if (!shown) return null;
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
      className="fixed right-3 bottom-[calc(env(safe-area-inset-bottom)+9.25rem)] z-40 flex h-14 w-14 flex-col items-center justify-center rounded-full border border-line bg-white text-brand-dark shadow-lg hover:bg-soft"
    >
      <span aria-hidden className="text-[18px] leading-none font-extrabold">↑</span>
      <span className="mt-1 text-[10.5px] leading-none font-bold whitespace-nowrap">{t.header.scrollTop}</span>
    </button>
  );
}
