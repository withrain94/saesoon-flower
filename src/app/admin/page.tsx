import Link from "next/link";
import AdminHeader from "@/components/admin/AdminHeader";
import ReservationListItem from "@/components/admin/ReservationListItem";
import StatusFilterTabs from "@/components/admin/StatusFilterTabs";
import ItemFilterTabs from "@/components/admin/ItemFilterTabs";
import AdminSearchForm from "@/components/admin/AdminSearchForm";
import { adminStatusFilters, getStatusFilter } from "@/data/reservationStatus";
import { ko } from "@/i18n/ko";
import { countItems, isMadeOrDone, itemFilterTabs, parseItemFilter, sortMadeLast } from "@/lib/adminItemFilter";
import { formatAdminDate } from "@/lib/adminFormat";
import { parseSearchQuery, searchReservations } from "@/lib/adminSearch";
import { AUTO_DELIVERED_AFTER_DAYS, autoDeliveredCutoffKey } from "@/lib/autoStatus";
import { addDaysToKey } from "@/lib/date";
import { toNowInTimeZone } from "@/lib/time";
import { requireAdmin } from "@/server/auth";
import { specialEvents } from "@/data/events";
import { buildForecast, eventName, isInstituteEvent, upcomingEventDates } from "@/lib/reservationForecast";
import {
  countReservationsByStatus,
  listAllReservations,
  listReservations,
  listReservationsOnDates,
} from "@/server/reservations";
import type { StoredReservation } from "@/types/reservation";

/** 받는 날짜별로 묶기 (목록 순서 유지) */
function groupByDate(reservations: StoredReservation[]) {
  const groups = new Map<string, StoredReservation[]>();
  for (const reservation of reservations) {
    const list = groups.get(reservation.request.date) ?? [];
    list.push(reservation);
    groups.set(reservation.request.date, list);
  }
  return [...groups];
}

/** "진행 중"에서 숨긴 지난 예약 안내 */
function HiddenNotice({ count }: { count: number }) {
  if (count === 0) return null;
  return (
    <p className="mt-3 px-1 text-[12.5px] text-sub">
      받는 날로부터 {AUTO_DELIVERED_AFTER_DAYS}일이 지난 예약 {count}건은 숨겼어요 ·{" "}
      <Link href="/admin?status=all" className="font-semibold text-brand-dark underline">
        전체에서 보기
      </Link>
    </p>
  );
}

