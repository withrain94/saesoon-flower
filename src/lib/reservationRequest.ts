import {
  cardKinds,
  cardPayerTypes,
  cashReceiptOptions,
  COLOR_OTHER,
  colorOptionIds,
  documentOptions,
  orchidRestaurants,
  paymentMethodOptions,
  receiveMethods,
  RESTAURANT_OTHER,
} from "@/data/reservationOptions";
import { isGraduationTopperDate } from "@/lib/graduationTopper";
import { getPaypalAmount } from "@/lib/payment";
import { getChocolateItems, getOrderItems, needsColorChoice } from "@/lib/selection";
import { fullRecipientAddress, getBlackboardText, needsDeliveryAddress, type ResolvedUnit } from "@/lib/units";
import type { Locale } from "@/types/i18n";
import type {
  BusinessDocumentType,
  CardPayerType,
  CashReceiptType,
  OrchidDelivery,
  PaymentMethod,
  ReceiveMethod,
  ReservationDelivery,
  ReservationFormField,
  ReservationRequest,
  Selection,
} from "@/types/reservation";

function text(data: FormData, field: ReservationFormField) {
  const value = data.get(field);
  return typeof value === "string" ? value.trim() : "";
}

function toPaymentMethod(value: string): PaymentMethod {
  const option = paymentMethodOptions.find((item) => item.value === value);
  return (option ?? paymentMethodOptions[0]).value;
}

function toCashReceiptType(value: string): CashReceiptType {
  return cashReceiptOptions.find((item) => item.value === value)?.value ?? "none";
}

function toCardPayerType(value: string): CardPayerType {
  return cardPayerTypes.find((item) => item === value) ?? "same";
}

/** 체크된 서류만, documentOptions 순서대로 */
function toDocuments(data: FormData): BusinessDocumentType[] {
  const checked = data.getAll("documents" satisfies ReservationFormField);
  return documentOptions.map((option) => option.value).filter((value) => checked.includes(value));
}

function toReceiveMethod(value: string): ReceiveMethod {
  return receiveMethods.find((item) => item === value) ?? receiveMethods[0];
}

/** 호접난 받는 방법 — 배송이면 식당 배송. 식당은 목록에서 고르거나(한국어 이름) 직접 입력 */
function toOrchidDelivery(data: FormData, receiveMethod: ReceiveMethod): OrchidDelivery {
  if (receiveMethod !== "delivery") return { method: "pickup", restaurant: "", reservationName: "" };

  const picked = text(data, "orchidRestaurant");
  const restaurant =
    picked === RESTAURANT_OTHER
      ? text(data, "orchidRestaurantOther")
      : (orchidRestaurants.find((name) => name === picked) ?? "");
  return { method: "restaurant", restaurant, reservationName: text(data, "orchidReservationName") };
}

/** 선택한 메시지 방식에 해당하는 문구만 남김. 배송지는 배송일 때만 */
function toDelivery(
  { unit, recipient, topper, topperAvailable, topperEvent, message }: ResolvedUnit,
  receiveMethod: ReceiveMethod,
): ReservationDelivery {
  return {
    productId: unit.product.id,
    category: unit.product.category,
    price: unit.product.price,
    unitNo: unit.unitNo,
    recipientName: recipient.name.trim(),
    recipientPhone: recipient.phone.trim(),
    recipientAddress: needsDeliveryAddress(receiveMethod, unit.product.category) ? fullRecipientAddress(recipient) : "",
    topperSender: topperAvailable ? topper.sender.trim() : "",
    topperCourse: topperAvailable && topperEvent?.topperAsksCourse ? topper.course.trim() : "",
    messageType: message.type,
    memo: message.type === "memo" ? message.memo.trim() : "",
    ribbonLeft: message.type === "ribbon" ? message.ribbonLeft.trim() : "",
    ribbonRight: message.type === "ribbon" ? message.ribbonRight.trim() : "",
    blackboard: message.type === "blackboard" ? getBlackboardText(message) : "",
    blackboardPreset: message.type === "blackboard" ? message.blackboardPreset : "",
  };
}

/**
 * 화면 선택(상품·날짜·시간) + 상품별 받는 분·메시지 + 신청서 입력값 → 예약 한 건.
 * 신청서 input name을 읽는 유일한 곳.
 * date/time은 호출 전에 getSelectionIssue로 검사된 상태여야 한다.
 */
