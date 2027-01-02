"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/** 관리자 맨 위 바로가기 줄 (2026-12-26 사용자 요청 "보기 편하게") — 지금 보는 화면은 채운 버튼, 휴대폰에선 옆으로 밀어서 봄. PC에선 왼쪽 세로 메뉴(AdminSidebar)가 대신함 */
const links = [
  { href: "/admin", label: "📋 예약 목록", exact: true },
  { href: "/admin/traffic", label: "⏰ 시간대 분석" },
  { href: "/admin/sales", label: "📈 매출" },
  { href: "/admin/stats", label: "📊 고객" },
  { href: "/admin/forecast", label: "🔮 예약 예상" },
  { href: "/admin/courier", label: "🛵 기사님 정산" },
  { href: "/admin/store", label: "📞 매장 예약" },
  { href: "/admin/naver", label: "📗 네이버 예약" },
];

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="관리자 메뉴" className="mx-auto max-w-3xl overflow-x-auto px-4 pb-2 lg:hidden">
      <ul className="flex w-max gap-1.5">
        {links.map((link) => {
          const active = link.exact ? pathname === link.href : pathname.startsWith(link.href);
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                prefetch={false}
                aria-current={active ? "page" : undefined}
                className={`block whitespace-nowrap rounded-full px-3 py-1 text-[12.5px] font-bold transition ${
                  active ? "bg-brand text-white" : "bg-soft text-body hover:bg-panel hover:text-brand-dark"
                }`}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
