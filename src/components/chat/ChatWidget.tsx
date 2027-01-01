"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { storeContact } from "@/data/shop";
import { useT } from "@/hooks/useLocale";
import { askChat } from "@/server/actions/chat";

/**
 * 손님 상담봇 (2027-01-01 사용자 요청) — 손님 화면 오른쪽 아래 "💬 문의" 버튼 → 채팅 창.
 * 답은 AI(server/chatBot)가 매장 정보(lib/chatKnowledge)를 보고 만듦. 대화는 이 화면에만 있고 저장하지 않음
 */

type Turn = { role: "user" | "assistant"; text: string };

/** 손님 화면에서만 (관리자·기사님·사진 확인·결제 화면엔 안 보임) */
const SHOWN_PATHS = [/^\/$/, /^\/check/, /^\/guide/, /^\/privacy/, /^\/refund/];

const URL_PATTERN = /(https?:\/\/[^\s)<>]+)/g;

function Linkified({ text }: { text: string }) {
  return (
    <>
      {text.split(URL_PATTERN).map((part, index) =>
        index % 2 === 1 ? (
          <a key={index} href={part} target="_blank" rel="noopener noreferrer" className="break-all font-semibold text-brand-dark underline">
            {part}
          </a>
        ) : (
          <span key={index}>{part}</span>
        ),
      )}
    </>
  );
}

export default function ChatWidget() {
  const t = useT();
  const copy = t.chat;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [turns, waiting, problem]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  if (!pathname || !SHOWN_PATHS.some((pattern) => pattern.test(pathname))) return null;

  async function send(text: string) {
    const question = text.trim().slice(0, 500);
    if (!question || waiting) return;
    const next: Turn[] = [...turns, { role: "user", text: question }];
    setTurns(next);
    setDraft("");
    setProblem(null);
    setWaiting(true);
    try {
      const result = await askChat(next);
      if (result.ok) setTurns([...next, { role: "assistant", text: result.text }]);
      else setProblem(result.reason === "busy" ? copy.busy : result.reason === "off" ? copy.off : copy.failed);
    } catch {
      setProblem(copy.failed);
    } finally {
      setWaiting(false);
    }
  }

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
            <button
              type="button"
              onClick={() => {
                setTurns([]);
                setProblem(null);
              }}
              className="rounded-md px-2 py-1 text-[13px] font-semibold hover:bg-white/20"
            >
              {copy.reset}
            </button>
          )}
          <button type="button" onClick={() => setOpen(false)} className="rounded-md px-2 py-1 text-[14px] font-bold hover:bg-white/20">
            ✕ {copy.close}
          </button>
        </div>
      </div>

      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
        <div className="rounded-xl bg-brand-tint px-3 py-2.5 text-[14px] text-ink">{copy.intro}</div>
        <p className="px-1 text-[12px] text-sub">{copy.notice}</p>
        {turns.length === 0 && (
          <div className="flex flex-wrap gap-2">
            {copy.examples.map((example) => (
              <button
                key={example}
                type="button"
                onClick={() => void send(example)}
                className="rounded-full border border-brand px-3 py-1.5 text-[13px] font-semibold text-brand-dark hover:bg-brand-tint"
              >
                {example}
              </button>
            ))}
          </div>
        )}
        {turns.map((turn, index) => (
          <div key={index} className={turn.role === "user" ? "flex justify-end" : "flex justify-start"}>
            <div
              className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-[14px] leading-relaxed ${
                turn.role === "user" ? "bg-brand text-white" : "border border-line bg-white text-ink"
              }`}
            >
              {turn.role === "assistant" ? <Linkified text={turn.text} /> : turn.text}
            </div>
          </div>
        ))}
        {waiting && <p className="px-1 text-[13px] text-sub">{copy.thinking}</p>}
        {problem && (
          <div className="rounded-xl border border-line px-3 py-2.5">
            <p className="text-[13.5px] font-semibold text-danger">{problem}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <a href={`tel:${storeContact.phone}`} className="rounded-lg bg-brand px-3 py-1.5 text-[13px] font-bold text-white">
                {copy.call}
              </a>
              <a href={storeContact.kakaoChannelUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg border border-brand px-3 py-1.5 text-[13px] font-bold text-brand-dark">
                {copy.kakao}
              </a>
            </div>
          </div>
        )}
      </div>

      <form
        className="flex items-end gap-2 border-t border-line px-3 py-2.5"
        onSubmit={(event) => {
          event.preventDefault();
          void send(draft);
        }}
      >
        <textarea
          ref={inputRef}
          rows={1}
          maxLength={500}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void send(draft);
            }
          }}
          placeholder={copy.placeholder}
          aria-label={copy.placeholder}
          className="max-h-28 min-h-[42px] flex-1 resize-none rounded-xl border border-line px-3 py-2 text-[15px] text-ink outline-none focus:border-brand"
        />
        <button
          type="submit"
          disabled={waiting || !draft.trim()}
          className="h-[42px] shrink-0 rounded-xl bg-brand px-4 text-[14px] font-bold text-white disabled:opacity-40"
        >
          {copy.send}
        </button>
      </form>
    </div>
  );
}
