"use client";

import { useState, useTransition } from "react";
import ErrorText from "@/components/ui/ErrorText";
import { saveDriverPhone } from "@/server/actions/driver";

/**
 * 기사님 화면 설정 (기사님 배송 정산 화면, 2026-12-29 사용자 요청) — 기사님 번호 저장 + 기사님 화면 주소 복사.
 * 번호를 바꾸면 예전 휴대폰은 다시 번호를 넣어야 들어갈 수 있음
 */
export default function DriverPhoneForm({ phone, driverUrl }: { phone: string | null; driverUrl: string }) {
  const [value, setValue] = useState(phone ?? "");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const save = () => {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const result = await saveDriverPhone(value).catch(() => ({ error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." }));
      if (result.error) setError(result.error);
      else setNotice("저장했어요.");
    });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(driverUrl);
      setNotice("기사님 화면 주소를 복사했어요. 카톡으로 기사님께 보내 주세요.");
    } catch {
      setNotice(driverUrl);
    }
  };

  return (
    <section className="mt-3 space-y-2 rounded-xl bg-white px-4 py-3">
      <p className="text-[14px] font-extrabold text-ink">🛵 기사님 화면</p>
      <p className="text-[12.5px] text-sub">
        기사님은 아래 주소를 열고 이 번호를 넣으면, &ldquo;기사님께 부탁&rdquo;한 오늘 이후 배송만 볼 수 있어요(가격 없이). 배송 완료 사진을 올리면 텔레그램으로 알려드려요.
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="tel"
          inputMode="tel"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          placeholder="010-0000-0000"
          aria-label="기사님 휴대폰 번호"
          className="h-9 w-40 rounded-lg border border-field bg-white px-2 text-[14px] text-ink"
        />
        <button type="button" disabled={isPending} onClick={save} className="rounded-full bg-brand px-3 py-1.5 text-[12.5px] font-bold text-white disabled:opacity-60">
          {isPending ? "저장 중…" : "번호 저장"}
        </button>
        <button type="button" onClick={copy} className="rounded-full border border-field bg-white px-3 py-1.5 text-[12.5px] font-bold text-brand-dark">
          📋 기사님 화면 주소 복사
        </button>
      </div>
      {!phone && <p className="text-[12.5px] font-semibold text-danger">아직 기사님 번호가 없어요. 저장해야 기사님이 들어갈 수 있어요.</p>}
      {notice && <p className="text-[12.5px] text-brand-dark">{notice}</p>}
      {error && <ErrorText>{error}</ErrorText>}
    </section>
  );
}
