import { chocolates, MAX_CHOCOLATE_QUANTITY, type Chocolate } from "@/data/chocolates";
import { getEventOn } from "@/data/events";
import {
  allProducts,
  getCategory,
  productCategories,
  shownCategories,
  sortProductsByRank,
  storeOnlyItemNames,
  type Product,
  type ProductCategory,
  type ProductId,
} from "@/data/products";
import { MAX_QUANTITY } from "@/data/reservationOptions";
import { ko, type Messages } from "@/i18n/ko";
import { formatDateLabel } from "@/lib/date";
import { getEventCopy } from "@/lib/events";
import { describeMinPricePeriod, getBlockedByMinPrice, getMinPricePeriodOn } from "@/lib/minPrice";
import { getOutOfSalePeriod, getReceiptPauseNoticeText, monthDayOf } from "@/lib/salePeriod";
import { asksForEventOn, formatTimeLabel, isSlotBookable, slotAudienceOf, type Now } from "@/lib/time";
import type { ProductCategoryId, Selection, SelectionIssue } from "@/types/reservation";

export const emptySelection: Selection = { quantities: {}, chocolates: {}, date: null, time: null };

export type OrderItem = {
  product: Product;
  quantity: number;
};

/** 담은 초콜릿 한 종류 */
export type ChocolateItem = {
  chocolate: Chocolate;
  quantity: number;
};

export type SelectionSummary = {
  /** 담은 상품 (꽃다발 → 꽃바구니, 금액순) */
  items: OrderItem[];
  /** 담은 초콜릿 (화면 순서) */
  chocolateItems: ChocolateItem[];
  /** 종류별 담은 개수 — 탭 배지용 */
  countByCategory: Record<ProductCategoryId, number>;
  /** "9. 16(수) · 오후 3:00" (선택된 부분만, 없으면 ""). 특별한 날이면 뒤에 "· 제8기 승진식" */
  scheduleLabel: string;
  /** 꽃 상품 개수 (초콜릿 제외) */
  totalQuantity: number;
  /** 꽃 상품 + 초콜릿 금액 */
  totalPrice: number;
  /** 초콜릿 금액만 */
  chocolatePrice: number;
};

/** 0 ~ MAX_QUANTITY 범위의 정수로 보정 */
export function clampQuantity(quantity: number) {
  return Math.min(MAX_QUANTITY, Math.max(0, Math.floor(quantity)));
}

/** 수량을 바꾼 새 quantities (0이면 항목 제거) */
export function withQuantity(quantities: Selection["quantities"], productId: string, quantity: number) {
  const next = { ...quantities };
  const clamped = clampQuantity(quantity);
  if (clamped === 0) delete next[productId];
  else next[productId] = clamped;
  return next;
}

/** 수량을 바꾼 새 초콜릿 목록 (0이면 항목 제거) */
export function withChocolateQuantity(
  current: Selection["chocolates"],
  chocolateId: string,
  quantity: number,
) {
  const next = { ...current };
  const clamped = Math.min(MAX_CHOCOLATE_QUANTITY, Math.max(0, Math.floor(quantity)));
  if (clamped === 0) delete next[chocolateId];
  else next[chocolateId] = clamped;
  return next;
}

/** 수량이 1개 이상인 초콜릿 (화면 순서) */
export function getChocolateItems(selection: Selection): ChocolateItem[] {
  return chocolates
    .map((chocolate) => ({ chocolate: chocolate as Chocolate, quantity: selection.chocolates?.[chocolate.id] ?? 0 }))
    .filter((item) => item.quantity > 0);
}

/** 초콜릿·인형을 하나라도 담았는지 — 쇼핑백만 담은 건 세지 않음 ("초콜릿·인형도 함께?" 창을 띄울지) */
export function hasChocolate(selection: Selection) {
  return getChocolateItems(selection).some((item) => item.chocolate.kind !== "bag");
}

/** 초콜릿 이름 (언어별) — "해피히포 1개" */
export function getChocolateName(chocolate: Chocolate, t: Messages = ko) {
  return t.chocolate.items[chocolate.id].name;
}

/** 수량이 1개 이상인 상품 */
export function getOrderItems(selection: Selection): OrderItem[] {
  return allProducts
    .map((product) => ({ product, quantity: selection.quantities[product.id] ?? 0 }))
    .filter((item) => item.quantity > 0);
}

/** 신청서에 "원하는 색감" 칸이 필요한지 — 아무것도 안 담았거나, 색감을 고르는 상품이 있을 때 */
export function needsColorChoice(items: OrderItem[]) {
  return items.length === 0 || items.some((item) => getCategory(item.product.category).colorChoice);
}

/** "꽃다발·꽃바구니·호접난" — 안내 문구용 (종류 이름을 직접 나열하지 않기) */
export function getCategoryNames(t: Messages = ko) {
  return shownCategories.map((category) => t.categories[category.id].name).join(t.format.listSeparator);
}

/** 상품 제목·설명 문구 (언어별). id는 products.ts에서 만든 값이라 항상 언어 파일에 있음 */
export function getProductCopy(product: Product, t: Messages = ko) {
  return t.products[product.id as ProductId];
}

/** "꽃다발 6만원" (언어별). 금액이 같은 상품이 여러 개인 종류는 상품 이름으로 — "치이카와 꽃다발 8만원" */
export function getItemName(product: Product, t: Messages = ko) {
  const name = getProductCopy(product, t).name ?? t.categories[product.category].name;
  return t.format.itemName(name, t.format.priceShort(product.price));
}

