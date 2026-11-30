"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { reservationStatusOptions } from "@/data/reservationStatus";
import type { NaverExcelBooking, NaverExcelCheck as CheckResult, SiteNaverReservation } from "@/lib/naverExcel";
import { checkNaverExcel } from "@/server/actions/naver";

const inputClass =
  "w-full rounded-lg border border-field bg-white px-3 py-2 text-[14px] text-ink placeholder:text-faint focus:border-brand focus:outline-none";

const statusLabel = (status: SiteNaverReservation["status"]) =>
  reservationStatusOptions.find((option) => option.value === status)?.label ?? status;

const short = (dateKey: string) => (dateKey ? dateKey.slice(5).replace("-", "/") : "");

function BookingLine({ booking }: { booking: NaverExcelBooking }) {
  return (
    <span>
      {booking.whenText || "이용일시 없음"} · {booking.maskedName || "이름 없음"} · {booking.options.join(", ") || "옵션 없음"}
      {booking.paidAmount > 0 && ` · ${booking.paidAmount.toLocaleString("ko-KR")}원`}
      <span className="text-sub"> (네이버 {booking.bookingNumber} · {booking.status || "상태 없음"})</span>
    </span>
  );
}

function SiteLink({ site }: { site: SiteNaverReservation }) {
  return (
    <Link href={`/admin/${site.id}`} className="font-semibold text-brand-dark underline">
      {short(site.date)} {site.time} {site.ordererName} · {statusLabel(site.status)}
    </Link>
  );
}

function Group({ title, tone, children }: { title: string; tone: "bad" | "warn" | "ok"; children?: React.ReactNode }) {
  const color = tone === "bad" ? "border-danger" : tone === "warn" ? "border-brand" : "border-field";
  return (
    <div className={`rounded-xl border-2 ${color} bg-white px-3 py-2.5`}>
      <p className="text-[14px] font-bold text-ink">{title}</p>
      {children && <ul className="mt-1.5 space-y-1.5 text-[13px] text-ink">{children}</ul>}
    </div>
  );
}

