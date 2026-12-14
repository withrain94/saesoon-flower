import Image from "next/image";
import { useT } from "@/hooks/useLocale";
import { graduationTopperPeriodText, isGraduationTopperDate } from "@/lib/graduationTopper";

/**
 * 꽃다발·꽃바구니·인형꽃다발 목록 맨 위 "졸업토퍼 받기 (무료 증정)" 체크칸 (2026-12-15 사용자 요청 — 천안 새순 예약 사이트처럼).
 * 체크하면 신청서에 학교 이름 칸(GraduationSchoolField)이 나옴. 졸업 기간이 아닌 날짜를 고르면 받을 수 없다고 안내
 */
export default function GraduationTopperOption({
  checked,
  onChange,
  date,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  /** 고른 받는 날짜 (안 골랐으면 null) */
  date: string | null;
}) {
  const t = useT();
  const copy = t.graduationTopper;
  const period = graduationTopperPeriodText();
  const unavailable = checked && date !== null && !isGraduationTopperDate(date);

  return (
    <li className="-mx-5 px-5 py-4">
      <label
        className={`flex cursor-pointer gap-3 rounded-2xl border-2 px-3.5 py-3.5 transition ${
          checked ? "border-brand bg-brand-tint" : "border-dashed border-brand/50 bg-white"
        }`}
      >
        <div className="relative h-[84px] w-[84px] shrink-0 overflow-hidden rounded-xl bg-soft">
          <Image src="/addons/graduation-topper-01.jpg" alt={copy.photoAlt} fill sizes="84px" className="object-cover" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start gap-2">
            <input
              type="checkbox"
              checked={checked}
              onChange={(event) => onChange(event.target.checked)}
              className="mt-0.5 h-5 w-5 shrink-0 accent-brand"
            />
            <span className="text-[16px] font-bold leading-snug text-ink">🎓 {copy.title}</span>
            <span className="ml-auto shrink-0 rounded-full bg-brand px-2 py-0.5 text-[11.5px] font-bold text-white">
              {copy.badge}
            </span>
          </div>
          <p className="mt-1.5 text-[13px] leading-relaxed text-sub">{copy.desc(period)}</p>
          {unavailable ? (
            <p className="mt-1 text-[13px] font-bold text-danger">⚠️ {copy.unavailable(period)}</p>
          ) : (
            date === null && <p className="mt-1 text-[12px] text-faint">{copy.dateHint(period)}</p>
          )}
        </div>
      </label>
    </li>
  );
}
