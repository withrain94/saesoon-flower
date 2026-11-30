"use client";

import { useState } from "react";
import { ChevronIcon } from "@/components/ui/icons";
import { useT } from "@/hooks/useLocale";

/**
 * [선택] 할인·이벤트 안내 문자 받기 — input name: marketingConsent (value "agree").
 * 개인정보 동의와 따로 받아야 함(정보통신망법, 2026-11-30 사용자 요청). 기본은 체크 안 됨, 안 해도 예약 가능
 */
export default function MarketingConsentField() {
  const t = useT();
  const [showDetails, setShowDetails] = useState(false);

  return (
    <div className="rounded-2xl border border-line px-4 py-3">
      <div className="flex items-start justify-between gap-3">
        <label className="flex cursor-pointer items-start gap-2.5 text-[14px] font-semibold text-ink">
          <input type="checkbox" name="marketingConsent" value="agree" className="mt-0.5 h-5 w-5 shrink-0 accent-brand" />
          <span>{t.privacy.marketingLabel}</span>
        </label>
        <button
          type="button"
          aria-expanded={showDetails}
          onClick={() => setShowDetails((value) => !value)}
          className="flex shrink-0 items-center gap-0.5 pt-0.5 text-[13px] font-semibold text-sub hover:text-brand-dark"
        >
          {showDetails ? t.privacy.hideDetails : t.privacy.showDetails}
          <ChevronIcon direction="down" className={`h-3.5 w-3.5 transition ${showDetails ? "rotate-180" : ""}`} />
        </button>
      </div>
      {showDetails && (
        <p className="mt-2.5 rounded-xl bg-soft px-3.5 py-3 text-[13px] leading-relaxed text-body">{t.privacy.marketingBody}</p>
      )}
    </div>
  );
}