export function buildReservationRequest(
  selection: Selection,
  units: ResolvedUnit[],
  data: FormData,
  submittedAt: Date,
  locale: Locale,
): ReservationRequest {
  const items = getOrderItems(selection);
  const chocolateItems = getChocolateItems(selection);
  // 결제 금액은 꽃 상품 + 초콜릿 (PayPal 수수료·서류 합계도 이 금액 기준)
  const totalPrice =
    items.reduce((sum, item) => sum + item.product.price * item.quantity, 0) +
    chocolateItems.reduce((sum, item) => sum + item.chocolate.price * item.quantity, 0);
  const color = needsColorChoice(items)
    ? (colorOptionIds.find((id) => id === text(data, "color")) ?? colorOptionIds[0])
    : "";
  const hasOrchid = items.some((item) => item.product.category === "orchid");
  const receiveMethod = toReceiveMethod(text(data, "receiveMethod"));
  const paymentMethod = toPaymentMethod(text(data, "paymentMethod"));
  // 현금영수증은 계좌이체일 때만
  const cashReceiptType =
    paymentMethod === "bank" ? toCashReceiptType(text(data, "cashReceiptType")) : "none";
  // 결제하실 분 연락처는 카드 결제일 때만
  // 카드 종류 — 온라인 결제가 꺼져 있으면 칸이 없어서 keyin (서버가 다시 정함)
  const cardKind =
    paymentMethod === "card" ? (cardKinds.find((kind) => kind === text(data, "cardKind")) ?? "keyin") : "keyin";
  const cardPayer =
    paymentMethod === "card" && cardKind === "keyin" ? toCardPayerType(text(data, "cardPayer")) : "same";
  const documents = toDocuments(data);
  const wantsDocuments = documents.length > 0;

  return {
    items: items.map(({ product, quantity }) => ({
      productId: product.id,
      category: product.category,
      price: product.price,
      quantity,
    })),
    deliveries: units.map((unit) => toDelivery(unit, receiveMethod)),
    chocolates: chocolateItems.map(({ chocolate, quantity }) => ({
      chocolateId: chocolate.id,
      price: chocolate.price,
      quantity,
    })),
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    totalPrice,
    date: selection.date ?? "",
    time: selection.time ?? "",
    ordererName: text(data, "ordererName"),
    ordererPhone: text(data, "ordererPhone"),
    color,
    colorOther: color === COLOR_OTHER ? text(data, "colorOther") : "",
    receiveMethod,
    // "승진식 꽃인가요?"는 특별한 날에만 나옴 — 안 나왔으면 false
    forEvent: text(data, "forEvent") === "yes",
    // 졸업토퍼 — 상품 목록 체크칸을 골랐고 졸업 기간 날짜면 신청서에 학교 칸(+숨은 표시)이 나옴
    ...(text(data, "graduationTopper") === "yes" && isGraduationTopperDate(selection.date)
      ? { graduationTopper: { school: text(data, "graduationSchool") } }
      : {}),
    orchidDelivery: hasOrchid ? toOrchidDelivery(data, receiveMethod) : null,
    paymentMethod,
    paypalEmail: paymentMethod === "paypal" ? text(data, "paypalEmail") : "",
    paypalAmount: paymentMethod === "paypal" ? getPaypalAmount(totalPrice) : 0,
    cashReceiptType,
    cashReceiptNumber: cashReceiptType === "none" ? "" : text(data, "cashReceiptNumber"),
    ...(cashReceiptType === "taxInvoice"
      ? { taxInvoiceCompany: text(data, "taxInvoiceCompany"), taxInvoiceEmail: text(data, "taxInvoiceEmail") }
      : {}),
    cardKind,
    // 온라인 결제 여부는 서버가 환경변수로 정함
    tossPayment: false,
    cardPayer,
    cardPayerContact: cardPayer === "other" ? text(data, "cardPayerContact") : "",
    documents,
    documentCompany: wantsDocuments ? text(data, "documentCompany") : "",
    documentBusinessNumber: wantsDocuments ? text(data, "documentBusinessNumber") : "",
    submittedAt: submittedAt.toISOString(),
    privacyAgreed: text(data, "privacyConsent") === "agree",
    marketingAgreed: text(data, "marketingConsent") === "agree",
    locale,
  };
}