export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  const email = await requireAdmin();
  const { status, item, q } = await searchParams;
  const query = parseSearchQuery(q);
  const filter = getStatusFilter(typeof status === "string" ? status : undefined);
  const itemFilter = parseItemFilter(item);

  const result = await Promise.all([
    // 검색하면 상태·숨김과 상관없이 예약 전체에서 찾음 (2026-12-04 사용자 요청)
    query
      ? listAllReservations()
      : listReservations({
          statuses: filter.statuses,
          newestFirst: filter.newestFirst,
        }),
    countReservationsByStatus(),
  ]).catch(() => null);

  // 서버 시계가 UTC여도 "오늘"은 한국 날짜 기준
  const now = new Date();
  const today = toNowInTimeZone(now).dateKey;
  const tomorrow = addDaysToKey(today, 1);

  // 예약 예상 요약 (2026-12-14 사용자 요청) — 30일 안 다가오는 인재개발원 행사만, 그 행사·지난 인재개발원 행사 날짜만 읽음
  const nextInstitute = upcomingEventDates(today).find((event) => isInstituteEvent(event));
  const instituteForecast = nextInstitute
    ? await listReservationsOnDates(specialEvents.filter((event) => isInstituteEvent(event)).map((event) => event.date))
        .then((rows) => buildForecast(nextInstitute.date, now, today, rows))
        .catch(() => null)
    : null;

  // "진행 중"에서는 받는 날로부터 AUTO_DELIVERED_AFTER_DAYS(2)일이 지난 예약을 숨김 (2026-11-26 사용자 요청 — 입금 전이라 자동 전달 완료가 안 된 예약)
  // 상태는 그대로라 "접수"·"전체" 탭에서는 보임
  const cutoff = autoDeliveredCutoffKey(today);
  const allListed = result?.[0] ?? [];
  const statusListed = query
    ? searchReservations(allListed, query)
    : filter.id === "active"
      ? allListed.filter((r) => r.request.date > cutoff)
      : allListed;
  const hiddenCount = query ? 0 : allListed.length - statusListed.length;
  // 품목 고르기 (2026-12-02 사용자 요청) — 그 종류 상품이 든 예약만 (검색 중엔 안 씀)
  const listed = itemFilter && !query ? statusListed.filter((r) => countItems(r, itemFilter) > 0) : statusListed;
  const itemLabel = itemFilter ? ko.categories[itemFilter].name : null;

  return (
    <>
      <AdminHeader email={email} />
      <main className="mx-auto max-w-3xl px-4 py-4">
        <AdminSearchForm query={query} />
        {query ? (
          <p className="px-1 text-[14px] font-bold text-ink">
            “{query}” 검색 결과 {listed.length}건
            <span className="ml-1 text-[12.5px] font-semibold text-sub">(취소·지난 예약 포함 전체에서)</span>
          </p>
        ) : (
          <>
            <StatusFilterTabs
              activeId={filter.id}
              counts={result?.[1] ?? null}
              hiddenActiveCount={hiddenCount}
              item={itemFilter}
            />
            <ItemFilterTabs
              statusId={filter.id}
              defaultStatusId={adminStatusFilters[0].id}
              activeItem={itemFilter}
              tabs={itemFilterTabs(statusListed)}
            />
          </>
        )}

        {/* 예약 예상 (2026-12-14 사용자 요청) — 다가오는 인재개발원 행사 요약 + 날짜 골라 보기 */}
        <Link
          prefetch={false}
          href={nextInstitute ? `/admin/forecast?date=${nextInstitute.date}` : "/admin/forecast"}
          className="mt-3 block rounded-xl border border-brand bg-white px-3 py-2.5 transition hover:bg-panel"
        >
          <p className="flex items-center justify-between gap-2 text-[13.5px] font-extrabold text-ink">
            🔮 예약 예상 (인재개발원 행사·날짜 골라 보기)
            <span className="text-sub">›</span>
          </p>
          {nextInstitute && instituteForecast && (
            <p className="mt-0.5 text-[13px] text-body">
              {formatAdminDate(nextInstitute.date)} {eventName(nextInstitute)} — 지금 <b>{instituteForecast.current.orders}건</b>
              (꽃 {instituteForecast.current.flowers}개)
              {instituteForecast.orders && instituteForecast.flowers ? (
                <>
                  {" "}→ 최종 약 <b className="text-brand-dark">{instituteForecast.orders.mid}건</b> · 꽃 약{" "}
                  <b className="text-brand-dark">{instituteForecast.flowers.mid}개</b>
                  <span className="text-sub">
                    {" "}
                    ({instituteForecast.orders.low}~{instituteForecast.orders.high}건)
                  </span>
                </>
              ) : (
                <span className="text-sub"> · 사이트 예약이 들어오면 예상해요</span>
              )}
            </p>
          )}
        </Link>

        {/* 백업 — 가끔 눌러서 예약 전체를 PC에 저장해 두면 DB에 문제가 생겨도 내용이 남음 */}
        <div className="mt-3 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5">
          <p className="text-[12.5px] text-sub">예약 자료를 PC에 저장해 두세요 (엑셀 파일)</p>
          <a
            href="/admin/export"
            download
            className="shrink-0 rounded-lg border border-field bg-white px-3 py-1.5 text-[13px] font-semibold text-brand-dark transition hover:border-brand"
          >
            ⬇ 예약 전체 내려받기
          </a>
        </div>
        {/* 픽업 목록 인쇄 (2026-11-26 사용자 요청, 12-02 픽업 확인용으로) — 날짜를 고르면 새 창에 PDF */}
        <form
          action="/admin/print"
          method="get"
          target="_blank"
          className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5"
        >
          <p className="text-[13.5px] font-semibold text-ink">🖨 픽업 목록 인쇄 (PDF · 찾아감 체크)</p>
          <div className="flex items-center gap-2">
            <input
              type="date"
              name="date"
              defaultValue={tomorrow}
              required
              aria-label="인쇄할 날짜"
              className="rounded-lg border border-field bg-white px-2 py-1.5 text-[13px] text-ink"
            />
            <button
              type="submit"
              className="shrink-0 rounded-lg border border-field bg-white px-3 py-1.5 text-[13px] font-semibold text-brand-dark transition hover:border-brand"
            >
              PDF 열기
            </button>
          </div>
        </form>
        <Link
          prefetch={false}
          href="/admin/cash-receipts"
          className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-[13.5px] font-semibold text-ink transition hover:text-brand-dark"
        >
          🧾 현금영수증·세금계산서 신청 내역 (달별 · 발급 체크)
          <span className="text-sub">›</span>
        </Link>
        <Link
          prefetch={false}
          href="/admin/receivables"
          className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-[13.5px] font-semibold text-ink transition hover:text-brand-dark"
        >
          💼 기업 후불·미수금 (선입금 없이 진행 · 세금계산서 발행 체크)
          <span className="text-sub">›</span>
        </Link>
        <Link
          prefetch={false}
          href="/admin/stats"
          className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-[13.5px] font-semibold text-ink transition hover:text-brand-dark"
        >
          📊 고객 분석 (신규·재구매·경로·인기 상품)
          <span className="text-sub">›</span>
        </Link>
        <Link
          prefetch={false}
          href="/admin/sales"
          className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-[13.5px] font-semibold text-ink transition hover:text-brand-dark"
        >
          📈 통합 매출 (포스·사이트·네이버 · 전년·지난주 대비)
          <span className="text-sub">›</span>
        </Link>
        <Link
          prefetch={false}
          href="/admin/purchase-invoices"
          className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-[13.5px] font-semibold text-ink transition hover:text-brand-dark"
        >
          📥 매입 계산서 확인 (업체에 보낸 돈 ↔ 홈택스 계산서)
          <span className="text-sub">›</span>
        </Link>
        <Link
          prefetch={false}
          href="/admin/photos"
          className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-[13.5px] font-semibold text-ink transition hover:text-brand-dark"
        >
          🖼 사진 관리 (올리기 · 지우기 · 순서 · 대표 사진)
          <span className="text-sub">›</span>
        </Link>
        <Link
          prefetch={false}
          href="/admin/naver"
          className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-[13.5px] font-semibold text-ink transition hover:text-brand-dark"
        >
          📗 네이버 예약 넣기 (상세 글 붙여넣기)
          <span className="text-sub">›</span>
        </Link>
        <Link
          prefetch={false}
          href="/admin/store"
          className="mt-2 flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 text-[13.5px] font-semibold text-ink transition hover:text-brand-dark"
        >
          📞 매장 예약 넣기 (전화·문자·카톡 주문 붙여넣기)
          <span className="text-sub">›</span>
        </Link>

        {!result ? (
          <p className="mt-6 rounded-xl bg-white px-4 py-5 text-[14px] text-danger">
            예약을 불러오지 못했어요. Supabase에 reservations 표가 만들어졌는지 확인하고 새로고침해 주세요.
          </p>
        ) : listed.length === 0 ? (
          <>
            <HiddenNotice count={hiddenCount} />
            <p className="mt-10 text-center text-[14px] text-sub">
              {query ? (
                `“${query}”(으)로 찾은 예약이 없어요.`
              ) : (
                <>
                  {filter.label}
                  {itemLabel ? ` · ${itemLabel}` : ""} 예약이 없어요.
                </>
              )}
            </p>
          </>
        ) : (
          <div className="mt-4 space-y-5">
            <HiddenNotice count={hiddenCount} />
            {groupByDate(listed).map(([dateKey, reservations]) => (
              <section key={dateKey}>
                <h2
                  className={`mb-2 flex items-baseline gap-2 px-1 text-[15px] font-extrabold ${
                    dateKey < today ? "text-sub" : "text-ink"
                  }`}
                >
                  {dateKey === today && <span className="text-brand-dark">오늘</span>}
                  {dateKey === tomorrow && <span className="text-brand-dark">내일</span>}
                  {formatAdminDate(dateKey)}
                  <span className="text-[12px] font-semibold text-sub">{reservations.length}건</span>
                  {itemFilter && !query && (
                    <span className="text-[13px] font-bold text-brand-dark">
                      {itemLabel} {reservations.reduce((sum, r) => sum + countItems(r, itemFilter), 0)}개
                    </span>
                  )}
                </h2>
                <ul className="space-y-2">
                  {/* 날짜마다 제작 전 예약이 위(품목을 골라도 안 골라도), 제작 완료·전달 완료는 아래 (2026-12-03 사용자 요청) */}
                  {sortMadeLast(reservations).map((reservation, index, sorted) => (
                    <li key={reservation.id}>
                      {isMadeOrDone(reservation) && (index === 0 || !isMadeOrDone(sorted[index - 1])) && (
                        <p className="mb-2 mt-3 px-1 text-[12.5px] font-bold text-sub">
                          ✅ 제작 완료 {sorted.filter(isMadeOrDone).length}건
                        </p>
                      )}
                      <ReservationListItem reservation={reservation} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>
    </>
  );
}
