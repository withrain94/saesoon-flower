import { getEventOn } from "@/data/events";
import { bankAccount, businessInfo, storeContact } from "@/data/shop";
import { BOOKING_SITE_URL } from "@/data/siteAddress";
import { tossBankName } from "@/data/tossBanks";
import { ko } from "@/i18n/ko";
import { formatDeadline, isAutoCancelTarget, paymentDeadline, paymentReminderWindow, paymentRequestWindow, wasAutoCanceled } from "@/lib/autoCancel";
import { isSamePhone } from "@/lib/customerLookup";
import { addDaysToKey } from "@/lib/date";
import { completionPhotoPageUrl, toSmsPhoneNumber, withBouquetCare } from "@/lib/ordererSms";
import { isStorePayment } from "@/lib/payment";
import { reviewRequestSmsText, reviewSmsWindow, wantsReviewSms } from "@/lib/review";
import { getSlotHour, isPublicHoliday, toNowInTimeZone } from "@/lib/time";
import type { ReservationStatus, StoredReservation } from "@/types/reservation";

/**
 * 정해진 시간에 자동으로 보내는 문자 (2026-11-18 사용자 요청) — 무엇을·언제·누구에게.
 * 10분마다 app/cron/auto-sms → server/autoSms 가 이 함수로 "지금 보낼 문자"를 고르고, 보낸 기록(auto_sms_log)으로 두 번 안 보냄.
 * 매장 안드로이드 폰(SMS Gate)이 보냄. 한국 휴대폰 번호에만 보냄.
 */

export type AutoSmsKind =
  /** 1. 픽업 — 완성 사진과 함께 예약 4시간 전(오전 11시 전 예약은 전날 오후 5시), 예약자에게 */
  | "pickupPhoto"
  /** 일반 배송 — 예약자에게 완성 사진 (2026-11-27 사용자 요청) */
  | "deliveryPhoto"
  /** 2-1. 인재개발원 — 전날 오후 8시, 완성 사진과 함께 예약자에게 */
  | "instituteOrdererPhoto"
  /** 2-2. 인재개발원 — 전날 오후 8시, 받는 분에게 (2026-12-04 사용자 요청으로 7시 → 8시) */
  | "instituteRecipientEve"
  /** 2-3. 인재개발원 — 당일 오전 8시, 받는 분에게 한 번 더 */
  | "instituteRecipientDay"
  /** 2-4. 인재개발원 — 당일 오전 10시, 예약자에게 배송 완료 */
  | "instituteOrdererDone"
  /** 3. 일반 배송 — 받는 시간 1시간 전, 받는 분에게 */
  | "deliveryRecipient"
  /** 배송인데 받는 분(예약자 본인 아님) 연락처가 없을 때 — 예약자에게 매장 번호로 남겨 달라고 */
  | "recipientPhoneMissing"
  /** 예약 취소 — 예약자에게 */
  | "canceled"
  /** 입금·결제 확인 — 예약자에게 (2026-11-26 사용자 요청, 예약 조회 링크 포함) */
  | "paymentConfirmed"
  /** 입금 전 계좌이체 — 입금 기한 3시간 전, 예약자에게 (2026-11-30 사용자 요청, 기한은 lib/autoCancel) */
  | "paymentReminder"
  /** 입금 전 계좌이체 — 접수 1시간 뒤, 예약자에게 입금 요청 (2026-12-15 사용자 요청, 문구는 기한 안내와 같음) */
  | "paymentRequest"
  /** 전달 완료 — 받는 날 다음 날 10시~21시, 예약자에게 후기 부탁 (2026-12-30 사용자 요청, 규칙은 lib/review) */
  | "reviewRequest";

export type AutoSms = {
  kind: AutoSmsKind;
  /** 받는 번호 (+8210…) */
  phoneNumber: string;
  text: string;
  /** 완성 사진을 붙이는 문자 — 사진이 없으면 보내지 않고 매장에 알림 */
  withPhoto: boolean;
};

/** 입금·결제가 확인된 예약만 미리 안내 문자를 보냄 */
const PAID_STATUSES: ReservationStatus[] = ["confirmed", "made", "delivered"];

/** 밤 시간 제한 없음 — 보낼 때가 되면 밤에도 보냄 (2026-12-04 사용자 요청으로 0시~7시 막음을 없앰) */

/** 인재개발원 받는 분 전날 안내는 예전처럼 21시까지만 (예약자가 아닌 분께 늦은 밤 문자를 보내지 않게) */
const RECIPIENT_EVE_UNTIL_HOUR = 21;

/** 이 시각 전에 접수된 예약은 취소 문자를 보내지 않음 (기능이 생기기 전 예약) */
export const AUTO_SMS_START = "2026-11-18T00:00:00+09:00";

/**
 * 입금 확인 문자를 보내기 시작한 때 — 이 기능 전에 확인된 예약은 auto_sms_log에 "보냄"으로 미리 적어 막음(2026-11-26, 장미경 님 예약만 보냄 — 사용자 선택).
 * 서버는 최근 PAYMENT_NOTICE_HOURS 안에 바뀐 입금 확인 예약만 살펴봄
 */
export const PAYMENT_SMS_START = "2026-11-26T14:00:00+09:00";
export const PAYMENT_NOTICE_HOURS = 24;

/** 취소 문자는 취소된 지 이 시간 안에만 */
export const CANCEL_NOTICE_HOURS = 24;

/** 인재개발원 꽃 배달 시각 — 받는 분 안내 문자에 적힘 (예약 시간이 7·9시여도) */
const INSTITUTE_DELIVERY_TIME = "08:00";

