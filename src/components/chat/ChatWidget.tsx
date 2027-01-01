"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { deliveryFreeRules } from "@/data/reservationOptions";
import { businessInfo, storeContact } from "@/data/shop";
import { useT } from "@/hooks/useLocale";
import { useStoreInfoT } from "@/hooks/useStoreInfoT";
import {
  FEE_PER_KM_BEYOND,
  NIGHT_EXTRA_EVENING,
  NIGHT_EXTRA_MORNING,
  RED_DAY_EXTRA,
  SAESOON_FEE_TABLE,
  STORE_COVER_MAX,
  STORE_COVER_MIN_TOTAL,
} from "@/lib/deliveryQuote";

/**
 * 손님 자주 묻는 질문 창 (2027-01-01 사용자 요청 — 무료 버튼식, AI 아님) — 손님 화면 오른쪽 아래 "💬 문의" 버튼.
 * 질문을 누르면 정해진 답이 채팅처럼 나옴. 답의 금액·규칙은 data·lib에서 읽어 자동으로 따라감.
 * 질문 = 언어 파일 chat.topics(배송비·픽업·결제·위치·입금 기한) + 첫 화면 자주 묻는 질문(storeInfo faq)
 */

type Turn = { role: "user" | "assistant"; text: string };

/** 손님 화면에서만 (관리자·기사님·사진 확인·결제 화면엔 안 보임) */
const SHOWN_PATHS = [/^\/$/, /^\/check/, /^\/guide/, /^\/privacy/, /^\/refund/];

export default function ChatWidget() {
  const t = useT();
  const info = useStoreInfoT();
  const copy = t.chat;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const lastQuestionRef = useRef<HTMLDivElement>(null);

  // 질문을 누르면 그 질문·답이 창 맨 위에 오게 (아래 질문 목록으로 내려가지 않게)
  useEffect(() => {
    lastQuestionRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [turns]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!pathname || !SHOWN_PATHS.some((pattern) => pattern.test(pathname))) return null;

  const price = t.format.price;
  const deliveryAnswer = [
    t.deliveryQuote.tableLine(
      SAESOON_FEE_TABLE.map((row) => t.deliveryQuote.tableRow(row.maxKm, price(row.fee))).join(" · "),
      price(FEE_PER_KM_BEYOND),
      price(RED_DAY_EXTRA),
    ),
    ...deliveryFreeRules.map((rule) => `· ${t.receive.freeRules[rule.id](price(rule.minPrice))}`),
    copy.coverLine(price(STORE_COVER_MIN_TOTAL), price(STORE_COVER_MAX)),
    t.receive.nightSurcharge(price(NIGHT_EXTRA_EVENING), price(NIGHT_EXTRA_MORNING)),
    t.deliveryQuote.intro,
  ].join("\n");
  const locationAnswer = [
    copy.addressLine(businessInfo.address, info.store.landmark),
    `${info.store.hoursLabel}: ${info.store.hours}`,
    `${info.store.staffLabel}: ${info.store.staff}`,
    storeContact.naverMapUrl,
  ].join("\n");

  const questions: { q: string; a: string }[] = [
    { q: copy.topics.deliveryFee, a: deliveryAnswer },
    { q: copy.topics.pickup, a: copy.pickupAnswer },
    { q: copy.topics.payment, a: copy.paymentAnswer },
    { q: copy.topics.deadline, a: copy.deadlineAnswer },
    { q: copy.topics.location, a: locationAnswer },
    ...info.faq.items,
  ];

  const ask = (item: { q: string; a: string }) =>
    setTurns((current) => [...current, { role: "user", text: item.q }, { role: "assistant", text: item.a }]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed right-3 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-40 rounded-full bg-brand px-4 py-3 text-[15px] font-bold text-white shadow-lg hover:bg-brand-dark"
      >
        {copy.open}
      </button>
    );
  }

  const asked = new Set(turns.filter((turn) => turn.role === "user").map((turn) => turn.text));

  return (
    <div
      role="dialog"
      aria-label={copy.title}
      className="fixed inset-x-2 top-14 bottom-2 z-50 flex flex-col overflow-hidden rounded-2xl border border-line bg-white shadow-2xl sm:inset-x-auto sm:top-auto sm:right-4 sm:bottom-4 sm:h-[600px] sm:max-h-[calc(100vh-2rem)] sm:w-[380px]"
    >
      <div className="flex items-center justify-between gap-2 bg-brand px-4 py-3 text-white">
        <p className="text-[16px] font-bold">{copy.title}</p>
        <div className="flex items-center gap-1">
          {turns.length > 0 && (
            <button type="button" onClick={() => setTurns([])} className="rounded-md px-2 py-1 text-[13px] font-semibold hover:bg-white/20">
              {copy.reset}
            </button>
          )}
          <button type="button" onClick={() => setOpen(false)} className="rounded-md px-2 py-1 text-[14px] font-bold hover:bg-white/20">
            ✕ {copy.close}
          </button>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
        <div className="rounded-xl bg-brand-tint px-3 py-2.5 text-[14px] text-ink">{copy.intro}</div>
        {turns.map((turn, index) => (
          <div
            key={index}
            ref={turn.role === "user" && index === turns.length - 2 ? lastQuestionRef : undefined}
            className={`scroll-mt-2 ${turn.role === "user" ? "flex justify-end" : "flex justify-start"}`}
          >
            <div
              className={`max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-[14px] leading-relaxed ${
                turn.role === "user" ? "bg-brand text-white" : "border border-line bg-white text-ink"
              }`}
            >
              {turn.text}
            </div>
          </div>
        ))}
        {turns.length > 0 && <p className="px-1 pt-1 text-[13px] font-semibold text-sub">{copy.more}</p>}
        <div className="flex flex-wrap gap-2">
          {questions
            .filter((item) => !asked.has(item.q))
            .map((item) => (
              <button
                key={item.q}
                type="button"
                onClick={() => ask(item)}
                className="rounded-full border border-brand bg-white px-3 py-1.5 text-left text-[13px] font-semibold text-brand-dark hover:bg-brand-tint"
              >
                {item.q}
              </button>
            ))}
        </div>
      </div>

      <div className="border-t border-line px-3 py-2.5">
        <p className="text-[12.5px] text-sub">{copy.notListed}</p>
        <div className="mt-2 flex gap-2">
          <a href={`tel:${storeContact.phone}`} className="flex-1 rounded-lg bg-brand px-3 py-2 text-center text-[13.5px] font-bold text-white">
            {copy.call}
          </a>
          <a
            href={storeContact.kakaoChannelUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 rounded-lg border border-brand px-3 py-2 text-center text-[13.5px] font-bold text-brand-dark"
          >
            {copy.kakao}
          </a>
        </div>
      </div>
    </div>
  );
}
