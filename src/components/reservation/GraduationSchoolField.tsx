import { inputClassName } from "@/components/ui/Field";
import { GRADUATION_SCHOOL_MAX } from "@/data/reservationOptions";
import { useT } from "@/hooks/useLocale";

/**
 * 졸업토퍼를 골랐을 때 신청서 "어디 학교 졸업인지 알려주실 수 있나요? (선택)" (2026-12-15 사용자 요청).
 * input name: "graduationTopper"(숨은 표시 — 이 칸이 보일 때만 토퍼를 받음), "graduationSchool"
 */
export default function GraduationSchoolField({ count }: { count: number }) {
  const t = useT();
  const copy = t.graduationTopper;

  return (
    <div className="rounded-2xl border-2 border-brand bg-white px-4 py-4">
      <input type="hidden" name="graduationTopper" value="yes" />
      <p className="text-[16px] font-bold text-ink">{copy.schoolTitle}</p>
      <p className="mt-0.5 text-[13px] text-sub">{copy.count(count)}</p>
      <label htmlFor="graduationSchool" className="mt-3 block text-[14px] font-semibold text-body">
        {copy.schoolLabel}
      </label>
      <input
        id="graduationSchool"
        name="graduationSchool"
        type="text"
        maxLength={GRADUATION_SCHOOL_MAX}
        placeholder={copy.schoolPlaceholder}
        className={`${inputClassName} mt-2`}
      />
    </div>
  );
}
