import { getChocolate, MAX_CHOCOLATE_QUANTITY } from "@/data/chocolates";
import { getEventOn } from "@/data/events";
import { allProducts, getCategory } from "@/data/products";
import {
  availableCardKinds,
  BUSINESS_NUMBER_PATTERN,
  cardPayerTypes,
  cashReceiptOptions,
  colorOptionIds,
  COLOR_OTHER,
  documentOptions,
  MAX_QUANTITY,
  messageOptionsByCategory,
  orchidRestaurants,
  paymentMethodOptions,
  PHONE_PATTERN,
  receiveMethods,
  GRADUATION_SCHOOL_MAX,
} from "@/data/reservationOptions";
import { DEFAULT_LOCALE, isLocale, messages } from "@/i18n";
import { hasFreeTopper } from "@/lib/events";
import { countGraduationToppers, isGraduationTopperDate } from "@/lib/graduationTopper";
import { getPaypalAmount } from "@/lib/payment";
import { describeMinPricePeriod, getBlockedByMinPrice, getMinPricePeriodOn } from "@/lib/minPrice";
import { getOutOfSalePeriod, getReceiptPauseNoticeText, monthDayOf } from "@/lib/salePeriod";
import { getSavedItemName } from "@/lib/selection";
import { isSlotBookable, slotAudienceOf, type Now } from "@/lib/time";
import { needsDeliveryAddress } from "@/lib/units";
import type {
  ChocolateOrder,
  OrchidDelivery,
  ReservationDelivery,
  ReservationItem,
  ReservationRequest,
} from "@/types/reservation";

/**
 * 서버에서 받은 예약 한 건을 다시 검사·정리한다.
 * 브라우저에서 온 값은 믿지 않고 — 금액은 상품 데이터로 다시 계산, 날짜·시간은 매장 시각으로 다시 확인.
 * 오류 문구는 고객이 본 언어(locale)로 돌려준다.
 */
export type ValidationResult =
  | { ok: true; request: ReservationRequest }
  | { ok: false; message: string };

const MAX_TEXT = 500;
const fullMatch = (pattern: string) => new RegExp(`^(?:${pattern})$`);
const PHONE = fullMatch(PHONE_PATTERN);
const BUSINESS_NUMBER = fullMatch(BUSINESS_NUMBER_PATTERN);
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_KEY = /^\d{4}-\d{2}-\d{2}$/;
const SLOT = /^\d{2}:00$/;

const str = (value: unknown, max = MAX_TEXT) =>
  typeof value === "string" ? value.trim().slice(0, max) : "";

const oneOf = <T extends string>(value: unknown, options: readonly T[], fallback: T): T =>
  options.find((option) => option === value) ?? fallback;

/**
 * options.tossEnabled: 토스페이먼츠 온라인 결제가 켜져 있는지 (서버 환경변수로 정함) —
 * 켜져 있으면 계좌이체·개인카드는 온라인 결제(tossPayment), 현금영수증은 결제창에서 신청하므로 신청서 값은 버림
 */
