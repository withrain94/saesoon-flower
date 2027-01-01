import type { Metadata } from "next";
import DriverLoginForm from "@/components/driver/DriverLoginForm";
import DriverAnswerButtons from "@/components/driver/DriverAnswerButtons";
import DriverPhotoUpload from "@/components/driver/DriverPhotoUpload";
import { buildDriverJobs, buildDriverSettlementDays, DRIVER_SETTLEMENT_DAYS, type DriverJob, type DriverSettlementDay } from "@/lib/driverJobs";
import { toNowInTimeZone } from "@/lib/time";
import { driverLogout } from "@/server/actions/driver";
import { listCompletionPhotos, listDriverPhotos, MAX_DRIVER_PHOTOS, type CompletionPhoto } from "@/server/completionPhotos";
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
  const photos = await Promise.all(
    jobs.map(async (job) => {
      const [made, delivered] = await Promise.all([
        listCompletionPhotos(job.id).catch(() => []),
        listDriverPhotos(job.id).catch(() => []),
      ]);
      return { made, delivered };
    }),
  );

  return (
    <main className="mx-auto max-w-md px-4 py-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h1 className="text-[20px] font-extrabold text-ink">🛵 배송 목록</h1>
        <form action={driverLogout}>
          <button type="submit" className="text-[12.5px] font-semibold text-sub underline">
            나가기
          </button>
        </form>
      </div>
      <p className="mb-3 text-[13px] text-body">
        {driver.name && <b>{driverLabel(driver.name)}, </b>}오늘 이후 부탁드린 배송이에요. 새 요청은 <b>[수락]</b>을 눌러야 확정돼요. 배송하신 뒤 <b>배송 완료 사진</b>을 올려 주세요. 문의 010-5954-3963
      </p>
      {!reservations ? (
        <p className="rounded-xl bg-white px-4 py-5 text-[14px] text-danger">목록을 불러오지 못했어요. 잠시 후 새로고침해 주세요.</p>
      ) : jobs.length === 0 ? (
        <p className="rounded-xl bg-white px-4 py-8 text-center text-[15px] text-sub">지금 부탁드린 배송이 없어요.</p>
      ) : (
        <ul className="space-y-4">
          {jobs.map((job, index) => (
            <li key={job.id}>
              {(index === 0 || jobs[index - 1].dateKey !== job.dateKey) && (
                <h2 className="mb-2 px-1 text-[16px] font-extrabold text-ink">
                  {job.dateKey === today && <span className="mr-1 text-brand-dark">오늘</span>}
                  {job.dateLabel}
                </h2>
              )}
              <DriverJobCard job={job} made={photos[index].made} delivered={photos[index].delivered} />
            </li>
          ))}
        </ul>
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

function telLink(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

function DriverJobCard({ job, made, delivered }: { job: DriverJob; made: CompletionPhoto[]; delivered: CompletionPhoto[] }) {
  return (
    <article className={`space-y-3 rounded-2xl bg-white p-4 ${job.answer === "waiting" ? "ring-2 ring-brand" : ""}`}>
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[18px] font-extrabold text-brand-dark">{job.until}</p>
        <p className="text-[12px] text-sub">
          {job.answer === "accepted" && <span className="mr-1.5 font-bold text-brand-dark">✅ 수락함</span>}
          접수번호 {job.receipt}
        </p>
      </div>
      {job.answer === "waiting" && <DriverAnswerButtons id={job.id} />}

      {job.note && (
        <p className="whitespace-pre-line rounded-xl bg-brand-tint px-3 py-2 text-[14px] font-semibold text-ink">⚠️ {job.note}</p>
      )}

      {job.stops.map((stop, stopIndex) => (
        <div key={stopIndex} className="space-y-1.5 rounded-xl border border-line px-3 py-2.5">
          {job.stops.length > 1 && <p className="text-[12px] font-bold text-sub">배송지 {stopIndex + 1}</p>}
          <p className="text-[15px] font-bold text-ink">🌷 {stop.items.join(" · ")}</p>
          {stop.messages.map((message) => (
            <p key={message} className="whitespace-pre-line rounded-lg bg-soft px-2.5 py-1.5 text-[14px] text-ink">
              💌 {message}
            </p>
          ))}
          <p className="text-[14px] text-body">
            받는 분 <b className="text-ink">{stop.recipientName || "(이름 없음)"}</b>
          </p>
          {/* 받는 분 연락처 — 없으면 빨간 글씨로 매장에 확인하도록 (2026-12-29 사용자 요청) */}
          {stop.recipientPhone ? (
            <p className="text-[14px] text-body">
              📞 받는 분 연락처{" "}
              <a href={telLink(stop.recipientPhone)} className="text-[16px] font-bold text-brand-dark underline">
                {stop.recipientPhone}
              </a>
            </p>
          ) : (
            <p className="text-[14px] font-semibold text-danger">
              📞 받는 분 연락처가 없어요 — 매장(
              <a href="tel:01059543963" className="underline">
                010-5954-3963
              </a>
              )에 확인해 주세요
            </p>
          )}
          {stop.address ? (
            <p className="text-[14px] text-ink">
              📍 {stop.address}{" "}
              <a
                href={`https://map.kakao.com/link/search/${encodeURIComponent(stop.address)}`}
                target="_blank"
                rel="noreferrer"
                className="whitespace-nowrap text-[13px] font-semibold text-brand-dark underline"
              >
                지도
              </a>
            </p>
          ) : (
            <p className="text-[14px] text-danger">주소가 없어요. 매장에 확인해 주세요.</p>
          )}
        </div>
      ))}

      {job.extras && <p className="text-[13.5px] text-body">함께 가는 것: {job.extras}</p>}

      <p className="text-[14px] text-body">
        보내는 분 {job.ordererName}
        {job.ordererPhone && (
          <>
            {" · "}
            <a href={telLink(job.ordererPhone)} className="font-semibold text-brand-dark underline">
              {job.ordererPhone}
            </a>
          </>
        )}
      </p>

      {made.length > 0 && (
        <div>
          <p className="mb-1 text-[12.5px] font-bold text-sub">완성 사진</p>
          <ul className="grid grid-cols-3 gap-2">
            {made.map((photo) => (
              <li key={photo.name} className="overflow-hidden rounded-lg bg-soft">
                <a href={photo.url} target="_blank" rel="noreferrer">
                  {/* 비공개 보관함 임시 주소 */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={photo.url} alt="완성 사진" className="aspect-square w-full object-cover" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}

      {job.answer === "accepted" && <DriverPhotoUpload id={job.id} initial={delivered} max={MAX_DRIVER_PHOTOS} />}
    </article>
  );
}
