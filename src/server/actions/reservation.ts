"use server";

import { after } from "next/server";
import { DEFAULT_LOCALE, isLocale, messages } from "@/i18n";
import { isAutoCancelTarget, paymentDeadline } from "@/lib/autoCancel";
import { TOSS_CHECKOUT_PAUSED } from "@/data/reservationOptions";
import { isPickupTimeAllowed, needsDeliveryQuote, quoteAddresses, quoteAddressTotals, withDeliveryQuote } from "@/lib/deliveryQuote";
import { validateReservationRequest } from "@/lib/reservationValidation";
import { toNowInTimeZone } from "@/lib/time";
import { buildTossCheckout, readyPaymentRecord, toTossOrderId, type TossCheckout } from "@/lib/tossPayment";
import type { ReservationRequest } from "@/types/reservation";
import { getKakaoQuickEnv, getSiteOrigin, getSupabaseEnv, getTossEnv } from "../env";
import { computeDeliveryQuote } from "../kakaoQuick";
import { syncReservationToNotionById } from "../notion";
import { notifyNewReservation } from "../notify";
import { insertReservation } from "../reservations";

/**
 * 신청 결과 — 성공이면 접수 id와 서버에서 다시 계산한 예약 내용, 실패면 고객 언어로 된 안내 문구.
 * toss: 온라인 결제 예약이면 바로 열 결제창 정보 (아니면 null)
 */
export type SubmitReservationResult =
  | { ok: true; id: string; request: ReservationRequest; toss: TossCheckout | null; paymentDeadline: string | null }
  | { ok: false; message: string };

/**
 * 고객 신청서 저장 — 누구나 부를 수 있는 서버 함수이므로 브라우저에서 온 값은 믿지 않고 전부 다시 검사한다.
 * (금액은 상품 데이터로 재계산, 날짜·시간은 한국 시각으로 재확인, 개인정보 동의 필수)
 */
export async function submitReservation(input: unknown): Promise<SubmitReservationResult> {
  const rawLocale = typeof input === "object" && input !== null ? (input as { locale?: unknown }).locale : undefined;
  const t = messages[isLocale(rawLocale) ? rawLocale : DEFAULT_LOCALE];

  // 설정 전에는 가짜 완료 화면 대신 전화·네이버 예약 안내
  if (!getSupabaseEnv()) return { ok: false, message: t.submit.unavailable };

  const submittedAt = new Date();
  const toss = getTossEnv();
  const result = validateReservationRequest(input, toNowInTimeZone(submittedAt), submittedAt, {
    // 시험 키(토스 심사 중)는 심사용 주소에서 보낸 신청에만 켬 — 일반 손님이 돈이 안 나가는 시험 결제를 하지 않게
    // TOSS_CHECKOUT_PAUSED면 일반 손님은 예전 방식, ?toss=test 주소에서만 켬 (2026-12-26 라이브 키 확인용 — 사장님 소액 시험)
    tossEnabled:
      toss !== null &&
      ((!toss.testMode && !TOSS_CHECKOUT_PAUSED) || (input as { tossReview?: unknown } | null)?.tossReview === true),
  });
  if (!result.ok) return result;

  // 카카오퀵 배송비 (2026-12-29 사용자 요청) — 손님이 화면에서 본 금액과 서버가 다시 계산한 금액이 같아야 저장.
  // 카카오·주소 검색이 안 되면 배송비 없이 저장(예전처럼 매장이 문자로 안내)
  let request = result.request;
  const quick = getKakaoQuickEnv();
  const extra = (typeof input === "object" && input !== null ? input : {}) as Record<string, unknown>;
  if (quick && (quick.live || extra.quickReview === true) && needsDeliveryQuote(request)) {
    const pickupTime = typeof extra.deliveryPickupTime === "string" ? extra.deliveryPickupTime : "";
    const now = toNowInTimeZone(submittedAt);
    if (!isPickupTimeAllowed(request.date, request.time, pickupTime, now)) {
      return { ok: false, message: t.deliveryQuote.pickupInvalid };
    }
    const quoted = await computeDeliveryQuote({
      date: request.date,
      receiveTime: request.time,
      pickupTime,
      addresses: quoteAddresses(request.deliveries),
      orderTotal: request.totalPrice,
      addressTotals: quoteAddressTotals(request.deliveries, request.totalPrice),
      now,
    });
    if (quoted.ok) {
      const shown = typeof extra.deliveryFeeShown === "number" ? extra.deliveryFeeShown : null;
      if (shown !== quoted.quote.fee) {
        return { ok: false, message: t.deliveryQuote.changed(t.format.price(quoted.quote.fee)) };
      }
      request = withDeliveryQuote(request, quoted.quote);
    }
  }

  try {
    // 온라인 결제 예약은 주문번호에 예약 id가 들어가므로 id를 먼저 정해 결제 기록과 함께 저장
    let checkout: TossCheckout | null = null;
    let id: string;
    if (toss && request.tossPayment) {
      id = crypto.randomUUID();
      const orderId = toTossOrderId(id, submittedAt.getTime().toString(36));
      checkout = buildTossCheckout(id, request, toss.clientKey, orderId, submittedAt);
      await insertReservation(request, {
        id,
        payment: readyPaymentRecord(orderId, request.totalPrice, submittedAt),
      });
    } else {
      id = await insertReservation(request);
    }
    // 매장 알림·노션 표는 손님 완료 화면을 기다리게 하지 않도록 응답 뒤에 보냄 (실패해도 예약은 그대로)
    after(() => notifyNewReservation(id, request, getSiteOrigin()));
    after(() => syncReservationToNotionById(id));
    // 입금 기한(자동 취소, lib/autoCancel) — 완료 화면에 "○일 ○시까지 입금해 주세요" (대상 아니면 null)
    const unpaid = { createdAt: submittedAt.toISOString(), status: "received" as const, request: request };
    const paymentDeadlineAt = isAutoCancelTarget(unpaid) ? paymentDeadline(unpaid).toISOString() : null;
    return { ok: true, id, request: request, toss: checkout, paymentDeadline: paymentDeadlineAt };
  } catch (error) {
    // 고객 정보는 남기지 않고 오류 종류만 서버 로그에
    console.error("[submitReservation] 저장 실패", error instanceof Error ? error.message : error);
    return { ok: false, message: t.submit.failed };
  }
}

