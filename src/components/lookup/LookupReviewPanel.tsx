"use client";

import { useState, useTransition } from "react";
import ErrorText from "@/components/ui/ErrorText";
import { inputClassName } from "@/components/ui/Field";
import { useLookupT } from "@/hooks/useLookupT";
import { ratingStars, REVIEW_TEXT_MAX } from "@/lib/review";
import { submitReviewByCustomer } from "@/server/actions/lookup";
import type { CustomerReservationView } from "@/types/reservation";

/**
 * 예약 조회 화면 "후기 남기기" (2026-12-30 사용자 요청) — 전달 완료된 예약에만, 한 번.
 * 이미 썼으면 쓴 후기를 보여줌. 규칙은 lib/review, 저장은 server/actions/lookup의 submitReviewByCustomer
 */
export default function LookupReviewPanel({
  reservation,
  onChange,
}: {
  reservation: CustomerReservationView;
  onChange: (reservation: CustomerReservationView) => void;
}) {
  const l = useLookupT();
  const copy = l.review;
  const { request } = reservation;
  const [rating, setRating] = useState(0);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  if (reservation.status !== "delivered") return null;

  if (request.review) {
    return (
      <section className="rounded-2xl border border-line bg-soft px-4 py-4">
        <p className="text-[14px] font-bold text-ink">{copy.mine}</p>
        <p className="mt-1 text-[16px] tracking-wide text-brand-dark" aria-label={copy.star(request.review.rating)}>
          {ratingStars(request.review.rating)}
        </p>
        <p className="mt-1 whitespace-pre-line text-[14px] text-body">{request.review.text}</p>
      </section>
    );
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      try {
        const result = await submitReviewByCustomer({
          receipt: reservation.receiptNumber,
          name: request.ordererName,
          phone: request.ordererPhone,
          rating,
          text,
        });
        if (result.ok) {
          onChange(result.reservation);
          return;
        }
        const code = result.code;
        setError(
          code === "rating" || code === "tooShort" || code === "tooLong" || code === "notReviewable"
            ? copy.errors[code]
            : l.errors[code],
        );
      } catch {
        setError(l.errors.failed);
      }
    });
  }

  return (
    <section className="rounded-2xl border-2 border-brand bg-brand-tint px-4 py-4">
      <p className="text-[16px] font-bold text-ink">{copy.title}</p>
      <p className="mt-1 text-[13.5px] text-body">{copy.intro}</p>

      <p className="mt-3 text-[13.5px] font-bold text-ink">{copy.ratingLabel}</p>
      <div className="mt-1 flex gap-1" role="radiogroup" aria-label={copy.ratingLabel}>
        {[1, 2, 3, 4, 5].map((n) => (
          <button
            key={n}
            type="button"
            role="radio"
            aria-checked={rating === n}
            aria-label={copy.star(n)}
            onClick={() => setRating(n)}
            className={`text-[32px] leading-none transition ${n <= rating ? "text-brand-dark" : "text-line"}`}
          >
            ★
          </button>
        ))}
      </div>

      <label htmlFor="review-text" className="mt-3 block text-[13.5px] font-bold text-ink">
        {copy.textLabel}
      </label>
      <textarea
        id="review-text"
        value={text}
        maxLength={REVIEW_TEXT_MAX}
        rows={4}
        onChange={(event) => setText(event.target.value)}
        placeholder={copy.textPlaceholder}
        className={`${inputClassName} mt-1.5 h-auto py-2`}
      />
      <p className="mt-1 text-right text-[12px] text-sub">
        {text.length}/{REVIEW_TEXT_MAX}
      </p>
      <p className="text-[12.5px] text-sub">{copy.publicNote}</p>
      {error && <ErrorText>{error}</ErrorText>}
      <button
        type="button"
        onClick={submit}
        disabled={isPending}
        className="mt-3 h-12 w-full rounded-xl bg-brand text-[15px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-60"
      >
        {isPending ? copy.sending : copy.submit}
      </button>
    </section>
  );
}
