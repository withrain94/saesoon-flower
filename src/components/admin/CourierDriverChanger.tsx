"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { driverLabel, type DriverOption } from "@/lib/drivers";
import { changeCourierDriver } from "@/server/actions/admin";

/**
 * 기사님 바꾸기 — 정산 화면 배송 한 건마다 (2027-01-02 사용자 요청).
 * 앞으로 할 배송이면 새 기사님께 요청 문자, 끝난 배송이면 정산만 옮김 (규칙은 changeCourierDriver)
 */
export default function CourierDriverChanger({
  reservationId,
  currentDriverId,
  drivers,
  paid,
  month,
}: {
  reservationId: string;
  currentDriverId: string;
  drivers: DriverOption[];
  paid: boolean;
  /** 바꾼 뒤 옮겨 갈 정산 달 */
  month: string;
}) {
  const router = useRouter();
  const others = drivers.filter((driver) => driver.id !== currentDriverId);
  const [target, setTarget] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  if (others.length === 0) return null;

  const change = () => {
    const driver = others.find((candidate) => candidate.id === target);
    if (!driver) return;
    if (!window.confirm(`이 배송을 ${driverLabel(driver.name)}으로 바꿀까요?\n앞으로 할 배송이면 새 기사님께 요청 문자가 가요.`)) return;
    setMessage(null);
    startTransition(async () => {
      const result = await changeCourierDriver(reservationId, driver.id).catch(() => ({
        error: "바꾸지 못했어요. 잠시 후 다시 시도해 주세요.",
        notice: undefined,
      }));
      if (result.error) setMessage(result.error);
      // 배송이 새 기사님 정산으로 옮겨 가므로 그 기사님 칸으로 이동하고 결과 안내를 위에 보여 줌
      else router.push(`/admin/courier?month=${month}&driver=${driver.id}&changed=${encodeURIComponent(result.notice ?? "바꿨어요.")}`);
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-1.5 px-2 pb-1.5">
      {paid ? (
        <span className="text-[11.5px] text-sub">지급 완료라 기사님을 바꾸려면 그날 지급 완료 표시를 먼저 지워 주세요.</span>
      ) : (
        <>
          <select
            value={target}
            disabled={isPending}
            onChange={(event) => setTarget(event.target.value)}
            aria-label="바꿀 기사님"
            className="h-8 rounded-lg border border-field bg-white px-2 text-[12.5px] text-ink"
          >
            <option value="">기사님 바꾸기…</option>
            {others.map((driver) => (
              <option key={driver.id} value={driver.id}>
                {driverLabel(driver.name)}
              </option>
            ))}
          </select>
          {target && (
            <button
              type="button"
              disabled={isPending}
              onClick={change}
              className="rounded-full bg-brand px-3 py-1 text-[12px] font-bold text-white hover:bg-brand-dark disabled:opacity-60"
            >
              {isPending ? "바꾸는 중…" : "바꾸기"}
            </button>
          )}
        </>
      )}
      {message && <span className="text-[11.5px] font-bold text-danger">{message}</span>}
    </div>
  );
}
