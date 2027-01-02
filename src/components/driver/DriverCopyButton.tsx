"use client";

import { useState } from "react";

/** 주소 복사 — 쓰시는 내비 앱에 붙여넣기 쉽게 */
export default function DriverCopyButton({ text, className }: { text: string; className: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
    window.setTimeout(() => setState("idle"), 2000);
  };

  return (
    <button type="button" onClick={copy} aria-live="polite" className={className}>
      {state === "copied" ? "복사됨 ✓" : state === "failed" ? "복사 안 됨" : "주소 복사"}
    </button>
  );
}