/** 저장된 예약 한 줄(상품 id·종류·금액)의 이름 — 지금 상품 목록에 없으면 "종류 금액" */
export function getSavedItemName(
  item: { productId: string; category: ProductCategoryId; price: number },
  t: Messages = ko,
) {
  const product = allProducts.find((candidate) => candidate.id === item.productId);
  if (product) return t.format.itemName(getProductCopy(product, t).name ?? t.categories[item.category].name, t.format.priceShort(item.price));
  return t.format.itemName(storeOnlyItemNames[item.productId] ?? t.categories[item.category].name, t.format.priceShort(item.price));
}

/** 저장된 상품의 이름만 (금액 없이) — "꽃다발" · "치이카와 꽃다발" · "난 화분". 기사님 화면처럼 가격을 보이면 안 되는 곳용 (2026-12-29 사용자 요청) */
export function getSavedItemKindName(item: { productId: string; category: ProductCategoryId }, t: Messages = ko) {
  const product = allProducts.find((candidate) => candidate.id === item.productId);
  if (product) return getProductCopy(product, t).name ?? t.categories[item.category].name;
  return storeOnlyItemNames[item.productId] ?? t.categories[item.category].name;
}

/** 목록 위 한 줄 안내 — 문구가 따로 없으면 인기 순위대로 "인기 금액: 6만원 · 10만원 … 순" */
export function getPopularNote(category: ProductCategory, t: Messages = ko) {
  const note = t.categories[category.id].popularNote;
  if (note) return note;
  const labels = sortProductsByRank(category.products)
    .filter((product) => product.rank !== undefined)
    .map((product) => t.format.priceShort(product.price));
  return labels.length > 0 ? t.productSection.popular(labels.join(" · ")) : "";
}

/** 선택한 날짜·시간이 지금 기준으로 예약 가능한지 (now가 없으면 검사 생략) */
export function isScheduleBookable(selection: Selection, now: Now | null, forEvent: boolean | null = null) {
  if (now === null || selection.date === null || selection.time === null) return true;
  return isSlotBookable(selection.time, selection.date, now, slotAudienceOf(forEvent));
}

/** 담은 상품 중 고른 날짜(졸업시즌 등)에 안 되는 것이 있으면 안내 문구, 없으면 null */
export function getMinPriceConflict(selection: Selection, t: Messages = ko): string | null {
  const period = selection.date ? getMinPricePeriodOn(selection.date) : undefined;
  if (!period) return null;
  const { items, totalQuantity, totalPrice } = summarizeSelection(selection, t);
  const blocked = getBlockedByMinPrice(
    items.map(({ product }) => product),
    selection.date,
    totalQuantity,
    totalPrice,
  );
  if (blocked.length === 0) return null;
  return t.minPrice.conflict(
    describeMinPricePeriod(period, t),
    t.format.price(period.minPrice),
    blocked.map((product) => getItemName(product, t)).join(", "),
    period.minFlowerCount,
  );
}

/** 담은 기간 한정 상품(크리스마스 식물트리 등)을 고른 날짜에 받을 수 없으면 안내 문구, 아니면 null */
export function getSalePeriodConflict(selection: Selection, t: Messages = ko): string | null {
  const products = getOrderItems(selection).map((item) => item.product);
  for (const product of products) {
    const pauseText = getReceiptPauseNoticeText(product.category, selection.date, t);
    if (pauseText) return pauseText;
  }
  const blocked = getOutOfSalePeriod(products, selection.date);
  const lastDate = blocked[0] ? getCategory(blocked[0].category).lastDate : undefined;
  if (!lastDate) return null;
  return t.salePeriod.conflict(blocked.map((product) => getItemName(product, t)).join(", "), ...monthDayOf(lastDate));
}

/** 가장 먼저 채워야 할 항목. 모두 선택됐으면 null — forEvent: 인재개발원 행사 날 "행사 꽃인가요?" 답 */
export function getSelectionIssue(
  selection: Selection,
  now: Now | null,
  forEvent: boolean | null = null,
): SelectionIssue | null {
  if (getOrderItems(selection).length === 0) return "items";
  if (selection.date === null) return "date";
  if (getMinPriceConflict(selection) !== null) return "price";
  if (getSalePeriodConflict(selection) !== null) return "period";
  if (asksForEventOn(selection.date) && forEvent === null) return "forEvent";
  if (selection.time === null || !isScheduleBookable(selection, now, forEvent)) return "time";
  return null;
}

export function summarizeSelection(selection: Selection, t: Messages = ko): SelectionSummary {
  const items = getOrderItems(selection);
  const chocolateItems = getChocolateItems(selection);
  const event = selection.date ? getEventOn(selection.date) : undefined;
  const chocolatePrice = chocolateItems.reduce(
    (sum, item) => sum + item.chocolate.price * item.quantity,
    0,
  );

  const countByCategory = Object.fromEntries(
    productCategories.map((category) => [
      category.id,
      items
        .filter((item) => item.product.category === category.id)
        .reduce((sum, item) => sum + item.quantity, 0),
    ]),
  ) as Record<ProductCategoryId, number>;

  return {
    items,
    chocolateItems,
    countByCategory,
    scheduleLabel: [
      selection.date && formatDateLabel(selection.date, t),
      selection.time && formatTimeLabel(selection.time, t),
      event && getEventCopy(event, t).shortTitle,
    ]
      .filter(Boolean)
      .join(" · "),
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    totalPrice: items.reduce((sum, item) => sum + item.product.price * item.quantity, 0) + chocolatePrice,
    chocolatePrice,
  };
}
