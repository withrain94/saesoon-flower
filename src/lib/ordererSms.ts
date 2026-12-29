import { bookingSiteUrl, businessInfo, storeContact } from "@/data/shop";
import { formatAdminDate, formatAdminTime, summarizeItems } from "@/lib/adminFormat";
import type { ReservationRequest } from "@/types/reservation";

/**
 * 관리자 [지금 문자 보내기] — 예약자에게 보내는 안내 문자 (매장 안드로이드 폰의 SMS Gate 앱으로 발송).
 * 기본 문구만 만들고, 관리자가 보내기 전에 고칠 수 있음.
 */

/** 문자 한 통 최대 글자 (장문 문자도 너무 길면 휴대폰에서 여러 통으로 나뉨) */
export const MAX_SMS_TEXT = 1000;

/** 완성 사진 보기 주소 — 손님이 문자 속 링크로 열어 보는 화면 (/photo/예약id) */
export function completionPhotoPageUrl(reservationId: string) {
  return `${bookingSiteUrl}/photo/${reservationId}`;
}

/**
 * 기사님 배송 완료 문자 (2026-12-30 사용자 요청) — 기사님이 배송 완료 사진을 처음 올리면 주문자에게 사진과 함께.
 * 날짜는 "12/30"처럼 정확한 날짜 (자동 문자와 같은 규칙)
 */
export function buildDriverDeliveredSmsText(request: Pick<ReservationRequest, "ordererName" | "date">, reservationId: string) {
  const [, month, day] = request.date.split("-").map(Number);
  const name = request.ordererName.trim();
  return [
    `안녕하세요 새순입니다. ${name ? `${name}님, ` : ""}${month}/${day} 예약하신 꽃이 배송 완료되었습니다. 배송 완료 사진 보내드립니다.`,
    `사진 크게 보기: ${completionPhotoPageUrl(reservationId)}`,
    "감사합니다.",
  ].join("\n");
}

/** 기본 안내 문구 — 완성 사진이 있으면 "준비됐어요" + 사진 보기 링크 (여러 장이면 나머지는 링크에서 보라고) */
/**
 * 꽃다발 주의사항 — 완성 사진 문자에 같이 (2026-12-23 사용자 요청).
 * 꽃다발(초콜릿·치이카와 꽃다발 포함)이 든 예약만
 */
export const BOUQUET_CARE_LINES = [
  "[꽃다발 주의사항]",
  "- 물처리가 되어 있으니 거꾸로 뒤집거나 눕히지 마세요. 기울이는 건 괜찮아요.",
  "- 보관하실 때는 난방을 안 하는 서늘한 곳에 보관해 주세요.",
];

export function hasBouquet(request: Pick<ReservationRequest, "items">) {
  return request.items.some((item) => item.category === "bouquet" || item.category === "doll");
}

/** 사진 문자 글에 꽃다발 주의사항 넣기 — "사진 크게 보기" 줄 바로 앞 (그 줄이 없으면 끝에) */
export function withBouquetCare(text: string, request: Pick<ReservationRequest, "items">) {
  if (!hasBouquet(request)) return text;
  const care = BOUQUET_CARE_LINES.join("\n");
  const at = text.lastIndexOf("\n사진 크게 보기: ");
  return at < 0 ? `${text}\n\n${care}` : `${text.slice(0, at)}\n\n${care}${text.slice(at)}`;
}

export function buildOrdererSmsText(
  reservationId: string,
  request: ReservationRequest,
  { photoCount }: { photoCount: number },
) {
  const hasPhotos = photoCount > 0;
  const pickup = request.receiveMethod !== "delivery";
  const lines = [
    `[새순 꽃집] ${request.ordererName}님, ${hasPhotos ? "예약하신 꽃이 예쁘게 준비됐어요." : "예약하신 꽃 안내드려요."}`,
    "",
    `- ${pickup ? "픽업" : "배송"} 일시: ${formatAdminDate(request.date)} ${formatAdminTime(request.time)}`,
    `- 상품: ${summarizeItems(request)}`,
  ];
  if (pickup) {
    lines.push(`- 매장: ${businessInfo.address}`, "  (롯데프레시 옆, 상가주차장 입구쪽, 호반6차 정문앞)", `- 지도: ${storeContact.naverMapUrl}`);
    // 픽업 방법 안내 — 자동 문자와 같은 말 (2026-12-06 사용자 요청, 2026-12-12 24시간·이르거나 늦어도 됨 추가)
    lines.push(
      "",
      ...(hasPhotos ? ["사진을 받으신 후에는 24시간 언제든 편하신 시간에 찾아가시면 됩니다.", "예약 시간보다 조금 이르거나 늦으셔도 괜찮아요."] : []),
      "매장 안 유리창 쪽(카운터 쪽)에 있는 무인 픽업 장소에서 찾아가 주세요.",
    );
  }
  if (hasPhotos && hasBouquet(request)) lines.push("", ...BOUQUET_CARE_LINES);
  if (hasPhotos) {
    lines.push("");
    // 문자엔 사진 1장만 붙으니 나머지는 링크에서 (2026-12-19 사용자 요청)
    if (photoCount > 1) lines.push(`완성 사진 ${photoCount}장 중 대표 사진 1장만 문자로 보내드려요. 나머지 사진은 아래 링크에서 확인하실 수 있어요.`);
    lines.push(`완성 사진 ${photoCount > 1 ? "전체 " : ""}보기: ${completionPhotoPageUrl(reservationId)}`);
  }
  lines.push("", `문의: ${businessInfo.phone}`);
  return lines.join("\n");
}

/**
 * 받는 번호를 국제 형식으로 — "010-1234-5678" → "+821012345678", "+1 555-123" → "+1555123".
 * 휴대폰 번호로 볼 수 없으면 null
 */
export function toSmsPhoneNumber(phone: string) {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/[^0-9]/g, "");
  if (trimmed.startsWith("+")) return digits.length >= 8 && digits.length <= 15 ? `+${digits}` : null;
  if (/^01[016789][0-9]{7,8}$/.test(digits)) return `+82${digits.slice(1)}`;
  if (/^8201[016789][0-9]{7,8}$/.test(digits)) return `+${digits}`;
  return null;
}

/**
 * 휴대폰 기본 문자 앱을 여는 주소 (자동 발송이 안 될 때 예비용).
 * 아이폰은 "sms:번호&body=내용", 안드로이드는 "sms:번호?body=내용"이라야 내용이 채워짐
 */
export function smsAppLink(phone: string, text: string, { ios }: { ios: boolean }) {
  return `sms:${phone.replace(/[^0-9+]/g, "")}${ios ? "&" : "?"}body=${encodeURIComponent(text)}`;
}

/** 아이폰·아이패드인지 (아이패드는 PC처럼 "Macintosh"로 보이므로 터치 여부로 구분) */
export function isAppleMobile(userAgent: string, maxTouchPoints: number) {
  return /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && maxTouchPoints > 1);
}
