import { chocolates } from "@/data/chocolates";
import { getEventOn } from "@/data/events";
import { storeProducts } from "@/data/products";
import { messageOptionsByCategory } from "@/data/reservationOptions";
import { describeDeliveryName, formatAdminItemName } from "@/lib/adminFormat";
import { getPaypalAmount } from "@/lib/payment";
import type { ChocolateOrder, ReservationDelivery, ReservationItem, ReservationRequest } from "@/types/reservation";
import { ko } from "@/i18n/ko";

/**
 * 관리자 예약 상세 "상품·금액 고치기" 규칙 (2026-12-02 사용자 요청).
 * 꽃 상품 1개(= 받는 분 카드 1장)마다 상품·금액을 바꾸거나 빼고 더하며, 초콜릿·인형·쇼핑백은 수량만.
 * 바꾼 상품의 받는 분·메시지·토퍼는 그대로 두고(종류가 바뀌어 그 메시지 방식이 없으면 "없음"), 합계·PayPal 금액은 다시 계산.
 * 같은 상품은 금액이 같아야 함 (예약 내용 items가 상품마다 한 줄이라서)
 */

export type ProductEditInput = {
  /** 꽃 상품 1개씩. from = 기존 deliveries 순번(새로 더하면 null) */
  units: { from: number | null; productId: string; price: number }[];
  /** 초콜릿·인형·쇼핑백 id → 수량 (0이면 뺌) */
  addOns: Record<string, number>;
};

export type ProductEditError = "noUnits" | "unknownProduct" | "price" | "samePrice" | "quantity" | "unchanged" | "invalid";

export const productEditErrorText: Record<ProductEditError, string> = {
  noUnits: "꽃 상품이 하나는 있어야 해요. 예약을 없애려면 상태를 '취소'로 바꿔 주세요.",
  unknownProduct: "없는 상품이 있어요. 새로고침 후 다시 해 주세요.",
  price: "금액을 다시 확인해 주세요 (0원 ~ 1,000만원).",
  samePrice: "같은 상품은 금액이 같아야 해요. 금액을 맞추거나 다른 상품으로 골라 주세요.",
  quantity: "수량을 다시 확인해 주세요 (0 ~ 99개).",
  unchanged: "바뀐 내용이 없어요.",
  invalid: "잘못된 요청이에요. 새로고침 후 다시 해 주세요.",
};

const MAX_PRICE = 10_000_000;

/** 새로 더한 상품의 빈 받는 분·메시지 칸 */
function emptyDelivery(): Omit<ReservationDelivery, "productId" | "category" | "price" | "unitNo"> {
  return {
    recipientName: "",
    recipientPhone: "",
    recipientAddress: "",
    topperSender: "",
    topperCourse: "",
    messageType: "none",
    memo: "",
    ribbonLeft: "",
    ribbonRight: "",
    blackboard: "",
    blackboardPreset: "",
  };
}

