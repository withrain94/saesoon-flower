import type { DriverJob } from "@/lib/driverJobs";
import type { CompletionPhoto } from "@/server/completionPhotos";
import DriverAnswerButtons from "./DriverAnswerButtons";
import DriverCopyButton from "./DriverCopyButton";
import DriverPhotoUpload from "./DriverPhotoUpload";

function telLink(phone: string) {
  return `tel:${phone.replace(/[^\d+]/g, "")}`;
}

/** 이동 중에 한 손으로 누르기 좋은 큰 버튼 */
const actionClass =
  "flex min-h-12 flex-1 items-center justify-center rounded-xl border border-brand bg-white px-1 text-center text-[14.5px] font-bold text-brand-dark transition active:bg-brand-tint";

/** 기사님 배송 한 건 — 몇 시까지 → 특이사항 → 배송지마다 주소·받는 분·[전화][지도][주소 복사] → 사진 */
export default function DriverJobCard({
  job,
  made,
  delivered,
  maxPhotos,
}: {
  job: DriverJob;
  made: CompletionPhoto[];
  delivered: CompletionPhoto[];
  maxPhotos: number;
}) {
  return (
    <article className={`space-y-3 rounded-2xl bg-white p-4 ${job.answer === "waiting" ? "ring-2 ring-brand" : ""}`}>
      <div className="flex items-center justify-between gap-2">
        <p className="text-[21px] font-extrabold text-brand-dark">{job.until}</p>
        <p className="text-right text-[12px] leading-snug text-sub">
          {job.answer === "accepted" && <span className="block font-bold text-brand-dark">✅ 수락함</span>}
          접수번호 {job.receipt}
        </p>
      </div>
      {job.answer === "waiting" && <DriverAnswerButtons id={job.id} />}

      {job.note && (
        <p className="whitespace-pre-line rounded-xl bg-brand-tint px-3 py-2.5 text-[15px] font-semibold text-ink">⚠️ {job.note}</p>
      )}

      {job.stops.map((stop, stopIndex) => (
        <div key={stopIndex} className="space-y-2 rounded-xl border border-line px-3 py-3">
          {job.stops.length > 1 && <p className="text-[13px] font-extrabold text-brand-dark">배송지 {stopIndex + 1}</p>}
          {stop.address ? (
            <p className="text-[16px] font-bold leading-snug text-ink">📍 {stop.address}</p>
          ) : (
            <p className="text-[15px] font-semibold text-danger">📍 주소가 없어요. 매장에 확인해 주세요.</p>
          )}
          <p className="text-[15px] text-body">
            받는 분 <b className="text-ink">{stop.recipientName || "(이름 없음)"}</b>
            {stop.recipientPhone && <span className="ml-1.5 text-[14px]">{stop.recipientPhone}</span>}
          </p>
          {/* 받는 분 연락처 — 없으면 빨간 글씨로 매장에 확인하도록 (2026-12-29 사용자 요청) */}
          {!stop.recipientPhone && (
            <p className="text-[14px] font-semibold text-danger">
              📞 받는 분 연락처가 없어요 — 매장(
              <a href="tel:01059543963" className="whitespace-nowrap underline">
                010-5954-3963
              </a>
              )에 확인해 주세요
            </p>
          )}
          {(stop.recipientPhone || stop.address) && (
            <div className="flex gap-2">
              {stop.recipientPhone && (
                <a href={telLink(stop.recipientPhone)} className={actionClass}>
                  📞 전화
                </a>
              )}
              {stop.address && (
                <>
                  <a
                    href={`https://map.kakao.com/link/search/${encodeURIComponent(stop.address)}`}
                    target="_blank"
                    rel="noreferrer"
                    className={actionClass}
                  >
                    🗺️ 지도
                  </a>
                  <DriverCopyButton text={stop.address} className={actionClass} />
                </>
              )}
            </div>
          )}
          <p className="border-t border-line pt-2 text-[15px] font-bold text-ink">🌷 {stop.items.join(" · ")}</p>
          {stop.messages.map((message) => (
            <p key={message} className="whitespace-pre-line rounded-lg bg-soft px-2.5 py-1.5 text-[14px] text-ink">
              💌 {message}
            </p>
          ))}
        </div>
      ))}

      {job.extras && <p className="text-[14px] text-body">함께 가는 것: {job.extras}</p>}

      <p className="text-[14px] text-body">
        보내는 분 {job.ordererName}
        {job.ordererPhone && (
          <>
            {" · "}
            <a href={telLink(job.ordererPhone)} className="inline-block py-1 font-semibold text-brand-dark underline">
              {job.ordererPhone}
            </a>
          </>
        )}
      </p>

      {made.length > 0 && (
        <div>
          <p className="mb-1 text-[13px] font-bold text-sub">완성 사진 (누르면 크게)</p>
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

      {job.answer === "accepted" && <DriverPhotoUpload id={job.id} initial={delivered} max={maxPhotos} />}
    </article>
  );
}