export type AutoSmsReservation = Pick<StoredReservation, "id" | "createdAt" | "status" | "request" | "reminderSentAt"> &
  Partial<Pick<StoredReservation, "cancelRequest" | "payment" | "adminMemo" | "refundCompletedAt">> & {
    /** 마지막으로 바뀐 시각 — 취소 문자용 */
    updatedAt: string;
    /** 취소 전에 입금 확인 문자가 나갔는지 (서버가 auto_sms_log로 채움) — 입금된 예약 = 환불한 예약 */
    paymentSmsSent?: boolean;
  };

/** 취소된 예약이 입금(결제)된 뒤 취소된 것인지 — 그렇다면 매장이 환불하고 취소로 바꾼 것 (2026-11-26 사용자 요청: 취소·환불 완료 문자) */
export function wasPaidBeforeCancel(reservation: AutoSmsReservation) {
  return Boolean(reservation.paymentSmsSent || reservation.cancelRequest?.paid || reservation.payment?.approvedAt);
}

/** 환불 기한 — 취소된 날부터 영업일(토·일·공휴일 빼고) 며칠 안 (환불 정책 /refund "영업일 기준 3일 이내"와 같음, 2026-12-26 사용자 요청) */
export const REFUND_BUSINESS_DAYS = 3;

/** 취소된 날(한국 날짜)부터 영업일 REFUND_BUSINESS_DAYS일째 날 */
export function refundDeadlineKey(canceledAt: Date) {
  let date = toNowInTimeZone(canceledAt).dateKey;
  let left = REFUND_BUSINESS_DAYS;
  while (left > 0) {
    date = addDaysToKey(date, 1);
    const weekday = new Date(`${date}T12:00:00+09:00`).getUTCDay();
    if (weekday !== 0 && weekday !== 6 && !isPublicHoliday(date)) left -= 1;
  }
  return date;
}

/** "12/30(수)" */
function shortDateLabel(dateKey: string) {
  const [, month, day] = dateKey.split("-").map(Number);
  const weekday = "일월화수목금토"[new Date(`${dateKey}T12:00:00+09:00`).getUTCDay()];
  return `${month}/${day}(${weekday})`;
}

/** 취소 문자 속 환불 안내 — 입금(결제)된 뒤 취소된 예약만 */
export type CancelRefundInfo =
  | { state: "done" }
  | { state: "pending"; deadline: string; where: "card" | "bank" | "unknown" | "naver" | "paypal"; bank: string };

/** 취소된 예약의 환불 안내 — 입금 전 취소면 null(환불할 돈 없음) */
export function cancelRefundInfo(reservation: AutoSmsReservation, canceledAt: Date): CancelRefundInfo | null {
  if (!wasPaidBeforeCancel(reservation)) return null;
  if (reservation.refundCompletedAt) return { state: "done" };
  const payment = reservation.payment;
  // 토스로 카드 결제 → 카드 결제 취소 / 그 밖(계좌이체·토스 가상계좌) → 환불 계좌
  const tossCard = Boolean(reservation.request.tossPayment && payment?.approvedAt && !payment.virtualAccount);
  const bank = reservation.cancelRequest?.refundBank?.trim() ?? "";
  const offlineCard = reservation.request.paymentMethod === "card" && !reservation.request.tossPayment;
  return {
    state: "pending",
    deadline: refundDeadlineKey(canceledAt),
    where: reservation.request.naver
      ? "naver"
      : reservation.request.paymentMethod === "paypal"
        ? "paypal"
        : tossCard || offlineCard
          ? "card"
          : bank
            ? "bank"
            : "unknown",
    bank,
  };
}

/** 한국 시각 "YYYY-MM-DD" + 시·분 → Date */
function kst(dateKey: string, hour: number, minute = 0) {
  return new Date(`${dateKey}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00+09:00`);
}

const HOUR = 60 * 60 * 1000;
/** 픽업·일반 배송 완성 사진 문자를 받는 시간 몇 시간 전부터 보낼지 */
const PHOTO_LEAD_HOURS = 4;

/** 한국 휴대폰 번호만 (+8210…) — 해외 번호는 국제 문자 요금이 들어 자동으로 안 보냄 */
export function toKoreanMobile(phone: string) {
  const number = toSmsPhoneNumber(phone);
  return number && /^\+8210[0-9]{7,8}$/.test(number) ? number : null;
}

/** 인재개발원 승진식·수료식 날 + "행사 꽃이에요"를 고른 예약 */
export function getInstituteEvent(request: StoredReservation["request"]) {
  const event = getEventOn(request.date);
  if (!event || event.topperCategories.length === 0 || request.forEvent !== true) return null;
  return event;
}

function hourLabel(time: string) {
  const hour = getSlotHour(time);
  if (hour < 12) return `아침 ${hour}시`;
  // 정오는 "낮 12시" (2026-12-15 사용자 요청 — "오후 12시"가 헷갈림)
  return hour === 12 ? "낮 12시" : `오후 ${hour - 12}시`;
}

/** 금·토·일이면 "주말", 아니면 "하루" */
function restWord(dateKey: string) {
  const day = new Date(`${dateKey}T12:00:00+09:00`).getUTCDay();
  return day === 5 || day === 6 || day === 0 ? "주말" : "하루";
}

/** 받는 분 한 명 (같은 번호는 한 번만) */
type Recipient = { name: string; phone: string | null };

