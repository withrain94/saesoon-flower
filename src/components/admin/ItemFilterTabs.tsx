import Link from "next/link";
import type { ProductCategoryId } from "@/types/reservation";

/** 목록 위 품목 고르기 (2026-12-02 사용자 요청) — 상태 탭과 함께 쓰임, 주소 ?item= 로 유지 */
export default function ItemFilterTabs({
  statusId,
  defaultStatusId,
  activeItem,
  tabs,
}: {
  statusId: string;
  /** 주소에 안 붙이는 기본 상태 탭 id */
  defaultStatusId: string;
  activeItem: ProductCategoryId | null;
  tabs: { id: ProductCategoryId; label: string; count: number }[];
}) {
  const href = (item: ProductCategoryId | null) => {
    const params = new URLSearchParams();
    if (statusId !== defaultStatusId) params.set("status", statusId);
    if (item) params.set("item", item);
    const query = params.toString();
    return query ? `/admin?${query}` : "/admin";
  };
  const all = [{ id: null, label: "전체 품목", count: null }, ...tabs];

  return (
    <nav aria-label="품목" className="-mx-4 mt-2 overflow-x-auto px-4">
      <ul className="flex items-center gap-1.5 whitespace-nowrap">
        <li className="pr-0.5 text-[12.5px] font-semibold text-sub">품목</li>
        {all.map((tab) => {
          const active = tab.id === activeItem;
          return (
            <li key={tab.id ?? "all"}>
              <Link
                prefetch={false}
                href={href(tab.id)}
                aria-current={active ? "page" : undefined}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[13px] font-semibold transition ${
                  active ? "border-brand-dark bg-brand-tint text-brand-dark" : "border-field bg-white text-body hover:border-brand"
                }`}
              >
                {tab.label}
                {tab.count !== null && <span className="text-sub">{tab.count}</span>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
