import Image from "next/image";
import QuantityStepper from "@/components/ui/QuantityStepper";
import {
  chocolateChoices,
  dollChoices,
  MAX_CHOCOLATE_QUANTITY,
  type Chocolate,
  type ChocolateId,
} from "@/data/chocolates";
import { useT } from "@/hooks/useLocale";
import { usePhotos } from "@/hooks/usePhotos";
import { chocolateSlot } from "@/lib/sitePhotos";

/**
 * 신청서 "🍫 초콜릿·인형 추가" — 꽃과 함께 보낼 초콜릿(2026-10-12)·치이카와 인형(2026-11-17)을 수량으로 고른다.
 * 받는 분·메시지 칸은 없고, 고른 금액은 합계에 바로 더해진다.
 */
export default function ChocolateField({
  quantities,
  onChange,
  withHeading = true,
  withDolls = false,
  dollsFirst = false,
}: {
  /** 초콜릿·인형 id → 수량 */
  quantities: Record<string, number>;
  onChange: (chocolateId: string, quantity: number) => void;
  /** 물어보는 창 안에서는 제목을 창이 이미 보여주므로 끔 */
  withHeading?: boolean;
  /** 인형 단품도 보여줄지 */
  withDolls?: boolean;
  /** 인형을 초콜릿보다 위에 ("초콜릿·인형도 함께?" 창 — 인형이 잘 보이게, 2026-11-17 사용자 요청) */
  dollsFirst?: boolean;
}) {
  const t = useT();
  const dolls = withDolls && (
    <>
      <p className={`${dollsFirst ? "" : "mt-4 "}text-[14px] font-bold text-ink`}>
        <span aria-hidden="true">🧸 </span>
        {t.chocolate.dollHeading}
      </p>
      <AddOnList items={dollChoices} quantities={quantities} onChange={onChange} />
    </>
  );

  if (dollsFirst) {
    return (
      <div>
        {dolls}
        <p className="mt-4 text-[14px] font-bold text-ink">
          <span aria-hidden="true">🍫 </span>
          {t.chocolate.chocolateHeading}
        </p>
        <AddOnList items={chocolateChoices} quantities={quantities} onChange={onChange} />
      </div>
    );
  }

  return (
    <div>
      {withHeading && (
        <>
          <p className="text-[15px] font-bold text-ink">
            <span aria-hidden="true">🍫 </span>
            {t.chocolate.title} <span className="text-[13px] font-normal text-sub">({t.common.optional})</span>
          </p>
          <p className="mt-0.5 text-[13px] text-sub">{t.chocolate.description}</p>
        </>
      )}

      <AddOnList items={chocolateChoices} quantities={quantities} onChange={onChange} />

      {dolls}
    </div>
  );
}

function AddOnList({
  items,
  quantities,
  onChange,
}: {
  items: readonly Chocolate[];
  quantities: Record<string, number>;
  onChange: (chocolateId: string, quantity: number) => void;
}) {
  const t = useT();
  const photos = usePhotos();

  return (
    <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line bg-white">
      {items.map((chocolate) => {
        const quantity = quantities[chocolate.id] ?? 0;
        const copy = t.chocolate.items[chocolate.id as ChocolateId];
        return (
          <li
            key={chocolate.id}
            className={`flex items-center gap-3 px-3 py-3 transition-colors ${quantity > 0 ? "bg-brand-tint" : ""}`}
          >
            <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-soft">
              <Image
                src={photos(chocolateSlot(chocolate.id)).images[0]}
                alt={t.chocolate.photoAlt(copy.name)}
                fill
                sizes="64px"
                className="object-cover"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-[14.5px] font-bold leading-snug text-ink">{copy.name}</p>
              {copy.note && <p className="mt-0.5 text-[12.5px] leading-snug text-sub">{copy.note}</p>}
              {/* 휴대폰에서 이름이 한 글자씩 줄바꿈되지 않게 금액·수량은 글 아래 한 줄로 (2026-12-23) */}
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <p className="text-[14px] font-bold text-ink">{t.format.price(chocolate.price)}</p>
                <QuantityStepper
                  value={quantity}
                  max={MAX_CHOCOLATE_QUANTITY}
                  label={copy.name}
                  onChange={(next) => onChange(chocolate.id, next)}
                />
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
