import Image from "next/image";
import QuantityStepper from "@/components/ui/QuantityStepper";
import { getCategory, type Product } from "@/data/products";
import { MAX_QUANTITY } from "@/data/reservationOptions";
import { useT } from "@/hooks/useLocale";
import { usePhotos } from "@/hooks/usePhotos";
import { getItemName, getProductCopy } from "@/lib/selection";
import { productSlot } from "@/lib/sitePhotos";
import ProductPhotos from "./ProductPhotos";

/** 👑 BEST는 꽉 찬 진한 색, 👍 추천은 흰 바탕 테두리 — 둘 다 같은 크기 */
const highlightClass = {
  best: "inline-block rounded-full bg-brand-dark px-2.5 py-0.5 text-[12px] font-extrabold text-white",
  pick: "inline-block rounded-full border border-brand bg-white px-2.5 py-0.5 text-[12px] font-bold text-brand-dark",
} as const;

/** 딱지 — 무료배송은 빨간색, 부담 없는 선물은 연한 분홍 */
const stickerClass = {
  freeDelivery: "inline-block rounded-full bg-danger px-2.5 py-0.5 text-[12px] font-extrabold text-white",
  easyGift: "inline-block rounded-full border border-panel-line bg-brand-tint px-2.5 py-0.5 text-[12px] font-bold text-brand-dark",
} as const;

export default function ProductOption({
  product,
  quantity,
  onQuantityChange,
  photosOpen,
  onTogglePhotos,
  featured = false,
  priceNotice = null,
  badge,
}: {
  product: Product;
  quantity: number;
  onQuantityChange: (quantity: number) => void;
  photosOpen: boolean;
  onTogglePhotos: () => void;
  /** 사진을 위에서 이미 크게 보여준 상품 — 옆 작은 사진·사진 펼치기 없이 설명·수량만 */
  featured?: boolean;
  /** 졸업시즌 등 최소 금액 안내 — blocked(고른 날짜에 안 됨)면 수량을 늘릴 수 없음 */
  priceNotice?: { kind: "blocked" | "upcoming"; text: string } | null;
  /** 제목 위 작은 표시 (예: "🎓 졸업 추천") */
  badge?: string;
}) {
  const t = useT();
  const selected = quantity > 0;
  const blocked = priceNotice?.kind === "blocked";
  const copy = getProductCopy(product, t);
  const itemName = getItemName(product, t);
  const { images, cover } = usePhotos()(productSlot(product.id));
  const tall = getCategory(product.category).tallPhotos;

  return (
    <li className={`-mx-5 px-5 py-5 transition-colors ${selected ? "bg-brand-tint" : ""}`}>
      <div className="flex gap-4">
        <div className="min-w-0 flex-1">
          {(badge || product.highlight || product.sticker) && (
            <div className="mb-1.5 flex flex-wrap gap-1.5">
              {badge && (
                <span className="inline-block rounded-full bg-brand px-2.5 py-0.5 text-[12px] font-bold text-white">
                  {badge}
                </span>
              )}
              {product.highlight && (
                <span className={highlightClass[product.highlight]}>{t.productOption.highlight[product.highlight]}</span>
              )}
              {product.sticker && (
                <span className={stickerClass[product.sticker]}>{t.productOption.sticker[product.sticker]}</span>
              )}
            </div>
          )}
          <h3 className="text-[17px] font-bold leading-snug text-ink">{copy.title}</h3>
          <ul className="mt-2 space-y-0.5 text-[13.5px] leading-relaxed text-sub">
            {copy.points.map((point) => (
              <li key={point}>- {point}</li>
            ))}
          </ul>
        </div>

        {!featured && (
          <button
            type="button"
            onClick={onTogglePhotos}
            aria-expanded={photosOpen}
            aria-label={t.productOption.photoToggle(itemName, photosOpen)}
            className={`relative ${tall ? "h-[160px]" : "h-[124px]"} w-[120px] shrink-0 overflow-hidden rounded-xl bg-soft`}
          >
            <Image
              src={images[cover]}
              alt={t.productOption.coverAlt(itemName)}
              fill
              sizes="120px"
              className="object-cover"
            />
            {product.highlight && !product.soldOut && (
              <span className={`absolute left-1.5 top-1.5 ${highlightClass[product.highlight]} shadow-sm`}>
                {t.productOption.highlight[product.highlight]}
              </span>
            )}
            {product.soldOut && (
              <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-[16px] font-extrabold text-white">
                {t.salePeriod.soldOutBadge}
              </span>
            )}
            <span className="absolute bottom-1.5 right-1.5 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-medium text-white">
              {photosOpen ? t.common.close : t.productOption.photoCount(images.length)}
            </span>
          </button>
        )}
      </div>

      <div className="mt-3 flex items-center justify-between gap-4">
        <p className="text-[17px] font-bold text-ink">{t.format.price(product.price)}</p>
        <QuantityStepper
          value={quantity}
          max={blocked ? quantity : MAX_QUANTITY}
          label={itemName}
          onChange={onQuantityChange}
        />
      </div>
      {/* 담은 금액 — 담기 전 "0원"은 자리만 차지해서 뺌 */}
      {selected && (
        <p className="mt-2 text-right text-[15px] font-bold text-brand-dark">{t.format.price(product.price * quantity)}</p>
      )}
      {priceNotice && (
        <p className={`mt-1 text-[12.5px] leading-snug ${blocked ? "font-semibold text-danger" : "text-sub"}`}>
          {blocked ? "⚠️ " : "🎓 "}
          {priceNotice.text}
        </p>
      )}

      {!featured && photosOpen && <ProductPhotos product={product} itemName={itemName} />}
    </li>
  );
}
