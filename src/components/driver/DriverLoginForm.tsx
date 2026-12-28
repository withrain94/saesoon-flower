"use client";

import { useActionState } from "react";
import ErrorText from "@/components/ui/ErrorText";
import { driverLogin, type DriverLoginState } from "@/server/actions/driver";

/** 기사님 화면 들어가기 — 등록된 기사님 휴대폰 번호 입력 */
export default function DriverLoginForm() {
  const [state, action, isPending] = useActionState<DriverLoginState, FormData>(driverLogin, { error: null });
  return (
    <form action={action} className="space-y-3 rounded-2xl bg-white p-5">
      <label className="block text-[15px] font-bold text-ink">
        기사님 휴대폰 번호
        <input
          name="phone"
          type="tel"
          inputMode="tel"
          autoComplete="tel"
          required
          placeholder="010-0000-0000"
          className="mt-1.5 h-12 w-full rounded-xl border border-field bg-white px-3 text-[17px] text-ink"
        />
      </label>
      {state.error && <ErrorText>{state.error}</ErrorText>}
      <button
        type="submit"
        disabled={isPending}
        className="h-12 w-full rounded-xl bg-brand text-[16px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
      >
        {isPending ? "확인 중…" : "배송 목록 보기"}
      </button>
      <p className="text-[12.5px] text-sub">한 번 들어오면 이 휴대폰에서 30일 동안 다시 안 물어봐요.</p>
    </form>
  );
}
