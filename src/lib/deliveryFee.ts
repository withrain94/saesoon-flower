import { deliveryFreeRules, orchidRestaurants } from "@/data/reservationOptions";
import { getPaypalAmount } from "@/lib/payment";
import type { ReservationRequest } from "@/types/reservation";

/**
 * 배송비 확인 (2026-12-29 사용자 요청) — 무료배송 기준보다 적은 배송 예약은 매장이 따로 배송비를 안내하고,
 * 손님이 배송비를 보내면 관리자 상세에서 "배송비 입금 확인"을 체크한다. 목록에서도 바로 보이게.
 * 저장은 request.deliveryFee (SQL 없음).
 */

/** 이 금액 이상이면 어느 지역이든 무료배송 → 따로 체크하지 않아도 "무료배송"으로 끝난 것으로 봄 (사용자: "10만원 이상은 어차피 무료니까 완료") */
export const ALWAYS_FREE_DELIVERY_PRICE = Math.max(...deliveryFreeRules.map((rule) => rule.minPrice));

export type DeliveryFeeState =
  /** 배송비를 아직 확인 안 함 (안내 전이거나 입금 전) */
  | "unpaid"
  /** 배송비 입금 확인 */
  | "paid"
  /** 매장이 "무료배송"으로 표시 (지역 기준 충족 등) */
  | "free"
  /** 10만원 이상 / 호접난 식당 배송만 — 자동으로 무료 */
  | "autoFree"
  /** 카카오퀵 배송비를 신청 때 결제 금액에 넣음 (2026-12-29) — 예약 결제가 되면 끝 */
  | "included";

type FeeRequest = Pick<
  ReservationRequest,
  "receiveMethod" | "totalPrice" | "items" | "orchidDelivery" | "deliveryFee" | "time" | "forEvent" | "deliveries"
> &
  Partial<Pick<ReservationRequest, "deliveryQuote">>;

/**
 * 저녁 6시 ~ 아침 8시 배송 — 무료배송 기준과 관계없이 할증이 붙을 수 있음 (2026-12-29 사용자 요청, 붙으면 매장이 문자 안내).
 * 18시 예약부터 아침 8시 예약까지 (2026-12-29 사용자 확인 "18시부터 8시까지"). 기관·학교 배송은 제외 → isNightSurcharge
 */
export function isNightDelivery(time: string) {
  const hour = Number(time.split(":")[0]);
  return Number.isFinite(hour) && (hour >= 18 || hour <= 8);
}

/**
 * 기관·학교 배송지인지 (2026-12-29 사용자 요청 — 인재개발원·농촌진흥청 같은 기관·학교는 저녁·새벽 할증 제외).
 * 주소 글자에 아래 낱말이 있으면 기관·학교로 봄 (주소 찾기로 고르면 건물 이름이 괄호 안에 들어감)
 */
export const INSTITUTION_KEYWORDS = [
  "인재개발원",
  "진흥청",
  "과학원",
  "연구원",
  "연구소",
  "학교",
  "대학",
  "교육청",
  "도청",
  "시청",
  "군청",
  "구청",
  "공사",
  "공단",
  "법원",
  "검찰",
  "경찰",
  "세무서",
];

export function isInstitutionAddress(address: string) {
  const text = address.replace(/\s/g, "");
  return INSTITUTION_KEYWORDS.some((word) => text.includes(word));
}

/** 이 배송 예약에 저녁·새벽 할증이 붙을 수 있는지 — 인재개발원 행사 꽃이거나 배송지가 전부 기관·학교면 아님 */
export function isNightSurcharge(request: Pick<ReservationRequest, "time" | "forEvent" | "deliveries">) {
  if (!isNightDelivery(request.time)) return false;
  if (request.forEvent) return false;
  const addresses = request.deliveries.map((delivery) => delivery.recipientAddress.trim()).filter(Boolean);
  return !(addresses.length > 0 && addresses.every(isInstitutionAddress));
}

