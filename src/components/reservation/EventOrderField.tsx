import type { SpecialEvent } from "@/data/events";
import { allSlots } from "@/data/reservationOptions";
import { useT } from "@/hooks/useLocale";
import { getEventCopy } from "@/lib/events";
import { formatTimeLabel } from "@/lib/time";

/**
 * 인재개발원 행사 날(승진식·장기과정 수료식)을 고르면 날짜 칸에서 바로 "○○ 꽃인가요?"를 물음.
 * 예 → 그날 정해진 시간(아침 8시) + 받는 분 칸에 무료 토퍼 / 아니요 → 평소 시간 (2026-12-15 사용자 요청:
 * 일반 손님이 행사 날을 고르면 8시만 보여 헤맴). 신청서에는 숨은 칸(forEvent)으로 같은 답이 들어감.
 */
export default function EventOrderField({
  event,
  value,
  onChange,
  showError = false,
}: {
  event: SpecialEvent;
  /** null = 아직 안 고름 */
  value: boolean | null;
  onChange: (value: boolean) => void;
  /** 답하지 않고 예약하기를 눌렀을 때 */
  showError?: boolean;
}) {
  const t = useT();
  const copy = getEventCopy(event, t);
  const options = [
    { answer: true, label: copy.forEventYes, sub: t.topper.forEventYesSub(formatTimeLabel(event.slots[0], t)) },
    {
      answer: false,
      label: t.topper.forEventNo,
      sub: t.topper.forEventNoSub(formatTimeLabel(allSlots[0], t), formatTimeLabel(allSlots[allSlots.length - 1], t)),
    },
  ];

  return (
    <fieldset>
      <legend className="text-[15px] font-bold text-ink">
        🎓 {t.topper.forEventQuestion(copy.title)} <span className="text-brand">*</span>
      </legend>
      <p className="mt-0.5 text-[13px] text-sub">{copy.forEventHint}</p>
      {showError && <p className="mt-1 text-[13px] font-bold text-danger">{t.dateTime.errorForEvent}</p>}

      <div className="mt-2 grid grid-cols-2 gap-2">
        {options.map((option) => {
          const active = value === option.answer;
          return (
            <label
              key={String(option.answer)}
              className={`cursor-pointer rounded-xl border px-2 py-3 text-center leading-snug transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand/40 ${
                active
                  ? "border-brand bg-brand text-white"
                  : `bg-white text-ink hover:border-brand ${showError ? "border-danger" : "border-field"}`
              }`}
            >
              <input
                type="radio"
                name="forEventChoice"
                checked={active}
                onChange={() => onChange(option.answer)}
                className="sr-only"
              />
              <span className="block text-[14px] font-bold">{option.label}</span>
              <span className={`mt-0.5 block text-[12px] ${active ? "text-white/90" : "text-sub"}`}>{option.sub}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
