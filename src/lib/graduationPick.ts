import { allProducts, graduationPick, type Product } from "@/data/products";
import type { Now } from "@/lib/time";
import type { ProductCategoryId } from "@/types/reservation";

/**
 * 졸업 추천 상품 — 기간(한국 날짜) 안이고 그 탭이 대상이면 목록 맨 위에 "🎓 졸업 추천"으로 보여줄 상품.
 * 아니면 null (그 상품은 원래 종류 탭의 원래 자리에만 보임).
 */
export function getGraduationPick(categoryId: ProductCategoryId, now: Now | null): Product | null {
  if (now === null) return null;
  if (now.dateKey < graduationPick.start || now.dateKey > graduationPick.end) return null;
  if (!(graduationPick.categories as readonly ProductCategoryId[]).includes(categoryId)) return null;
  return allProducts.find((product) => product.id === graduationPick.productId) ?? null;
}