/** 배송 예약의 배송비 상태 — 픽업이면 null */
export function getDeliveryFeeState(request: FeeRequest): DeliveryFeeState | null {
  if (request.receiveMethod !== "delivery") return null;
  if (request.deliveryFee?.paidAt) return "paid";
  if (request.deliveryFee?.freeAt) return "free";
  if (request.deliveryQuote) return request.deliveryQuote.fee > 0 ? "included" : "autoFree";
  // 저녁·새벽 배송은 할증이 붙을 수 있어 자동으로 끝내지 않음 — 매장이 체크
  if (isNightSurcharge(request)) return "unpaid";
  if (request.totalPrice >= ALWAYS_FREE_DELIVERY_PRICE) return "autoFree";
  // 배송할 꽃이 호접난뿐이고 목록 식당(호남각·궁·고궁담)으로 보내면 — 전주 상견례 식당 무료배송 ("기타"로 적은 곳은 매장이 확인)
  const onlyOrchid = request.items.every((item) => item.category === "orchid");
  const listedRestaurant = (orchidRestaurants as readonly string[]).includes(request.orchidDelivery?.restaurant ?? "");
  if (onlyOrchid && request.orchidDelivery?.method === "restaurant" && listedRestaurant) return "autoFree";
  return "unpaid";
}

/** 목록·상세에 쓰는 짧은 글 */
export const deliveryFeeLabels: Record<DeliveryFeeState, string> = {
  unpaid: "🚚 배송비 확인 전",
  paid: "🚚 배송비 입금 확인",
  free: "🚚 무료배송",
  autoFree: "🚚 무료배송",
  included: "🚚 배송비 결제에 포함",
};

/** 손님 화면 — 담은 금액으로 무료배송 기준마다 되는지, 안 되면 얼마 더 */
export function describeFreeRules(totalPrice: number) {
  return deliveryFreeRules.map((rule) => ({
    id: rule.id,
    minPrice: rule.minPrice,
    met: totalPrice >= rule.minPrice,
    shortBy: Math.max(0, rule.minPrice - totalPrice),
  }));
}

/**
 * 배송 → 매장 픽업으로 바꾸기 (관리자 상세 버튼, 2026-12-29 사용자 요청 — 무료배송 미달 손님이 배송비 안내를 받고 픽업으로 바꾸는 일이 많음).
 * 배송지·호접난 식당은 비우고(픽업 예약 모양과 같게), 예전 배송지는 매장 메모 맨 위 한 줄로 남김. 배송비 확인 기록도 지움
 */
export function toPickupRequest(request: ReservationRequest, now: Date): { request: ReservationRequest; memoLine: string } | null {
  if (request.receiveMethod !== "delivery") return null;
  const addresses = [...new Set(request.deliveries.map((delivery) => delivery.recipientAddress.trim()).filter(Boolean))];
  const orchid = request.orchidDelivery;
  const restaurant = orchid?.method === "restaurant" ? [orchid.restaurant, orchid.reservationName].filter(Boolean).join(" · ") : "";
  const before = [...addresses, ...(restaurant ? [`호접난 식당 ${restaurant}`] : [])].join(" / ");
  const stamp = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    month: "numeric",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(now);
  const next: ReservationRequest = {
    ...request,
    receiveMethod: "pickup",
    deliveries: request.deliveries.map((delivery) => ({ ...delivery, recipientAddress: "" })),
    orchidDelivery: orchid ? { method: "pickup", restaurant: "", reservationName: "" } : null,
  };
  delete next.deliveryFee;
  // 카카오퀵 배송비를 결제에 넣었던 예약이면 합계에서 뺌 — 이미 받았으면 매장이 그만큼 환불
  const quickFee = request.deliveryQuote?.fee ?? 0;
  delete next.deliveryQuote;
  if (quickFee > 0) {
    next.totalPrice = request.totalPrice - quickFee;
    if (request.paymentMethod === "paypal") next.paypalAmount = getPaypalAmount(next.totalPrice);
  }
  const feeNote = quickFee > 0 ? ` · 배송비 ${quickFee.toLocaleString("ko-KR")}원 합계에서 뺌(이미 받았으면 환불)` : "";
  return {
    request: next,
    memoLine: `🏪 배송 → 매장 픽업으로 변경 (${stamp})${before ? ` · 예전 배송지: ${before}` : ""}${feeNote}`,
  };
}
