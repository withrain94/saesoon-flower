import type { Metadata } from "next";
import DriverLoginForm from "@/components/driver/DriverLoginForm";
import DriverJobCard from "@/components/driver/DriverJobCard";
import { buildDriverJobs, buildDriverSettlementDays, DRIVER_SETTLEMENT_DAYS, type DriverSettlementDay } from "@/lib/driverJobs";
import { toNowInTimeZone } from "@/lib/time";
import { driverLogout } from "@/server/actions/driver";
import { listCompletionPhotos, listDriverPhotos, MAX_DRIVER_PHOTOS } from "@/server/completionPhotos";
import { driverLabel } from "@/lib/drivers";
import { getSessionDriver } from "@/server/driverAccess";
import { listCourierReservations } from "@/server/reservations";

export const metadata: Metadata = {
  title: "배송 목록 | 새순꽃집 기사님",
  robots: { index: false, follow: false },
};

/** 사진 임시 주소(1시간)를 매번 새로 만듦 */
export const dynamic = "force-dynamic";

/**
 * 기사님 전용 배송 화면 (2026-12-29 사용자 요청) — 관리자 화면 대신, 문자 없이.
 * 기사님 번호를 넣어야 보이고(server/driverAccess), 그 기사님께 부탁한 오늘 이후 배송만, 가격 없이.
 * 매장 완성 사진을 보고, 배송 완료 사진을 올리면 매장 텔레그램 알림
 */