export function validateReservationRequest(
  input: unknown,
  now: Now,
  submittedAt: Date,
  options: { tossEnabled: boolean } = { tossEnabled: false },
): ValidationResult {
  const raw = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  const locale = isLocale(raw.locale) ? raw.locale : DEFAULT_LOCALE;
  const { validation } = messages[locale];
  const fail = (message: string): ValidationResult => ({ ok: false, message });

  if (typeof input !== "object" || input === null) return fail(validation.unreadable);
  if (raw.privacyAgreed !== true) return fail(validation.privacy);

  const ordererName = str(raw.ordererName, 50);
  const ordererPhone = str(raw.ordererPhone, 25);
  if (!ordererName) return fail(validation.ordererName);
  if (!PHONE.test(ordererPhone)) return fail(validation.ordererPhone);

  // 상품: 금액·종류는 상품 데이터 기준으로 다시 채움
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items: ReservationItem[] = [];
  for (const rawItem of rawItems) {
    const productId = str((rawItem as Record<string, unknown>)?.productId, 50);
    const quantity = Number((rawItem as Record<string, unknown>)?.quantity);
    const product = allProducts.find((candidate) => candidate.id === productId);
    if (!product) return fail(validation.unknownProduct);
    // 품절 상품 (2026-12-23 사용자 요청)
    // 손님 화면에서 뺀 종류(hidden — 2026-12-28 식물트리)도 품절과 같은 안내로 거절
    if (product.soldOut || getCategory(product.category).hidden) return fail(messages[locale].salePeriod.soldOutServer(getSavedItemName({ productId: product.id, category: product.category, price: product.price }, messages[locale])));
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      return fail(validation.quantity);
    }
    if (items.some((item) => item.productId === productId)) return fail(validation.duplicateProduct);
    items.push({ productId, category: product.category, price: product.price, quantity });
  }
  if (items.length === 0) return fail(validation.noItems);
  const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
  const itemsPrice = items.reduce((sum, item) => sum + item.price * item.quantity, 0);

  // 함께 담은 초콜릿 — 금액은 초콜릿 데이터로 다시 채움 (없으면 빈 배열)
  const rawChocolates = Array.isArray(raw.chocolates) ? raw.chocolates : [];
  const chocolates: ChocolateOrder[] = [];
  for (const rawChocolate of rawChocolates) {
    const c = (rawChocolate ?? {}) as Record<string, unknown>;
    const chocolate = getChocolate(str(c.chocolateId, 50));
    const quantity = Number(c.quantity);
    if (!chocolate) return fail(validation.unknownProduct);
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_CHOCOLATE_QUANTITY) {
      return fail(validation.quantity);
    }
    if (chocolates.some((added) => added.chocolateId === chocolate.id)) return fail(validation.duplicateProduct);
    chocolates.push({ chocolateId: chocolate.id, price: chocolate.price, quantity });
  }
  const totalPrice =
    itemsPrice + chocolates.reduce((sum, chocolate) => sum + chocolate.price * chocolate.quantity, 0);

  // 날짜·시간: 매장(한국) 시각 기준으로 지금 예약 가능한지
  const date = str(raw.date, 10);
  const time = str(raw.time, 5);
  if (!DATE_KEY.test(date) || !SLOT.test(time)) return fail(validation.schedule);
  // 인재개발원 행사 날: 행사 꽃("예")은 그날 정해진 시간, 일반 예약은 평소 시간 (2026-12-15 사용자 요청)
  if (!isSlotBookable(time, date, now, slotAudienceOf(raw.forEvent === true))) return fail(validation.scheduleClosed);
  for (const item of items) {
    const pauseText = getReceiptPauseNoticeText(item.category, date, messages[locale]);
    if (pauseText) return fail(pauseText);
  }
  // 기간 한정 종류(크리스마스 식물트리 등) — 받는 날이 마지막 날 이후면 안 됨
  const outOfPeriod = getOutOfSalePeriod(items, date)[0];
  const outOfPeriodLast = outOfPeriod ? getCategory(outOfPeriod.category).lastDate : undefined;
  if (outOfPeriod && outOfPeriodLast) {
    return fail(
      messages[locale].salePeriod.server(
        messages[locale].categories[outOfPeriod.category].name,
        ...monthDayOf(outOfPeriodLast),
      ),
    );
  }
  // 졸업시즌 등: 받는 날짜와 상품 합계(유료 추가 상품 포함), 꽃 수량으로 검사
  const minPricePeriod = getMinPricePeriodOn(date);
  if (minPricePeriod && getBlockedByMinPrice(items, date, totalQuantity, totalPrice).length > 0) {
    return fail(
      messages[locale].minPrice.server(
        describeMinPricePeriod(minPricePeriod, messages[locale]),
        messages[locale].format.price(minPricePeriod.minPrice),
        minPricePeriod.minFlowerCount,
      ),
    );
  }

  // 받는 방법 — 배송이면 꽃다발·꽃바구니는 받는 분 성함·연락처·배송지 필수 (호접난은 식당 칸)
  const receiveMethod = oneOf(raw.receiveMethod, receiveMethods, receiveMethods[0]);
  // 특별한 날 행사용 꽃이라고 답했을 때만 무료 토퍼 (보내는 분 이름 또는 팀 이름 한 칸)
  const event = getEventOn(date);
  const forEvent = raw.forEvent === true && event !== undefined;

  // 상품 1개 단위 받는 분·토퍼·메시지: 담은 수량과 개수가 맞아야 함
  const rawDeliveries = Array.isArray(raw.deliveries) ? raw.deliveries : [];
  if (rawDeliveries.length !== totalQuantity) return fail(validation.deliveries);
  const deliveries: ReservationDelivery[] = [];
  for (const rawDelivery of rawDeliveries) {
    const d = (rawDelivery ?? {}) as Record<string, unknown>;
    const item = items.find((candidate) => candidate.productId === d.productId);
    if (!item) return fail(validation.deliveries);
    const recipientName = str(d.recipientName, 50);
    const recipientPhone = str(d.recipientPhone, 25);
    if (recipientPhone && !PHONE.test(recipientPhone)) return fail(validation.recipientPhone);
    const needsAddress = needsDeliveryAddress(receiveMethod, item.category);
    const recipientAddress = needsAddress ? str(d.recipientAddress, 200) : "";
    if (needsAddress && !recipientName) return fail(validation.recipientName);
    if (needsAddress && !recipientPhone) return fail(validation.recipientPhone);
    if (needsAddress && !recipientAddress) return fail(validation.recipientAddress);
    const messageTypes = messageOptionsByCategory[item.category];
    const messageType = oneOf(d.messageType, messageTypes, messageTypes[0]);
    const topper = forEvent && hasFreeTopper(date, item.category);
    // 장기과정 수료식은 과정마다 토퍼가 달라서 수료 과정 필수
    const topperCourse = topper && getEventOn(date)?.topperAsksCourse ? str(d.topperCourse, 40) : "";
    if (topper && getEventOn(date)?.topperAsksCourse && !topperCourse) return fail(validation.topperCourse);
    deliveries.push({
      productId: item.productId,
      category: item.category,
      price: item.price,
      unitNo: Number.isInteger(d.unitNo) ? (d.unitNo as number) : 1,
      recipientName,
      recipientPhone,
      recipientAddress,
      topperSender: topper ? str(d.topperSender, 40) : "",
      topperCourse,
      messageType,
      memo: messageType === "memo" ? str(d.memo) : "",
      ribbonLeft: messageType === "ribbon" ? str(d.ribbonLeft, 50) : "",
      ribbonRight: messageType === "ribbon" ? str(d.ribbonRight, 50) : "",
      blackboard: messageType === "blackboard" ? str(d.blackboard, 100) : "",
      blackboardPreset: messageType === "blackboard" ? str(d.blackboardPreset, 50) : "",
    });
  }

  // 원하는 색감 (코드) / 호접난 받는 방법 — 배송이면 식당(목록 식당은 식당 예약 이름 필수, "기타"는 이름·주소 직접 입력)
  const color = raw.color ? oneOf(raw.color, colorOptionIds, colorOptionIds[0]) : "";
  let orchidDelivery: OrchidDelivery | null = null;
  if (items.some((item) => item.category === "orchid")) {
    const rawOrchid = (raw.orchidDelivery ?? {}) as Record<string, unknown>;
    const method = receiveMethod === "delivery" ? "restaurant" : "pickup";
    const restaurant = method === "restaurant" ? str(rawOrchid.restaurant, 200) : "";
    const reservationName = method === "restaurant" ? str(rawOrchid.reservationName, 50) : "";
    const listedRestaurant = orchidRestaurants.some((name) => name === restaurant);
    if (method === "restaurant" && !restaurant) return fail(validation.orchidRestaurant);
    if (listedRestaurant && !reservationName) return fail(validation.orchidReservationName);
    orchidDelivery = { method, restaurant, reservationName };
  }

  // 결제
  const paymentMethods = paymentMethodOptions.map((option) => option.value);
  const paymentMethod = oneOf(raw.paymentMethod, paymentMethods, paymentMethods[0]);
  // 카드 종류 — 온라인 결제를 안 켰으면 전화(키인) 또는 매장 결제
  const allowedCardKinds = availableCardKinds(options.tossEnabled);
  const cardKind = paymentMethod === "card" ? oneOf(raw.cardKind, allowedCardKinds, allowedCardKinds[0]) : "keyin";
  const tossPayment = options.tossEnabled && (paymentMethod === "bank" || (paymentMethod === "card" && cardKind === "online"));
  const cashReceiptTypes = cashReceiptOptions.map((option) => option.value);
  const cashReceiptType =
    paymentMethod === "bank" && !tossPayment ? oneOf(raw.cashReceiptType, cashReceiptTypes, "none") : "none";
  const cashReceiptNumber = cashReceiptType === "none" ? "" : str(raw.cashReceiptNumber, 25);
  if (cashReceiptType === "income" && !PHONE.test(cashReceiptNumber)) return fail(validation.cashReceiptPhone);
  const taxInvoiceCompany = cashReceiptType === "taxInvoice" ? str(raw.taxInvoiceCompany, 60) : "";
  const taxInvoiceEmail = cashReceiptType === "taxInvoice" ? str(raw.taxInvoiceEmail, 100) : "";
  if (cashReceiptType === "taxInvoice") {
    if (!BUSINESS_NUMBER.test(cashReceiptNumber)) return fail(validation.taxInvoiceBusiness);
    if (!taxInvoiceCompany) return fail(validation.taxInvoiceCompany);
    if (!EMAIL.test(taxInvoiceEmail)) return fail(validation.taxInvoiceEmail);
  }
  if (cashReceiptType === "expense" && !BUSINESS_NUMBER.test(cashReceiptNumber)) {
    return fail(validation.cashReceiptBusiness);
  }
  const cardPayer =
    paymentMethod === "card" && cardKind === "keyin" ? oneOf(raw.cardPayer, cardPayerTypes, "same") : "same";
  const cardPayerContact = cardPayer === "other" ? str(raw.cardPayerContact, 100) : "";
  if (cardPayer === "other" && !cardPayerContact) return fail(validation.cardPayer);
  const paypalEmail = paymentMethod === "paypal" ? str(raw.paypalEmail, 100) : "";
  if (paymentMethod === "paypal" && !EMAIL.test(paypalEmail)) return fail(validation.paypalEmail);

  // 견적서·거래명세표
  const requested = Array.isArray(raw.documents) ? raw.documents : [];
  const documents = documentOptions.map((option) => option.value).filter((value) => requested.includes(value));
  const documentCompany = documents.length ? str(raw.documentCompany, 100) : "";
  const documentBusinessNumber = documents.length ? str(raw.documentBusinessNumber, 20) : "";
  if (documents.length && !documentCompany) return fail(validation.documentCompany);
  if (documentBusinessNumber && !BUSINESS_NUMBER.test(documentBusinessNumber)) {
    return fail(validation.documentBusinessNumber);
  }

  return {
    ok: true,
    request: {
      items,
      deliveries,
      chocolates,
      totalQuantity,
      totalPrice,
      date,
      time,
      ordererName,
      ordererPhone,
      color,
      colorOther: color === COLOR_OTHER ? str(raw.colorOther, 100) : "",
      receiveMethod,
      forEvent,
      ...graduationTopperOf(raw.graduationTopper, date, items),
      orchidDelivery,
      paymentMethod,
      paypalEmail,
      paypalAmount: paymentMethod === "paypal" ? getPaypalAmount(totalPrice) : 0,
      cashReceiptType,
      cashReceiptNumber,
      ...(cashReceiptType === "taxInvoice" ? { taxInvoiceCompany, taxInvoiceEmail } : {}),
      cardKind,
      tossPayment,
      cardPayer,
      cardPayerContact,
      documents,
      documentCompany,
      documentBusinessNumber,
      submittedAt: submittedAt.toISOString(),
      privacyAgreed: true,
      // [선택] 광고 문자 동의 — 체크한 경우만 true
      marketingAgreed: raw.marketingAgreed === true,
      locale,
    },
  };
}

/** 졸업토퍼 — 졸업 기간 날짜 + 토퍼를 꽂는 꽃이 있을 때만 남김 (아니면 조용히 뺌) */
function graduationTopperOf(raw: unknown, date: string, items: ReservationItem[]): Pick<ReservationRequest, "graduationTopper"> {
  if (typeof raw !== "object" || raw === null) return {};
  if (!isGraduationTopperDate(date) || countGraduationToppers(items) === 0) return {};
  const school = (raw as Record<string, unknown>).school;
  return { graduationTopper: { school: typeof school === "string" ? school.trim().slice(0, GRADUATION_SCHOOL_MAX) : "" } };
}
