import Link from "next/link";

/** 관리자 목록 검색 칸 (2026-12-04 사용자 요청) — 주소 ?q= 로 바뀌어 새로고침·뒤로가기에도 유지 */
export default function AdminSearchForm({ query }: { query: string }) {
  return (
    <form action="/admin" method="get" role="search" className="mb-3 flex items-center gap-2">
      <input
        type="search"
        name="q"
        defaultValue={query}
        placeholder="이름·연락처·접수번호·받는 분·메모로 찾기"
        aria-label="예약 검색"
        className="min-w-0 flex-1 rounded-xl border border-field bg-white px-3 py-2 text-[14px] text-ink placeholder:text-sub focus:border-brand focus:outline-none"
      />
      <button
        type="submit"
        className="shrink-0 rounded-xl bg-brand px-4 py-2 text-[14px] font-semibold text-white transition hover:bg-brand-dark"
      >
        검색
      </button>
      {query && (
        <Link href="/admin" className="shrink-0 text-[13px] font-semibold text-sub underline">
          지우기
        </Link>
      )}
    </form>
  );
}
