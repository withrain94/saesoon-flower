"use client";

import { useState, useTransition } from "react";
import ErrorText from "@/components/ui/ErrorText";
import { DRIVER_NAME_MAX } from "@/lib/drivers";
import { saveDriverInfo } from "@/server/actions/driver";

type DriverRow = { id: string; name: string; phone: string };

/**
 * 기사님 화면 설정 (기사님 배송 정산 화면, 2026-12-29 사용자 요청) — 기사님 이름·번호 저장 + 기사님 화면 주소 복사.
 * 기사님 여러 명 추가 (2027-01-01 사용자 요청). 번호를 바꾸면 그 기사님의 예전 휴대폰은 다시 번호를 넣어야 들어갈 수 있음
 */
export default function DriverPhoneForm({ drivers, driverUrl }: { drivers: DriverRow[]; driverUrl: string }) {
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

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
      <p className="text-[14px] font-extrabold text-ink">🛵 기사님 {drivers.length > 0 ? `${drivers.length}명` : "화면"}</p>
      <p className="text-[12.5px] text-sub">
        기사님은 아래 주소를 열고 본인 번호를 넣으면, 본인에게 &ldquo;기사님께 부탁&rdquo;한 오늘 이후 배송만 볼 수 있어요(가격 없이). 배송 완료 사진을 올리면 텔레그램으로 알려드려요.
      </p>
      {drivers.map((driver) => (
        <DriverFields key={driver.id} driver={driver} />
      ))}
      {(adding || drivers.length === 0) && <DriverFields key={`new-${drivers.length}`} driver={null} onAdded={() => setAdding(false)} />}
      <div className="flex flex-wrap items-center gap-2 pt-1">
        {drivers.length > 0 && (
          <button
            type="button"
            onClick={() => setAdding((open) => !open)}
            className="rounded-full border border-field bg-white px-3 py-1.5 text-[12.5px] font-bold text-brand-dark"
          >
            {adding ? "추가 취소" : "+ 기사님 추가"}
          </button>
        )}
        <button type="button" onClick={copy} className="rounded-full border border-field bg-white px-3 py-1.5 text-[12.5px] font-bold text-brand-dark">
          📋 기사님 화면 주소 복사
        </button>
      </div>
      {drivers.length === 0 && <p className="text-[12.5px] font-semibold text-danger">아직 기사님 번호가 없어요. 저장해야 기사님이 들어갈 수 있어요.</p>}
      {notice && <p className="text-[12.5px] text-brand-dark">{notice}</p>}
    </section>
  );
}

/** 기사님 한 명 — driver가 null이면 새로 추가 */
function DriverFields({ driver, onAdded }: { driver: DriverRow | null; onAdded?: () => void }) {
  const [name, setName] = useState(driver?.name ?? "");
  const [phone, setPhone] = useState(driver?.phone ?? "");
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [isPending, startTransition] = useTransition();

  const save = () => {
    setError(null);
    setSaved(false);
    startTransition(async () => {
      const result = await saveDriverInfo(driver?.id ?? null, name, phone).catch(() => ({ error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." }));
      if (result.error) setError(result.error);
      else {
        setSaved(true);
        onAdded?.();
      }
    });
  };

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={name}
          maxLength={DRIVER_NAME_MAX}
          onChange={(event) => {
            setName(event.target.value);
            setSaved(false);
          }}
          placeholder="이름"
          aria-label={driver ? "기사님 이름" : "새 기사님 이름"}
          className="h-9 w-24 rounded-lg border border-field bg-white px-2 text-[14px] text-ink"
        />
        <input
          type="tel"
          inputMode="tel"
          value={phone}
          onChange={(event) => {
            setPhone(event.target.value);
            setSaved(false);
          }}
          placeholder="010-0000-0000"
          aria-label={driver ? "기사님 휴대폰 번호" : "새 기사님 휴대폰 번호"}
          className="h-9 w-40 rounded-lg border border-field bg-white px-2 text-[14px] text-ink"
        />
        <button type="button" disabled={isPending} onClick={save} className="rounded-full bg-brand px-3 py-1.5 text-[12.5px] font-bold text-white disabled:opacity-60">
          {isPending ? "저장 중…" : driver ? "저장" : "추가"}
        </button>
        {saved && !isPending && <span className="text-[12.5px] text-brand-dark">저장했어요.</span>}
      </div>
      {error && <ErrorText>{error}</ErrorText>}
    </div>
  );
}