export function applyProductEdit(
  request: ReservationRequest,
  input: unknown,
): { ok: true; request: ReservationRequest } | { ok: false; code: ProductEditError } {
  const raw = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  if (!Array.isArray(raw.units)) return { ok: false, code: "invalid" };
  if (raw.units.length === 0) return { ok: false, code: "noUnits" };

  const unitCount = new Map<string, number>();
  const priceOf = new Map<string, number>();
  const deliveries: ReservationDelivery[] = [];
  for (const value of raw.units as unknown[]) {
    const unit = (typeof value === "object" && value !== null ? value : {}) as Record<string, unknown>;
    const product = storeProducts.find((candidate) => candidate.id === unit.productId);
    if (!product) return { ok: false, code: "unknownProduct" };
    const price = Number(unit.price);
    if (!Number.isInteger(price) || price < 0 || price > MAX_PRICE) return { ok: false, code: "price" };
    if (priceOf.has(product.id) && priceOf.get(product.id) !== price) return { ok: false, code: "samePrice" };
    priceOf.set(product.id, price);

    const from = typeof unit.from === "number" ? request.deliveries[unit.from] : undefined;
    if (unit.from !== null && unit.from !== undefined && !from) return { ok: false, code: "invalid" };
    const base = from ?? emptyDelivery();
    const unitNo = (unitCount.get(product.id) ?? 0) + 1;
    unitCount.set(product.id, unitNo);
    // 종류가 바뀌어 그 메시지 방식을 못 쓰면 그 종류 기본 방식(대개 "없음")으로, 문구는 비움
    const messageTypes = messageOptionsByCategory[product.category];
    const keepsMessage = messageTypes.includes(base.messageType);
    const event = getEventOn(request.date);
    const topper = Boolean(event && request.forEvent && event.topperCategories.includes(product.category));
    deliveries.push({
      ...base,
      ...(keepsMessage
        ? {}
        : { messageType: messageTypes[0], memo: "", ribbonLeft: "", ribbonRight: "", blackboard: "", blackboardPreset: "" }),
      topperSender: topper ? base.topperSender : "",
      topperCourse: topper && event?.topperAsksCourse ? base.topperCourse : "",
      productId: product.id,
      category: product.category,
      price,
      unitNo,
    });
  }

  const items: ReservationItem[] = [...unitCount].map(([productId, quantity]) => {
    const product = storeProducts.find((candidate) => candidate.id === productId)!;
    return { productId, category: product.category, price: priceOf.get(productId)!, quantity };
  });

  const rawAddOns = (typeof raw.addOns === "object" && raw.addOns !== null ? raw.addOns : {}) as Record<string, unknown>;
  const addOns: ChocolateOrder[] = [];
  for (const [chocolateId, value] of Object.entries(rawAddOns)) {
    const quantity = Number(value);
    if (!Number.isInteger(quantity) || quantity < 0 || quantity > 99) return { ok: false, code: "quantity" };
    if (quantity === 0) continue;
    const known = chocolates.find((chocolate) => chocolate.id === chocolateId);
    const old = request.chocolates?.find((chocolate) => chocolate.chocolateId === chocolateId);
    if (!known && !old) return { ok: false, code: "unknownProduct" };
    // 예전에 담은 옵션은 그때 금액 그대로 (금액이 바뀌었어도)
    addOns.push({ chocolateId, price: old?.price ?? known!.price, quantity });
  }

  const totalPrice =
    items.reduce((sum, item) => sum + item.price * item.quantity, 0) +
    addOns.reduce((sum, addOn) => sum + addOn.price * addOn.quantity, 0) +
    (request.deliveryQuote?.fee ?? 0);
  const hasOrchid = items.some((item) => item.category === "orchid");
  const orchidDelivery = hasOrchid
    ? (request.orchidDelivery ?? {
        method: request.receiveMethod === "delivery" ? ("restaurant" as const) : ("pickup" as const),
        restaurant: "",
        reservationName: "",
      })
    : null;

  const next: ReservationRequest = {
    ...request,
    items,
    deliveries,
    chocolates: addOns,
    totalQuantity: deliveries.length,
    totalPrice,
    paypalAmount: request.paymentMethod === "paypal" ? getPaypalAmount(totalPrice) : request.paypalAmount,
    orchidDelivery,
  };
  if (describeProductChanges(request, next).length === 0) return { ok: false, code: "unchanged" };
  return { ok: true, request: next };
}

const addOnName = (id: string) => ko.chocolate.items[id as keyof typeof ko.chocolate.items]?.name ?? id;

/** 바뀐 내용 (관리자 화면 안내·기록용, 한국어) — 상품 목록·옵션·합계 */
export function describeProductChanges(before: ReservationRequest, after: ReservationRequest) {
  const summary = (request: ReservationRequest) => [
    ...request.deliveries.map((delivery) => `${describeDeliveryName(request, delivery)}|${delivery.price}`),
    ...(request.chocolates ?? []).map((addOn) => `${addOnName(addOn.chocolateId)} ×${addOn.quantity}`),
  ];
  const lines: string[] = [];
  const a = summary(before).join(", ");
  const b = summary(after).join(", ");
  if (a !== b) {
    const names = (request: ReservationRequest) =>
      [
        ...request.items.map((item) => `${formatAdminItemName(item)}${item.quantity > 1 ? ` ×${item.quantity}` : ""}`),
        ...(request.chocolates ?? []).map((addOn) => `${addOnName(addOn.chocolateId)} ×${addOn.quantity}`),
      ].join(", ");
    lines.push(`상품: ${names(before)} → ${names(after)}`);
  }
  if (before.totalPrice !== after.totalPrice) {
    lines.push(`합계: ${ko.format.price(before.totalPrice)} → ${ko.format.price(after.totalPrice)}`);
  }
  return lines;
}