/** 네이버 "예약자 관리" 엑셀 올리기 → 사이트에 넣은 네이버 예약과 예약번호로 맞춰 빠짐·중복 확인 (파일은 저장 안 함) */
export default function NaverExcelCheck() {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [pending, startTransition] = useTransition();

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    setError(null);
    startTransition(async () => {
      try {
        const response = await checkNaverExcel(formData);
        if (response.ok) setResult(response.check);
        else {
          setResult(null);
          setError(response.error);
        }
      } catch {
        setError("확인하지 못했어요. 잠시 후 다시 시도해 주세요.");
      }
    });
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-3 w-full rounded-xl border border-field bg-white px-3 py-2.5 text-left text-[14px] font-bold text-ink"
      >
        📊 네이버 엑셀로 빠진·중복 예약 확인 ›
      </button>
    );
  }

  const problems = result
    ? result.missing.length + result.duplicated.length + result.canceledOnNaver.length + result.changed.length
    : 0;

  return (
    <div className="mt-3 space-y-2 rounded-xl bg-white p-3">
      <p className="text-[14px] font-bold text-ink">📊 네이버 엑셀로 빠진·중복 예약 확인</p>
      <p className="text-[12.5px] text-sub">
        네이버 스마트플레이스 → 예약자 관리 → 엑셀 내려받기 한 파일을 올리면, 여기 넣은 네이버 예약과 <b>예약번호</b>로 맞춰 봐요.
        파일과 비밀번호는 저장하지 않아요.
      </p>
      <form onSubmit={submit} className="space-y-2">
        <input
          name="file"
          type="file"
          accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          required
          aria-label="네이버 엑셀 파일"
          className="block w-full text-[13px] text-ink"
        />
        <input
          name="password"
          type="password"
          autoComplete="off"
          placeholder="엑셀 비밀번호 — 늘 같은 비밀번호면 비워 두세요"
          aria-label="엑셀 비밀번호"
          className={inputClass}
        />
        <button
          type="submit"
          disabled={pending}
          className="h-11 w-full rounded-lg bg-brand text-[14px] font-bold text-white disabled:bg-disabled"
        >
          {pending ? "맞춰 보는 중…" : "확인하기"}
        </button>
      </form>
      {error && <p className="text-[13px] font-semibold text-danger">{error}</p>}

      {result && (
        <div className="space-y-2 pt-1">
          <p className="text-[13.5px] font-semibold text-ink">
            엑셀 예약 {result.excelCount}건
            {result.range && ` (이용일 ${short(result.range.from)} ~ ${short(result.range.to)})`} —{" "}
            {problems === 0 ? "빠지거나 겹친 예약이 없어요 ✓" : `확인할 것 ${problems}건`}
          </p>

          {result.missing.length > 0 && (
            <Group title={`❗ 빠짐 ${result.missing.length}건 — 네이버엔 있는데 여기 안 넣었어요`} tone="bad">
              {result.missing.map((booking) => (
                <li key={booking.bookingNumber}>
                  <BookingLine booking={booking} />
                </li>
              ))}
              <li className="text-sub">→ 네이버 예약 상세 글을 아래 칸에 붙여넣어 넣어 주세요.</li>
            </Group>
          )}

          {result.duplicated.length > 0 && (
            <Group title={`⚠️ 중복 ${result.duplicated.length}건 — 같은 네이버 예약이 두 번 이상 들어갔어요`} tone="bad">
              {result.duplicated.map((item) => (
                <li key={item.bookingNumber}>
                  {item.booking ? <BookingLine booking={item.booking} /> : <span>네이버 {item.bookingNumber}</span>}
                  <div className="mt-0.5 flex flex-wrap gap-x-3">
                    {item.site.map((site) => (
                      <SiteLink key={site.id} site={site} />
                    ))}
                  </div>
                </li>
              ))}
              <li className="text-sub">→ 하나만 남기고 나머지는 상세 화면에서 &quot;취소&quot;로 바꿔 주세요.</li>
            </Group>
          )}

          {result.canceledOnNaver.length > 0 && (
            <Group title={`🔄 네이버에서 취소됨 ${result.canceledOnNaver.length}건 — 여기는 아직 진행 중이에요`} tone="warn">
              {result.canceledOnNaver.map(({ booking, site }) => (
                <li key={booking.bookingNumber}>
                  <BookingLine booking={booking} />
                  <div className="mt-0.5">
                    <SiteLink site={site} />
                  </div>
                </li>
              ))}
              <li className="text-sub">→ 확인 뒤 상세 화면에서 &quot;취소&quot;로 바꿔 주세요.</li>
            </Group>
          )}

          {result.changed.length > 0 && (
            <Group title={`🕐 날짜·시간 다름 ${result.changed.length}건 — 네이버에서 바뀌었을 수 있어요`} tone="warn">
              {result.changed.map(({ booking, site }) => (
                <li key={booking.bookingNumber}>
                  <BookingLine booking={booking} />
                  <div className="mt-0.5">
                    여기: <SiteLink site={site} />
                  </div>
                </li>
              ))}
            </Group>
          )}

          {result.siteOnly.length > 0 && (
            <Group title={`❔ 여기에만 있음 ${result.siteOnly.length}건 — 같은 기간인데 엑셀에 없어요`} tone="ok">
              {result.siteOnly.map((site) => (
                <li key={site.id}>
                  <SiteLink site={site} /> <span className="text-sub">(네이버 {site.bookingNumber})</span>
                </li>
              ))}
              <li className="text-sub">엑셀을 내려받은 기간·조건 밖이면 괜찮아요. 네이버에서 지워진 예약인지 한 번 봐 주세요.</li>
            </Group>
          )}

          <Group
            title={`✅ 맞음 ${result.matchedCount}건${result.canceledNotEntered ? ` · 네이버 취소라 안 넣은 것 ${result.canceledNotEntered}건` : ""}`}
            tone="ok"
          />
        </div>
      )}
    </div>
  );
}
