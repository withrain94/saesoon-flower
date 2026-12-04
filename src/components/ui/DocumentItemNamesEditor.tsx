"use client";

import { useState } from "react";
import { DOCUMENT_ITEM_NAME_MAX } from "@/lib/documents";

/**
 * 견적서·거래명세표에 적힐 상품명 고치기 (2026-12-04 사용자 요청 — 상품명을 바꾸고 싶어 하는 손님이 있음).
 * 줄마다 칸 하나, 비우면 원래 이름. 고친 이름은 PDF를 받을 때 함께 보내 저장됨 (손님 화면·관리자 화면 공용)
 */
export default function DocumentItemNamesEditor({
  defaults,
  names,
  onChange,
  labels,
}: {
  /** 줄마다 원래 상품명 */
  defaults: string[];
  /** 지금 고친 이름 (빈 칸 = 원래 이름) */
  names: string[];
  onChange: (names: string[]) => void;
  labels: { open: string; note: string; close: string; aria: (original: string) => string };
}) {
  const [open, setOpen] = useState(names.some(Boolean));

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-lg border border-field bg-white px-3 py-2 text-[13px] font-semibold text-brand-dark transition hover:border-brand"
      >
        {labels.open}
      </button>
    );
  }

  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2.5">
      <p className="text-[12px] text-sub">{labels.note}</p>
      <ul className="mt-2 space-y-1.5">
        {defaults.map((original, index) => (
          <li key={index}>
            <input
              type="text"
              value={names[index] ?? ""}
              maxLength={DOCUMENT_ITEM_NAME_MAX}
              placeholder={original}
              aria-label={labels.aria(original)}
              onChange={(event) => {
                const next = defaults.map((_, i) => names[i] ?? "");
                next[index] = event.target.value;
                onChange(next);
              }}
              className="w-full rounded-lg border border-field bg-white px-2.5 py-2 text-[14px] text-ink placeholder:text-sub/70"
            />
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setOpen(false)} className="mt-2 text-[12.5px] font-semibold text-sub underline">
        {labels.close}
      </button>
    </div>
  );
}
