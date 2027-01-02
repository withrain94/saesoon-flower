"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useNow } from "@/hooks/useNow";
import { addDaysToKey } from "@/lib/date";
import { adminMenu } from "./adminMenu";

const menuGroups = [{ title: "예약", links: [{ href: "/admin", label: "📋 예약 목록", note: "" }] }, ...adminMenu];

/** PC(넓은 화면) 관리자 왼쪽 세로 메뉴 (2027-01-03 사용자 요청) — 스크롤해도 그대로 있음. 휴대폰에서는 AdminNav가 대신함 */
export default function AdminSidebar() {
  const pathname = usePathname();
  const now = useNow();
  if (pathname === "/admin/login") return null;

  return (
    <aside className="sticky top-0 hidden h-dvh w-52 shrink-0 overflow-y-auto border-r border-line bg-white px-3 py-4 lg:block print:hidden">
      <nav aria-label="관리자 메뉴" className="space-y-4">
        {menuGroups.map((group) => (
          <div key={group.title}>
            <p className="mb-1 px-2.5 text-[11.5px] font-bold text-sub">{group.title}</p>
            <ul className="space-y-0.5">
              {group.links.map((link) => {
                const active = link.href === "/admin" ? pathname === "/admin" : pathname.startsWith(link.href);
                return (
                  <li key={link.href}>
                    <Link
                      href={link.href}
                      prefetch={false}
                      title={link.note || undefined}
                      aria-current={active ? "page" : undefined}
                      className={`block rounded-lg px-2.5 py-1.5 text-[13.5px] font-bold transition ${
                        active ? "bg-brand text-white" : "text-body hover:bg-panel hover:text-brand-dark"
                      }`}
                    >
                      {link.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="mt-4 space-y-2 border-t border-line pt-3">
        {/* 날짜 기본값(내일)은 브라우저에서만 알 수 있어 시각을 읽은 뒤 그림 */}
        {now && (
          <form action="/admin/print" method="get" target="_blank" className="px-2.5">
            <p className="text-[13.5px] font-bold text-body">🖨 픽업 목록 인쇄</p>
            <div className="mt-1 flex gap-1">
              <input
                type="date"
                name="date"
                defaultValue={addDaysToKey(now.dateKey, 1)}
                required
                aria-label="인쇄할 날짜"
                className="min-w-0 flex-1 rounded-lg border border-field bg-white px-1.5 py-1 text-[12px] text-ink"
              />
              <button
                type="submit"
                className="shrink-0 rounded-lg border border-field bg-white px-2 py-1 text-[12px] font-semibold text-brand-dark transition hover:border-brand"
              >
                PDF
              </button>
            </div>
          </form>
        )}
        <a
          href="/admin/export"
          download
          title="가끔 PC에 저장해 두세요 (엑셀)"
          className="block rounded-lg px-2.5 py-1.5 text-[13.5px] font-bold text-body transition hover:bg-panel hover:text-brand-dark"
        >
          ⬇ 예약 전체 내려받기
        </a>
      </div>
    </aside>
  );
}
