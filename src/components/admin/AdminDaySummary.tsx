import Link from "next/link";
import { isMadeOrDone } from "@/lib/adminItemFilter";
import type { StoredReservation } from "@/types/reservation";

/** 관리자 목록 맨 위 오늘 요약 — 누르면 그 날짜·그 목록으로 (숫자는 "진행 중" 예약 기준) */
export default function AdminDaySummary({
  reservations,
  today,
  tomorrow,
}: {
  reservations: StoredReservation[];
  today: string;
  tomorrow: string;
}) {
  const day = (dateKey: string) => {
    const list = reservations.filter((reservation) => reservation.request.date === dateKey);
    const todo = list.filter((reservation) => !isMadeOrDone(reservation)).length;
    return { count: list.length, note: list.length === 0 ? "예약 없음" : todo > 0 ? `만들 예약 ${todo}건` : "모두 제작 완료" };
  };
  const unpaid = reservations.filter((reservation) => reservation.status === "received").length;
  const tiles = [
    { label: "오늘", ...day(today), href: `#day-${today}`, alert: false },
    { label: "내일", ...day(tomorrow), href: `#day-${tomorrow}`, alert: false },
    { label: "입금 전", count: unpaid, note: unpaid > 0 ? "눌러서 보기" : "없음", href: "/admin?status=received", alert: unpaid > 0 },
  ];

  return (
    <ul aria-label="오늘 요약" className="mb-3 grid grid-cols-3 gap-2">
      {tiles.map((tile) => (
        <li key={tile.label}>
          <Link
            href={tile.href}
            prefetch={false}
            className={`block h-full rounded-xl border bg-white px-3 py-2.5 transition hover:border-brand ${
              tile.alert ? "border-danger/50" : "border-line"
            }`}
          >
            <span className="block text-[12.5px] font-bold text-sub">{tile.label}</span>
            <span className={`block text-[21px] font-extrabold leading-tight ${tile.alert ? "text-danger" : "text-ink"}`}>
              {tile.count}
              <span className="ml-0.5 text-[13px] font-bold">건</span>
            </span>
            <span className="mt-0.5 block text-[11.5px] font-semibold text-body">{tile.note}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