export default async function DriverPage() {
  const driver = await getSessionDriver().catch(() => null);
  if (!driver) {
    return (
      <main className="mx-auto max-w-md px-4 py-8">
        <h1 className="mb-1 text-[20px] font-extrabold text-ink">🛵 새순꽃집 배송 목록</h1>
        <p className="mb-4 text-[14px] text-body">기사님 전용 화면이에요. 등록된 기사님 휴대폰 번호를 넣어 주세요.</p>
        <DriverLoginForm />
      </main>
    );
  }

  const today = toNowInTimeZone(new Date()).dateKey;
  const reservations = await listCourierReservations().catch(() => null);
  const jobs = reservations ? buildDriverJobs(reservations, today, driver.id) : [];
  const settlement = reservations ? buildDriverSettlementDays(reservations, today, driver.id) : [];
  const cards = await Promise.all(
    jobs.map(async (job) => {
      const [made, delivered] = await Promise.all([
        listCompletionPhotos(job.id).catch(() => []),
        listDriverPhotos(job.id).catch(() => []),
      ]);
      return { job, made, delivered };
    }),
  );

  // 날짜마다 남은 배송 먼저, 배송 완료 사진을 올린 건 아래로
  const isDone = (card: (typeof cards)[number]) => card.job.answer === "accepted" && card.delivered.length > 0;
  const days = [...new Set(jobs.map((job) => job.dateKey))].map((dateKey) => {
    const list = cards.filter((card) => card.job.dateKey === dateKey);
    return {
      dateKey,
      dateLabel: list[0].job.dateLabel,
      left: list.filter((card) => !isDone(card)),
      done: list.filter(isDone),
    };
  });
  const waitingCount = jobs.filter((job) => job.answer === "waiting").length;
  const todayCards = cards.filter((card) => card.job.dateKey === today && card.job.answer === "accepted");
  const todayDone = todayCards.filter(isDone).length;
  const todayLeft = todayCards.length - todayDone;

  return (
    <main className="mx-auto w-full max-w-md px-4 pb-10 pt-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h1 className="text-[21px] font-extrabold text-ink">
          🛵 배송 목록
          {driver.name && <span className="ml-2 text-[14px] font-bold text-sub">{driverLabel(driver.name)}</span>}
        </h1>
        <form action={driverLogout}>
          <button type="submit" className="px-2 py-2 text-[13px] font-semibold text-sub underline">
            나가기
          </button>
        </form>
      </div>

      {reservations && (
        <ul aria-label="배송 요약" className="mb-3 grid grid-cols-3 gap-2 text-center">
          {[
            { label: "새 요청", count: waitingCount, alert: waitingCount > 0 },
            { label: "오늘 남은 배송", count: todayLeft, alert: false },
            { label: "오늘 완료", count: todayDone, alert: false },
          ].map((tile) => (
            <li key={tile.label} className={`rounded-xl px-2 py-2.5 ${tile.alert ? "bg-brand text-white" : "bg-white text-ink"}`}>
              <span className="block text-[22px] font-extrabold leading-tight">{tile.count}</span>
              <span className={`block text-[12.5px] font-semibold ${tile.alert ? "text-white" : "text-body"}`}>{tile.label}</span>
            </li>
          ))}
        </ul>
      )}

      <div className="mb-5 flex items-center justify-between gap-3 rounded-xl bg-white px-4 py-3">
        <p className="text-[13px] leading-relaxed text-body">
          새 요청은 <b>[수락]</b>을 눌러야 확정돼요.
          <br />
          배송하신 뒤 <b>배송 완료 사진</b>을 올려 주세요.
        </p>
        <a
          href="tel:01059543963"
          className="shrink-0 rounded-lg border border-field px-3 py-2.5 text-[13.5px] font-bold text-brand-dark"
        >
          📞 매장
        </a>
      </div>

      {!reservations ? (
        <p className="rounded-xl bg-white px-4 py-5 text-[14px] text-danger">목록을 불러오지 못했어요. 잠시 후 새로고침해 주세요.</p>
      ) : cards.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-8 text-center text-[15px] text-sub">지금 부탁드린 배송이 없어요.</p>
      ) : (
        <div className="space-y-6">
          {days.map(({ dateKey, dateLabel, left, done }) => (
            <section key={dateKey}>
              <h2 className="mb-2 flex items-baseline gap-1.5 px-1 text-[17px] font-extrabold text-ink">
                {dateKey === today && <span className="text-brand-dark">오늘</span>}
                {dateLabel}
                <span className="text-[13px] font-semibold text-sub">{left.length + done.length}건</span>
              </h2>
              <div className="space-y-3">
                {left.map((card) => (
                  <DriverJobCard key={card.job.id} {...card} maxPhotos={MAX_DRIVER_PHOTOS} />
                ))}
                {/* 배송 완료 사진까지 올린 배송은 접어 둠 — 남은 배송이 먼저 보이게 (눌러서 사진 더 올리기·지우기) */}
                {done.map((card) => (
                  <details key={card.job.id} className="group rounded-2xl bg-white">
                    <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
                      <span className="min-w-0 text-[14.5px] font-bold text-body">
                        ✅ 배송 완료 · {card.job.until}
                        <span className="block truncate text-[13px] font-semibold text-sub">
                          {card.job.stops.map((stop) => stop.recipientName || "이름 없음").join(", ")}
                        </span>
                      </span>
                      <span className="shrink-0 text-[13px] font-semibold text-sub group-open:hidden">펼치기 ▾</span>
                      <span className="hidden shrink-0 text-[13px] font-semibold text-sub group-open:inline">접기 ▴</span>
                    </summary>
                    <DriverJobCard {...card} maxPhotos={MAX_DRIVER_PHOTOS} />
                  </details>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
      {reservations && <DriverSettlement days={settlement} />}
    </main>
  );
}

/** 지난 배송 정산 여부 — 금액 없이 (2027-01-01 사용자 요청) */
function DriverSettlement({ days }: { days: DriverSettlementDay[] }) {
  const label = { done: "✅ 정산 완료", partial: "🟡 일부 정산", waiting: "⏳ 정산 전" } as const;
  const tone = { done: "text-brand-dark", partial: "text-ink", waiting: "text-danger" } as const;
  return (
    <section className="mt-6 space-y-2">
      <h2 className="px-1 text-[16px] font-extrabold text-ink">💸 지난 배송 정산</h2>
      <p className="px-1 text-[12.5px] text-sub">최근 {DRIVER_SETTLEMENT_DAYS}일(2027년 1월부터) 배송의 정산 여부예요. 금액 문의는 매장(010-5954-3963)으로 해 주세요.</p>
      {days.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-5 text-center text-[14px] text-sub">최근 배송 기록이 없어요.</p>
      ) : (
        <ul className="divide-y divide-line rounded-xl bg-white">
          {days.map((day) => (
            <li key={day.dateKey} className="flex items-center justify-between gap-2 px-4 py-2.5 text-[14px]">
              <span className="text-body">
                {day.dateLabel} · 배송 {day.count}건
              </span>
              <span className={`font-bold ${tone[day.state]}`}>{label[day.state]}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
