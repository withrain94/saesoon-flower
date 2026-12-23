import { productCategories } from "@/data/products";
import { useT } from "@/hooks/useLocale";
import type { ReservationDraft } from "@/lib/reservationDraft";
import { summarizeSelection } from "@/lib/selection";

/**
 * 첫 화면 맨 위 "작성하던 예약이 있어요" — [이어서 하기]·[새로 시작]
 * (2026-12-23 천안 새순 예약 사이트에서 가져온 장점 — 창을 닫았다가 다시 와도 처음부터 안 해도 됨)
 */
export default function DraftResumeCard({
  draft,
  onResume,
  onDiscard,
}: {
  draft: ReservationDraft;
  onResume: () => void;
  onDiscard: () => void;
}) {
  const t = useT();
  const summary = summarizeSelection(draft.selection, t);
  const counts = productCategories
    .filter((category) => summary.countByCategory[category.id] > 0)
    .map((category) => `${t.categories[category.id].name} ${summary.countByCategory[category.id]}`);
  const description = [...counts, summary.scheduleLabel].filter(Boolean).join(" · ");

  return (
    <div className="px-5 pt-5">
      <div role="status" className="rounded-2xl border border-brand bg-brand-tint px-4 py-4">
        <p className="text-[15px] font-bold text-ink">📝 {t.draft.title}</p>
        <p className="mt-0.5 text-[13px] text-sub">{t.draft.body}</p>
        <p className="mt-2 flex items-center justify-between gap-3 text-[14px] font-semibold text-ink">
          <span className="truncate">{description}</span>
          <span className="shrink-0 text-brand-dark">{t.format.price(summary.totalPrice)}</span>
        </p>
        <div className="mt-3 flex gap-2">
          <button
            type="button"
            onClick={onResume}
            className="flex-[3] rounded-xl bg-brand py-3 text-[15px] font-bold text-white transition hover:bg-brand-dark"
          >
            {t.draft.resume}
          </button>
          <button
            type="button"
            onClick={onDiscard}
            className="flex-[2] rounded-xl border border-line bg-white py-3 text-[15px] font-semibold text-body transition hover:bg-soft"
          >
            {t.draft.discard}
          </button>
        </div>
      </div>
    </div>
  );
}
