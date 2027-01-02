import Link from "next/link";
import type { ReceiveFilter } from "@/lib/adminItemFilter";
import type { ProductCategoryId } from "@/types/reservation";

type Tab<Id extends string> = { id: Id; label: string; count: number };

/**
 * 목록 위 품목 고르기 (2026-12-02 사용자 요청) + 받는 방법 고르기 (2026-12-27 사용자 요청 — 픽업·배송 따로).
 * 상태 탭과 함께 쓰임, 주소 ?item= · ?receive= 로 유지 (한쪽을 바꿔도 다른 쪽은 그대로)
 */
export default function ItemFilterTabs({
  statusId,
  defaultStatusId,
  activeItem,
  tabs,
  activeReceive,
  receiveTabs,
}: {
  statusId: string;
  /** 주소에 안 붙이는 기본 상태 탭 id */
  defaultStatusId: string;
  activeItem: ProductCategoryId | null;
  tabs: Tab<ProductCategoryId>[];
  activeReceive: ReceiveFilter | null;
  receiveTabs: Tab<ReceiveFilter>[];
}) {
  const href = (item: ProductCategoryId | null, receive: ReceiveFilter | null) => {
    const params = new URLSearchParams();
    if (statusId !== defaultStatusId) params.set("status", statusId);
    if (item) params.set("item", item);
    if (receive) params.set("receive", receive);
    const query = params.toString();
    return query ? `/admin?${query}` : "/admin";
  };

  return (
    // 넓은 화면에서는 한 줄에 나란히
    <div className="sm:flex sm:flex-wrap sm:gap-x-5">
      <FilterRow
        title="품목"
        tabs={[{ id: null, label: "전체 품목", count: null }, ...tabs]}
        active={activeItem}
        href={(id) => href(id, activeReceive)}
      />
      <FilterRow
        title="받는 방법"
        tabs={[{ id: null, label: "전체", count: null }, ...receiveTabs]}
        active={activeReceive}
        href={(id) => href(activeItem, id)}
      />
    </div>
  );
}

function FilterRow<Id extends string>({
  title,
  tabs,
  active,
  href,
}: {
  title: string;
  tabs: { id: Id | null; label: string; count: number | null }[];
  active: Id | null;
  href: (id: Id | null) => string;
}) {
  return (
    <nav aria-label={title} className="-mx-4 mt-2 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="flex items-center gap-1.5 whitespace-nowrap">
        <li className="pr-0.5 text-[12.5px] font-semibold text-sub">{title}</li>
        {tabs.map((tab) => {
          const isActive = tab.id === active;
          return (
            <li key={tab.id ?? "all"}>
              <Link
                prefetch={false}
                href={href(tab.id)}
                aria-current={isActive ? "page" : undefined}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[13px] font-semibold transition ${
                  isActive ? "border-brand-dark bg-brand-tint text-brand-dark" : "border-field bg-white text-body hover:border-brand"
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