function recipientsOf(reservation: AutoSmsReservation): Recipient[] {
  const seen = new Set<string>();
  const list: Recipient[] = [];
  for (const delivery of reservation.request.deliveries) {
    // 호접난은 식당으로 가서 받는 분 연락처가 없음
    if (delivery.category === "orchid") continue;
    const phone = delivery.recipientPhone.trim() ? toKoreanMobile(delivery.recipientPhone) : null;
    const key = phone ?? `name:${delivery.recipientName.trim()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    list.push({ name: delivery.recipientName.trim(), phone });
  }
  return list;
}

/** 픽업 예약 문자에 붙이는 매장 주소·지도 (2026-11-26 사용자 요청) */
const pickupPlace = `픽업 장소: ${businessInfo.address}\n(롯데프레시 옆, 상가주차장 입구쪽, 호반6차 정문앞)\n지도: ${storeContact.naverMapUrl}`;

/** "2026-12-04" → "12/4" — 문자에 "내일·오늘" 대신 정확한 날짜 (2026-12-04 사용자 요청: 밤에 밀린 문자가 아침에 나가 날짜가 틀려 항의 전화) */
function monthDay(dateKey: string) {
  const [, month, day] = dateKey.split("-").map(Number);
  return `${month}/${day}`;
}

/** 사진 문자의 "사진 크게 보기" 줄 */
const PHOTO_LINK_LABEL = "사진 크게 보기: ";

/**
 * 완성 사진이 여러 장이면 — 문자엔 대표 사진 1장만 붙으니 나머지는 링크에서 보라고 링크 앞에 한 줄 (2026-12-19 사용자 요청).
 * 1장 이하이거나 링크 줄이 없으면 그대로
 */
export function withMorePhotosNote(text: string, photoCount: number) {
  if (photoCount <= 1 || !text.includes(PHOTO_LINK_LABEL)) return text;
  return text.replace(
    PHOTO_LINK_LABEL,
    `완성 사진 ${photoCount}장 중 대표 사진 1장만 문자로 보내드려요. 나머지 사진은 아래 링크에서 확인하실 수 있어요.\n사진 전체 보기: `,
  );
}

export const autoSmsText = {
  // 통신사가 문자 속 사진을 줄이므로 선명한 사진 보기 링크를 같이 (2026-11-26 사용자 요청)
  // 픽업 방법을 자세히 — 사진 받은 뒤 편한 시간에, 매장 안 유리창 쪽(카운터 쪽) 무인 픽업 장소 (2026-12-06 사용자 요청)
  pickupPhoto: (reservationId: string, dateKey: string, time: string) =>
    `안녕하세요 새순입니다.\n${monthDay(dateKey)} ${hourLabel(time)} 예약하신 꽃이 완성되어 사진 보내드립니다.\n\n사진을 받으신 후에는 24시간 언제든 편하신 시간에 찾아가시면 됩니다.\n예약 시간보다 조금 이르거나 늦으셔도 괜찮아요.\n매장 안 유리창 쪽(카운터 쪽)에 있는 무인 픽업 장소에서 찾아가 주세요.\n\n${pickupPlace}\n사진 크게 보기: ${completionPhotoPageUrl(reservationId)}`,
  instituteOrdererPhoto: (reservationId: string, dateKey: string) =>
    `안녕하세요 새순입니다. 사진 보내드립니다. ${monthDay(dateKey)} 잘 배송하겠습니다.\n사진 크게 보기: ${completionPhotoPageUrl(reservationId)}`,
  deliveryPhoto: (reservationId: string, dateKey: string) =>
    `안녕하세요 새순입니다. 사진 보내드립니다. ${monthDay(dateKey)} 잘 배송하겠습니다.
사진 크게 보기: ${completionPhotoPageUrl(reservationId)}`,
  // 보낸 분(예약자) 이름을 넣음 — 받는 분들이 누가 보냈는지 궁금해해서 (2026-12-03 사용자 요청), 이름이 비면 예전 문구
  instituteRecipient: (congrats: string, dateKey: string, time: string, senderName = "") =>
    `안녕하세요. 새순 꽃집입니다. ${congrats} 축하드립니다. ${senderName.trim() ? `${senderName.trim()}님이 보내신 꽃이 ` : ""}${monthDay(dateKey)} ${hourLabel(time)} 인재개발원 수료식장 앞으로 꽃배달 예정입니다. 오전 9시까지 수령해가시면 감사하겠습니다.`,
  instituteOrdererDone: (dateKey: string) =>
    `안녕하세요. 새순입니다. 배송완료되었습니다. 즐거운 ${restWord(dateKey)} 보내세요^^`,
  // 받는 분 이름으로 "○○님 앞으로" (2026-12-03 사용자 요청 — 그전엔 예약자 이름이 들어가 있었음), 이름이 비면 "고객님"
  deliveryRecipient: (recipientName: string) =>
    `안녕하세요. 새순꽃집 꽃배달입니다. ${recipientName.trim() || "고객"}님 앞으로 꽃배달이 예정되어있습니다. 감사합니다.`,
  recipientPhoneMissing: (recipientName: string) =>
    `안녕하세요 새순입니다. 받는 분${recipientName ? `(${recipientName}님)` : ""} 연락처가 입력되지 않았어요. 배송 안내를 위해 ${businessInfo.phone}으로 받는 분 연락처를 문자로 남겨 주세요.`,
  /** 계좌이체 = "입금 확인", 카드·PayPal = "결제 확인" (토스 가상계좌 입금·카드 결제도 같은 문자) */
  /** 네이버 예약은 네이버에서 결제가 끝났으니 "예약 완료" (2026-11-27 사용자 요청) */
  /** 인재개발원 행사 꽃이면 앞으로 나갈 문자·전달 방법 안내를 붙임 (2026-12-04 사용자 요청) */
  paymentConfirmed: (ordererName: string, dateKey: string, time: string, receipt: string, bank: boolean, pickup: boolean, naver = false, institute = false) => {
    const [, month, day] = dateKey.split("-").map(Number);
    const done = naver ? "완료되었습니다" : `${bank ? "입금" : "결제"} 확인되었습니다`;
    const guide = institute
      ? "\n[인재개발원 꽃 안내]\n- 행사 전날 밤 완성 사진을 보내드립니다.\n- 행사 당일 오전 10시 배송 완료 문자를 보내드립니다.\n- 받는 분께는 행사 전날과 당일 아침 두 번 배송 예정 문자를 보내드리고, 새순에서 직접 전달해 드립니다."
      : "";
    return `안녕하세요 새순입니다. ${ordererName}님 ${month}/${day} ${hourLabel(time)} 예약 ${done}. (접수번호 ${receipt})${pickup && !institute ? `\n\n예약 시간 전에 완성 사진을 문자로 보내드립니다.\n사진을 받으신 후에는 24시간 언제든 편하신 시간에 찾아가시면 됩니다.\n예약 시간보다 조금 이르거나 늦으셔도 괜찮아요.\n매장 안 유리창 쪽(카운터 쪽) 무인 픽업 장소에서 찾아가 주세요.\n\n${pickupPlace}` : ""}${guide}
예약 조회: ${BOOKING_SITE_URL}/check
감사합니다.`;
  },
  /** 입금(결제) 기한 안내 — 접수 1시간 뒤·기한 3시간 전. 어떻게 내는지(guide)는 매장 계좌 / 토스 전용 계좌 / 예약 조회에서 결제 (unpaidGuide) */
  paymentReminder: (ordererName: string, dateKey: string, time: string, receipt: string, deadline: string, guide: UnpaidGuide) => {
    const [, month, day] = dateKey.split("-").map(Number);
    const subject = guide.verb === "입금" ? "입금이" : "결제가";
    return `안녕하세요 새순입니다. ${ordererName}님 ${month}/${day} ${hourLabel(time)} 예약(접수번호 ${receipt}) ${subject} 아직 확인되지 않았어요. ${deadline}까지 ${subject} 확인되지 않으면 예약이 자동 취소됩니다.
${guide.lines}
${guide.tail}`;
  },
  /** 관리자 [입금 요청 문자] — 자동 취소 대상이 아닌 예약(매장 예약·카드 등)용, 기한 줄 없음 (2026-12-02 사용자 요청) */
  paymentRequest: (ordererName: string, dateKey: string, time: string, receipt: string, guide: UnpaidGuide) => {
    const [, month, day] = dateKey.split("-").map(Number);
    const subject = guide.verb === "입금" ? "입금이" : "결제가";
    return `안녕하세요 새순입니다. ${ordererName}님 ${month}/${day} ${hourLabel(time)} 예약(접수번호 ${receipt}) ${subject} 아직 확인되지 않았어요. 아래 안내대로 ${guide.verb} 부탁드립니다.
${guide.lines}
${guide.tail}`;
  },
  autoCanceled: (ordererName: string, dateKey: string, time: string, receipt: string, deadline: string, verb: UnpaidGuide["verb"] = "입금") => {
    const [, month, day] = dateKey.split("-").map(Number);
    const subject = verb === "입금" ? "입금이" : "결제가";
    return `안녕하세요 새순입니다. ${ordererName}님의 ${month}/${day} ${hourLabel(time)} 예약(접수번호 ${receipt})은 ${verb} 기한(${deadline})까지 ${subject} 확인되지 않아 자동 취소되었습니다. 다시 예약하시려면 ${BOOKING_SITE_URL} 문의: ${businessInfo.phone}`;
  },
  /**
   * 취소 완료 + (입금된 예약이면) 환불 기한 안내 (2026-12-26 사용자 요청 — 그전엔 입금된 예약이면 "환불도 완료"라고만 했음).
   * 환불을 아직 안 했으면 "○/○(요일)까지 환불" + "환불이 끝나면 다시 문자" — 매장이 [💸 환불 완료]를 누르면 환불 완료 문자가 따로 나감
   */
  canceled: (ordererName: string, dateKey: string, time: string, receipt: string, refund: CancelRefundInfo | null) => {
    const [, month, day] = dateKey.split("-").map(Number);
    const head = `안녕하세요 새순입니다. ${ordererName}님의 ${month}/${day} ${hourLabel(time)} 예약(접수번호 ${receipt}) 취소가 완료되었습니다.`;
    const tail = `문의: ${businessInfo.phone}`;
    if (!refund) return `${head} ${tail}`;
    if (refund.state === "done") {
      return [head, "환불도 완료되었습니다. 환불 금액이 들어오기까지 카드사·은행에 따라 며칠 걸릴 수 있습니다.", tail].join("\n");
    }
    const deadline = shortDateLabel(refund.deadline);
    const lines =
      refund.where === "naver"
        ? ["네이버 예약은 네이버에서 결제하신 수단으로 환불됩니다. 결제 수단에 따라 영업일 3~7일 걸릴 수 있어요."]
        : refund.where === "paypal"
          ? [`결제 금액은 PayPal로 ${deadline}까지 환불해 드립니다.`]
          : refund.where === "card"
          ? [
            `결제하신 카드는 ${deadline}까지 결제 취소(환불)해 드립니다.`,
            "카드사에 따라 취소 내역이 보이기까지 영업일 3~7일 걸릴 수 있어요.",
          ]
        : [
            `결제 금액은 ${refund.bank ? `요청하신 ${refund.bank} 계좌로 ` : ""}${deadline}까지 환불해 드립니다. (취소일부터 영업일 ${REFUND_BUSINESS_DAYS}일 이내)`,
            ...(refund.where === "unknown" ? ["환불받으실 계좌를 아직 알려주지 않으셨다면 문자로 은행·계좌번호·예금주를 보내 주세요."] : []),
          ];
    return [head, "", "[환불 안내]", ...lines, "환불이 완료되면 다시 문자로 알려드릴게요.", "", tail].join("\n");
  },
};

/** 입금 전 예약에 "어떻게 내면 되는지" — 문자 본문 줄 + 마지막 줄 + "입금"/"결제" */
export type UnpaidGuide = { verb: "입금" | "결제"; lines: string; tail: string };

/**
 * 입금 전 예약의 결제 안내 (2026-12-26 토스 라이브 키를 켜며 사용자 요청 — 토스 예약에 매장 계좌를 안내하면 자동 확인이 안 됨):
 * - 토스 + 전용 계좌 발급됨 → 그 전용 계좌(입금하면 자동 확인)
 * - 토스 + 결제창을 닫음(계좌·카드 결제 전) → 예약 조회에서 [입금 계좌 받기]/[카드 결제하기]
 * - 그 밖(예전 방식 계좌이체·매장 예약 등) → 매장 계좌, "이미 입금하셨다면 알려 주세요"
 */
export function unpaidGuide(reservation: Pick<StoredReservation, "request"> & Partial<Pick<StoredReservation, "payment">>): UnpaidGuide {
  const { request } = reservation;
  const amount = `금액: ${request.totalPrice.toLocaleString("ko-KR")}원`;
  const ask = `문의: ${businessInfo.phone}`;
  // 매장 결제 — 매장에 와서 단말기로 (2026-12-30 사용자 요청)
  if (isStorePayment(request)) {
    return {
      verb: "결제",
      lines: `매장에 오셔서 카드 단말기로 결제해 주세요.\n매장: ${businessInfo.address} (24시간, 직원 있는 시간 월~금 9~17시)\n${amount}`,
      tail: `이미 결제하셨다면 ${businessInfo.phone}으로 알려 주세요.`,
    };
  }
  if (request.tossPayment) {
    const account = reservation.payment?.status === "WAITING_FOR_DEPOSIT" ? reservation.payment.virtualAccount : null;
    if (account) {
      return {
        verb: "입금",
        lines: `입금 계좌: ${tossBankName(account.bankCode)} ${account.accountNumber} (이 예약 전용 계좌)\n${amount} (금액이 같아야 입금돼요)\n입금하시면 자동으로 확인돼요.`,
        tail: ask,
      };
    }
    const bank = request.paymentMethod === "bank";
    return {
      verb: bank ? "입금" : "결제",
      lines: `예약 조회 화면에서 [${bank ? ko.toss.payNowBank : ko.toss.payNow}]를 눌러 ${bank ? "이 예약 전용 입금 계좌를 받아 주세요" : "결제를 마쳐 주세요"}.\n예약 조회: ${BOOKING_SITE_URL}/check (예약자 성함·연락처로 조회)\n${amount}`,
      tail: ask,
    };
  }
  return {
    verb: "입금",
    lines: `입금 계좌: ${ko.bankCard.bank} ${bankAccount.number} ${bankAccount.holder}\n${amount}`,
    tail: `이미 입금하셨다면 ${businessInfo.phone}으로 알려 주세요.`,
  };
}

/** 문자에 적을 입금(결제) 기한 — 토스 전용 계좌가 매장 기한보다 먼저 닫히면(시간 단위 내림) 그 시각 */
function unpaidDeadline(reservation: Parameters<typeof paymentDeadline>[0]) {
  const deadline = paymentDeadline(reservation);
  const due = reservation.payment?.status === "WAITING_FOR_DEPOSIT" ? reservation.payment.virtualAccount?.dueDate : undefined;
  const dueAt = due ? new Date(`${due.slice(0, 19)}+09:00`) : null;
  return dueAt && !Number.isNaN(dueAt.getTime()) && dueAt < deadline ? dueAt : deadline;
}

/**
 * 관리자가 직접 보내는 입금 요청 문자 기본 문구 — 자동 취소 대상이고 기한이 아직이면 기한 안내 문구,
 * 아니면 기한 없는 입금 부탁 문구 (2026-12-02 사용자 요청)
 */
export function paymentRequestSmsText(
  reservation: Pick<StoredReservation, "id" | "createdAt" | "status" | "request"> &
    Partial<Pick<StoredReservation, "adminMemo" | "cancelRequest" | "payment">>,
  now: Date,
) {
  const { request } = reservation;
  const receipt = reservation.id.slice(0, 8).toUpperCase();
  const guide = unpaidGuide(reservation);
  if (isAutoCancelTarget(reservation)) {
    const deadline = unpaidDeadline(reservation);
    if (deadline > now) {
      return autoSmsText.paymentReminder(request.ordererName, request.date, request.time, receipt, formatDeadline(deadline), guide);
    }
  }
  return autoSmsText.paymentRequest(request.ordererName, request.date, request.time, receipt, guide);
}

/** 언제부터 언제까지 보낼 수 있는지 — 시작 전이거나 마감이 지나면 안 보냄 */
type Window = { from: Date; until: Date };

function inWindow(now: Date, window: Window) {
  return now >= window.from && now < window.until;
}

/** 문자 하나 + 보낼 수 있는 때 */
type Planned = AutoSms & { window: Window };

/**
 * 이 예약에 보낼 수 있는 자동 문자 전부 (때가 아닌 것도 포함) — 화면·시험용.
 * 지금 보낼 것만 고르려면 getDueAutoSms
 */
export function planAutoSms(reservation: AutoSmsReservation): Planned[] {
  const { request } = reservation;
  const orderer = toKoreanMobile(request.ordererPhone);
  const at = kst(request.date, getSlotHour(request.time));
  const prevDay = addDaysToKey(request.date, -1);
  const plans: Planned[] = [];
  // 네이버 예약에서 옮겨 온 예약도 똑같이 자동 문자를 보냄 (2026-11-26 사용자 요청 — 처음엔 안 보내기로 했다가 바꿈)

  if (reservation.status === "canceled") {
    const canceledAt = new Date(reservation.updatedAt);
    if (orderer && new Date(reservation.createdAt) >= new Date(AUTO_SMS_START)) {
      plans.push({
        kind: "canceled",
        phoneNumber: orderer,
        text: wasAutoCanceled(reservation)
          ? autoSmsText.autoCanceled(
              request.ordererName,
              request.date,
              request.time,
              reservation.id.slice(0, 8).toUpperCase(),
              formatDeadline(paymentDeadline(reservation)),
              (request.tossPayment || isStorePayment(request)) && request.paymentMethod !== "bank" ? "결제" : "입금",
            )
          : autoSmsText.canceled(
              request.ordererName,
              request.date,
              request.time,
              reservation.id.slice(0, 8).toUpperCase(),
              cancelRefundInfo(reservation, canceledAt),
            ),
        withPhoto: false,
        window: { from: canceledAt, until: new Date(canceledAt.getTime() + CANCEL_NOTICE_HOURS * HOUR) },
      });
    }
    return plans;
  }

  // 입금 전 계좌이체·토스 결제 전 예약 — 입금 기한 3시간 전 안내 (기한이 지나면 server/autoCancel이 취소, 2026-11-30 사용자 요청)
  // 토스 예약은 전용 계좌 또는 예약 조회에서 결제하라고 안내 (2026-12-26, unpaidGuide)
  if (orderer && isAutoCancelTarget(reservation)) {
    const text = autoSmsText.paymentReminder(
      request.ordererName,
      request.date,
      request.time,
      reservation.id.slice(0, 8).toUpperCase(),
      formatDeadline(unpaidDeadline(reservation)),
      unpaidGuide(reservation),
    );
    // 접수 1시간 뒤에도 입금 전이면 입금 요청 (2026-12-15 사용자 요청)
    const requestWindow = paymentRequestWindow(reservation);
    if (requestWindow) plans.push({ kind: "paymentRequest", phoneNumber: orderer, text, withPhoto: false, window: requestWindow });
    plans.push({ kind: "paymentReminder", phoneNumber: orderer, text, withPhoto: false, window: paymentReminderWindow(reservation) });
  }
  if (!PAID_STATUSES.includes(reservation.status)) return plans;

  // 전달 완료 → 받는 날 다음 날 후기 부탁 (2026-12-30 사용자 요청)
  if (orderer && wantsReviewSms(reservation)) {
    plans.push({
      kind: "reviewRequest",
      phoneNumber: orderer,
      text: reviewRequestSmsText(request.ordererName),
      withPhoto: false,
      window: reviewSmsWindow(request),
    });
  }

  // 입금·결제 확인 안내 — 확인된 뒤 받는 시간 전까지 한 번 (같은 예약·번호는 auto_sms_log로 한 번만)
  if (orderer) {
    const created = new Date(reservation.createdAt);
    const start = new Date(PAYMENT_SMS_START);
    plans.push({
      kind: "paymentConfirmed",
      phoneNumber: orderer,
      text: autoSmsText.paymentConfirmed(
        request.ordererName,
        request.date,
        request.time,
        reservation.id.slice(0, 8).toUpperCase(),
        request.paymentMethod === "bank",
        request.receiveMethod === "pickup",
        // 기업 후불도 입금 전이라 "예약 완료되었습니다" (2026-12-04 사용자 요청)
        Boolean(request.naver || request.postpaid),
        Boolean(getInstituteEvent(request)),
      ),
      withPhoto: false,
      window: { from: created > start ? created : start, until: at },
    });
  }

  const institute = getInstituteEvent(request);
  const delivery = request.receiveMethod === "delivery";
  // 수동으로 [지금 문자 보내기]를 눌렀으면(안내 문자 보냄 표시) 사진 문자는 자동으로 다시 안 보냄
  const manualSent = reservation.reminderSentAt !== null;
  // 픽업·일반 배송 사진 문자 시작 — 받는 시간 PHOTO_LEAD_HOURS(4)시간 전(2026-12-06 사용자 요청, 그전 2시간), 오전 11시 전 예약은 전날 17시
  const photoFrom = getSlotHour(request.time) < 11 ? kst(prevDay, 17) : new Date(at.getTime() - PHOTO_LEAD_HOURS * HOUR);

  if (institute) {
    const congrats = institute.kind === "instituteLongCourse" ? "수료를" : "승진을";
    if (orderer && !manualSent) {
      plans.push({
        kind: "instituteOrdererPhoto",
        phoneNumber: orderer,
        text: autoSmsText.instituteOrdererPhoto(reservation.id, request.date),
        withPhoto: true,
        window: { from: kst(prevDay, 20), until: at },
      });
    }
    for (const recipient of recipientsOf(reservation)) {
      if (!recipient.phone) continue;
      plans.push(
        {
          kind: "instituteRecipientEve",
          phoneNumber: recipient.phone,
          // 문자 속 시각도 예약 시간(네이버 7·9시 등)과 상관없이 아침 8시 (2026-11-27 사용자 요청)
          text: autoSmsText.instituteRecipient(congrats, request.date, INSTITUTE_DELIVERY_TIME, request.ordererName),
          withPhoto: false,
          window: { from: kst(prevDay, 20), until: kst(prevDay, RECIPIENT_EVE_UNTIL_HOUR) },
        },
        {
          kind: "instituteRecipientDay",
          phoneNumber: recipient.phone,
          text: autoSmsText.instituteRecipient(congrats, request.date, INSTITUTE_DELIVERY_TIME, request.ordererName),
          withPhoto: false,
          // 예약 시간(네이버 7·9시 등)과 상관없이 당일 아침 8시에 한꺼번에 (2026-11-27 사용자 요청)
          window: { from: kst(request.date, 8), until: kst(request.date, 9) },
        },
      );
    }
    // 기사님이 배송하면(수락) 기사님 배송 완료 사진 문자가 대신 나감 — 두 번 안 가게 (2026-12-30 사용자 요청)
    const driverSends = request.courier?.answer === "accepted" || Boolean(request.courier?.deliveredSmsAt);
    if (orderer && !driverSends) {
      plans.push({
        kind: "instituteOrdererDone",
        phoneNumber: orderer,
        text: autoSmsText.instituteOrdererDone(request.date),
        withPhoto: false,
        window: { from: kst(request.date, 10), until: kst(request.date, 13) },
      });
    }
  } else if (delivery) {
    // 일반 배송도 예약자에게 완성 사진 — 픽업과 같은 때(받는 시간 4시간 전, 오전 11시 전 예약은 전날 17시) (2026-11-27 사용자 요청)
    if (orderer && !manualSent) {
      plans.push({
        kind: "deliveryPhoto",
        phoneNumber: orderer,
        text: autoSmsText.deliveryPhoto(reservation.id, request.date),
        withPhoto: true,
        window: { from: photoFrom, until: at },
      });
    }
    for (const recipient of recipientsOf(reservation)) {
      if (!recipient.phone || recipient.phone === orderer) continue;
      plans.push({
        kind: "deliveryRecipient",
        phoneNumber: recipient.phone,
        text: autoSmsText.deliveryRecipient(recipient.name),
        withPhoto: false,
        window: { from: new Date(at.getTime() - HOUR), until: at },
      });
    }
  } else if (orderer && !manualSent) {
    plans.push({
      kind: "pickupPhoto",
      phoneNumber: orderer,
      text: autoSmsText.pickupPhoto(reservation.id, request.date, request.time),
      withPhoto: true,
      window: { from: photoFrom, until: at },
    });
  }

  // 받는 분께 안내 문자를 보내는 예약(인재개발원·배송)인데 받는 분 연락처가 없음 → 예약자에게 남겨 달라고
  if ((institute || delivery) && orderer) {
    const missing = recipientsOf(reservation).filter(
      (recipient) => !recipient.phone && recipient.name !== request.ordererName.trim(),
    );
    if (missing.length > 0) {
      plans.push({
        kind: "recipientPhoneMissing",
        phoneNumber: orderer,
        text: autoSmsText.recipientPhoneMissing(missing.map((recipient) => recipient.name).filter(Boolean).join(", ")),
        withPhoto: false,
        window: { from: new Date(reservation.createdAt), until: at },
      });
    }
  }
  return plans;
}

/**
 * 중복 접수 — 같은 예약자 연락처·같은 받는 날에 입금·결제 확인된 다른 예약이 있으면, 입금 전 예약에는
 * 입금 요청·기한 안내·자동 취소 안내 문자를 보내지 않음 (2026-12-15 사용자 요청: 손님이 고쳐서 다시 신청하고
 * 나중 것만 입금했는데 앞 예약으로 입금 요청 문자가 나감). 찾으면 그 입금된 예약, 없으면 null
 */
export const DUPLICATE_SKIP_KINDS: AutoSmsKind[] = ["paymentRequest", "paymentReminder"];

export function findPaidTwin<T extends Pick<StoredReservation, "id" | "status" | "request">>(
  reservation: Pick<StoredReservation, "id" | "request">,
  others: T[],
): T | null {
  return (
    others.find(
      (other) =>
        other.id !== reservation.id &&
        PAID_STATUSES.includes(other.status) &&
        other.request.date === reservation.request.date &&
        isSamePhone(other.request.ordererPhone, reservation.request.ordererPhone),
    ) ?? null
  );
}

/** 중복 접수일 때 안 보내는 문자인가 — 입금 요청·기한 안내, 그리고 자동 취소 안내 */
export function skipsForDuplicate(reservation: AutoSmsReservation, sms: Pick<AutoSms, "kind">) {
  return DUPLICATE_SKIP_KINDS.includes(sms.kind) || (sms.kind === "canceled" && wasAutoCanceled(reservation));
}

/** 지금 보낼 때가 된 자동 문자 */
export function getDueAutoSms(reservation: AutoSmsReservation, now: Date): AutoSms[] {
  return planAutoSms(reservation)
    .filter((plan) => inWindow(now, plan.window))
    .map((plan): AutoSms => ({
      kind: plan.kind,
      phoneNumber: plan.phoneNumber,
      // 완성 사진 문자엔 꽃다발 주의사항 (2026-12-23 사용자 요청)
      text: plan.withPhoto ? withBouquetCare(plan.text, reservation.request) : plan.text,
      withPhoto: plan.withPhoto,
    }));
}

/** 자동 문자를 살펴볼 받는 날짜 — 어제(다음 날 후기 부탁)·오늘·내일 (전날 저녁 문자 때문에 내일까지) */
export function autoSmsDates(now: Date) {
  const today = toNowInTimeZone(now).dateKey;
  return [addDaysToKey(today, -1), today, addDaysToKey(today, 1)];
}

/** 매장 텔레그램에 쓰는 이름 */
export const autoSmsKindLabel: Record<AutoSmsKind, string> = {
  pickupPhoto: "픽업 사진 문자",
  deliveryPhoto: "배송 사진 문자(예약자)",
  instituteOrdererPhoto: "인재개발원 사진 문자(예약자)",
  instituteRecipientEve: "인재개발원 전날 안내(받는 분)",
  instituteRecipientDay: "인재개발원 당일 안내(받는 분)",
  instituteOrdererDone: "인재개발원 배송 완료(예약자)",
  deliveryRecipient: "배송 안내(받는 분)",
  recipientPhoneMissing: "받는 분 연락처 요청(예약자)",
  canceled: "취소 완료·환불 안내(예약자)",
  paymentConfirmed: "입금·결제 확인 안내(예약자)",
  paymentReminder: "입금 기한 안내 — 아직 입금 확인 전(예약자)",
  paymentRequest: "입금 요청 — 접수 1시간 뒤 입금 전(예약자)",
  reviewRequest: "후기 부탁(예약자)",
};

/**
 * 관리자가 예약 내용을 고쳤을 때 예약자에게 보내는 안내 문자 (2026-12-02 사용자 요청).
 * 바뀐 칸 이름만 적고(값은 예약 조회에서), 날짜·시간·금액이 바뀌었으면 새 값을 함께. 바뀐 게 없으면 null
 */
export function buildEditedSmsText(before: StoredReservation["request"], after: StoredReservation["request"], receipt: string) {
  const labels: string[] = [];
  const add = (changed: boolean, label: string) => {
    if (changed && !labels.includes(label)) labels.push(label);
  };
  const dateChanged = before.date !== after.date || before.time !== after.time;
  add(dateChanged, "받는 날짜·시간");
  const toPickup = before.receiveMethod !== after.receiveMethod && after.receiveMethod === "pickup";
  add(before.receiveMethod !== after.receiveMethod, toPickup ? "받는 방법(배송 → 매장 픽업)" : "받는 방법(매장 픽업 → 배송)");
  add(before.ordererName !== after.ordererName || before.ordererPhone !== after.ordererPhone, "예약자 정보");
  const productKey = (request: StoredReservation["request"]) =>
    JSON.stringify([request.items, request.chocolates ?? []]);
  add(productKey(before) !== productKey(after), "상품");
  after.deliveries.forEach((next, index) => {
    const old = before.deliveries[index];
    if (!old) return;
    add(old.recipientName !== next.recipientName || old.recipientPhone !== next.recipientPhone, "받는 분 정보");
    add(!toPickup && old.recipientAddress !== next.recipientAddress, "배송지");
    add(
      old.messageType !== next.messageType ||
        old.memo !== next.memo ||
        old.ribbonLeft !== next.ribbonLeft ||
        old.ribbonRight !== next.ribbonRight ||
        old.blackboard !== next.blackboard,
      "메시지",
    );
    add(old.topperSender !== next.topperSender || old.topperCourse !== next.topperCourse, "토퍼 문구");
  });
  add(!toPickup && JSON.stringify(before.orchidDelivery) !== JSON.stringify(after.orchidDelivery), "호접난 식당");
  const priceChanged = before.totalPrice !== after.totalPrice;
  add(priceChanged, "금액");
  if (labels.length === 0) return null;

  const [, month, day] = after.date.split("-").map(Number);
  return [
    `안녕하세요 새순입니다. ${after.ordererName}님 예약(접수번호 ${receipt}) 내용이 변경되었습니다.`,
    `변경: ${labels.join(", ")}`,
    ...(dateChanged ? [`변경된 일시: ${month}/${day} ${hourLabel(after.time)}`] : []),
    ...(priceChanged ? [`변경된 금액: ${ko.format.price(after.totalPrice)}`] : []),
    ...(toPickup ? [pickupPlace] : []),
    `예약 조회: ${BOOKING_SITE_URL}/check`,
    `문의: ${businessInfo.phone}`,
  ].join("\n");
}

/**
 * 환불 완료 안내 문자 — 관리자가 "환불 완료"를 표시할 때 예약자에게 (2026-12-02 사용자 요청).
 * 금액은 적지 않음(일부 환불일 수 있어서), 손님이 적어 준 환불 은행이 있으면 "○○은행 계좌로"
 */
export function buildRefundCompletedSmsText(
  reservation: Pick<StoredReservation, "id" | "request" | "cancelRequest"> & Partial<Pick<StoredReservation, "payment">>,
) {
  const { request } = reservation;
  const [, month, day] = request.date.split("-").map(Number);
  const receipt = reservation.id.slice(0, 8).toUpperCase();
  const bank = reservation.cancelRequest?.refundBank?.trim();
  // 토스로 카드 결제한 예약은 계좌가 아니라 카드 결제 취소로 돌려받음 (2026-12-26 토스 라이브)
  const tossCard = Boolean(request.tossPayment && reservation.payment?.approvedAt && !reservation.payment.virtualAccount);
  const where = tossCard ? "결제하신 카드로 " : bank ? `요청하신 ${bank} 계좌로 ` : "";
  return [
    `안녕하세요 새순입니다. ${request.ordererName}님 ${month}/${day} ${hourLabel(request.time)} 예약(접수번호 ${receipt}) ${where}환불이 완료되었습니다.`,
    ...(tossCard ? [`카드사에 따라 취소 내역이 보이기까지 며칠 걸릴 수 있어요.`] : []),
    `확인 부탁드리며, 다음에 다시 찾아주세요. 감사합니다.`,
    `문의: ${businessInfo.phone}`,
  ].join("\n");
}
