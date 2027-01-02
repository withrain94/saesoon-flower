"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { isReservationStatus } from "@/data/reservationStatus";
import { ko } from "@/i18n/ko";
import { getEventOn } from "@/data/events";
import { NOTION_SYNC_STATUSES, notionPageTitle } from "@/lib/notionReservation";
import type { ReservationRequest, StoredReservation } from "@/types/reservation";
import { buildEditedSmsText, buildRefundCompletedSmsText, toKoreanMobile } from "@/lib/autoSms";
import { formatReceiptNumber } from "@/lib/format";
import { applyProductEdit, productEditErrorText, type ProductEditInput } from "@/lib/productEdit";
import { toPickupRequest } from "@/lib/deliveryFee";
import { COURIER_COST_MAX, isCourierRequested } from "@/lib/courierSettlement";
import { courierDriverId, driverLabel } from "@/lib/drivers";
import { applyPostpaidInput, type PostpaidInput } from "@/lib/postpaid";
import { applyRecipientEdit, type RecipientEditInput } from "@/lib/recipientEdit";
import { ADMIN_HOME_PATH, ADMIN_LOGIN_PATH, isReservationId, requireAdmin } from "../auth";
import { sendDueAutoSms } from "../autoSms";
import { findDriver, readDrivers } from "../driverAccess";
import { notifyDriverInBackground } from "../driverNotify";
import { getAdminEmails, getSupabaseEnv } from "../env";
import { computeCourierCost, courierCostErrorText } from "../kakaoQuick";
import { toNowInTimeZone } from "@/lib/time";
import { sendSms } from "../sms";
import { removeReservationFromNotionDate, syncReservationToNotion, type NotionSyncResult } from "../notion";
import { getReservation, listCourierReservations, updateReservation } from "../reservations";
import { createAuthClient } from "../supabase";

/** 관리자 화면 폼 결과 — 실패하면 화면에 보여줄 문구, notice: 노션 올리기 결과 안내 */
export type AdminFormState = { error: string | null; savedAt?: number; notice?: string };

const ADMIN_MEMO_MAX = 2000;

/** 로그인 — 비밀번호가 맞아도 ADMIN_EMAILS에 없는 이메일이면 바로 로그아웃 */
export async function signIn(_prev: AdminFormState, formData: FormData): Promise<AdminFormState> {
  if (!getSupabaseEnv()) {
    return { error: "Supabase 설정이 아직 없어요. 환경변수를 넣은 뒤 다시 시도해 주세요." };
  }

  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "이메일과 비밀번호를 입력해 주세요." };

  const supabase = await createAuthClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: "이메일 또는 비밀번호가 맞지 않아요." };

  if (!getAdminEmails().includes(email)) {
    await supabase.auth.signOut();
    return { error: "관리자로 등록된 이메일이 아니에요." };
  }

  redirect(ADMIN_HOME_PATH);
}

export async function signOut() {
  if (getSupabaseEnv()) {
    const supabase = await createAuthClient();
    await supabase.auth.signOut();
  }
  redirect(ADMIN_LOGIN_PATH);
}

/** 진행 상태 바꾸기 */
export async function changeReservationStatus(id: string, status: string): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id) || !isReservationStatus(status)) return { error: "잘못된 요청이에요." };

  try {
    await updateReservation(id, { status });
  } catch {
    return { error: "상태를 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  const notice = await syncNotion(id, "status");
  // 입금 확인·취소(환불) 문자를 10분 자동 실행을 기다리지 않고 바로 보냄 (2026-11-26 사용자 요청, 같은 문자는 auto_sms_log로 한 번만)
  if (status === "confirmed" || status === "canceled") {
    after(async () => {
      try {
        await sendDueAutoSms();
      } catch {
        console.error("[auto-sms] 상태 변경 뒤 바로 보내기 실패 — 10분 자동 실행이 다시 보냄");
      }
    });
  }
  refresh();
  return { error: null, savedAt: Date.now(), notice };
}

/** 관리자 메모 저장 */
export async function saveAdminMemo(
  id: string,
  _prev: AdminFormState,
  formData: FormData,
): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };

  const memo = String(formData.get("adminMemo") ?? "").slice(0, ADMIN_MEMO_MAX);
  try {
    await updateReservation(id, { adminMemo: memo });
  } catch {
    return { error: "메모를 저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  const notice = await syncNotion(id, "memo");
  refresh();
  return { error: null, savedAt: Date.now(), notice };
}

/**
 * 상품·금액 고치기 (상세 화면, 2026-12-02 사용자 요청) — 규칙은 lib/productEdit. 손님 알림 없음, 저장 뒤 노션 표 맞춤.
 * 이미 결제된 금액과 달라지면 안내 문구로 알려줌 (차액 환불·추가 결제는 매장이 직접)
 */
export async function editReservationProducts(
  id: string,
  edit: ProductEditInput,
  notifyOrderer = false,
): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };

  const reservation = await getReservation(id).catch(() => null);
  if (!reservation) return { error: "예약을 불러오지 못했어요." };
  const applied = applyProductEdit(reservation.request, edit);
  if (!applied.ok) return { error: productEditErrorText[applied.code] };
  try {
    await updateReservation(id, { request: applied.request });
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }

  const total = applied.request.totalPrice;
  const changed = total !== reservation.request.totalPrice;
  const payment = reservation.payment;
  const warnings = [
    changed && reservation.request.naver ? "⚠️ 네이버에서 결제된 금액은 바뀌지 않아요 — 차액은 네이버·매장에서 직접 처리해 주세요." : "",
    changed && payment?.status === "DONE" && payment.amount !== total
      ? `⚠️ 토스로 이미 ${ko.format.price(payment.amount)} 결제됐어요 — 차액은 직접 처리해 주세요.`
      : "",
    changed && payment && payment.status !== "DONE" && !payment.canceledAt
      ? "⚠️ 토스 결제창(입금 계좌)이 예전 금액으로 열려 있어요 — 손님이 예전 금액으로 결제하면 승인이 안 될 수 있어요."
      : "",
    changed && !reservation.request.naver && !payment && reservation.status !== "received" && reservation.status !== "canceled"
      ? "⚠️ 이미 입금·결제 확인된 예약이에요 — 받은 금액과 차액을 확인해 주세요."
      : "",
  ];
  const smsNotice = notifyOrderer ? await sendEditedSms(reservation, applied.request) : undefined;
  const notice = [await syncNotion(id, "status"), smsNotice, ...warnings].filter(Boolean).join(" ");
  refresh();
  return { error: null, savedAt: Date.now(), notice: notice || undefined };
}

/**
 * 관리자가 고친 뒤 예약자에게 "예약 내용이 변경되었습니다" 문자 (2026-12-02 사용자 요청) — 고친 뒤의 예약자 번호로, 한국 휴대폰만.
 * 매장 폰(SMS Gate)에 접수만 확인하고 바로 돌아옴. 결과를 한 줄 안내로 돌려줌
 */
async function sendEditedSms(reservation: StoredReservation, after: ReservationRequest) {
  if (reservation.status === "canceled") return "취소된 예약이라 주문자 문자는 보내지 않았어요.";
  const text = buildEditedSmsText(reservation.request, after, formatReceiptNumber(reservation.id));
  if (!text) return undefined;
  const phoneNumber = toKoreanMobile(after.ordererPhone);
  if (!phoneNumber) return "주문자 번호가 한국 휴대폰 번호가 아니라 문자는 보내지 않았어요.";
  try {
    const result = await sendSms({ phoneNumber, text, waitForResult: false });
    if (result.state === "notConfigured") return "문자 설정(SMS Gate)이 없어 주문자 문자는 보내지 않았어요.";
    if (result.state === "failed") return `주문자 문자를 보내지 못했어요 (${result.error}).`;
    return "주문자에게 변경 안내 문자를 보냈어요 📱";
  } catch {
    return "주문자 문자를 보내지 못했어요. 매장 폰을 확인해 주세요.";
  }
}

/** 행사 날(승진식 등)로 옮기거나 행사 날에서 빼면 토퍼·"행사 꽃" 답이 날짜와 안 맞을 수 있어 알려줌 */
function describeEventMove(before: ReservationRequest, after: ReservationRequest) {
  const oldEvent = getEventOn(before.date);
  const newEvent = getEventOn(after.date);
  if (newEvent?.topperCategories.length && !after.forEvent) {
    return "⚠️ 행사 날로 옮겼지만 이 예약은 '행사 꽃 아니요'라 토퍼 칸이 없어요 — 토퍼가 필요하면 매장 메모에 적어 주세요.";
  }
  if (oldEvent?.topperCategories.length && before.forEvent && !newEvent?.topperCategories.length) {
    return "⚠️ 행사 날이 아닌 날로 옮겼어요 — 토퍼 문구는 그대로 남아 있으니 필요 없으면 지워 주세요.";
  }
  return undefined;
}

/**
 * 예약자(보내는 분)·받는 분·토퍼·메시지·받는 날짜·시간 고치기 (상세 화면, 2026-12-02 사용자 요청).
 * 손님 고치기와 같은 검사(lib/recipientEdit)지만 기한·상태 제한 없음, 텔레그램 알림 없음. 저장 뒤 노션 표 맞춤
 */
export async function editReservationInfo(
  id: string,
  edit: RecipientEditInput,
  notifyOrderer = false,
): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };

  const reservation = await getReservation(id).catch(() => null);
  if (!reservation) return { error: "예약을 불러오지 못했어요." };
  const applied = applyRecipientEdit(reservation.request, edit);
  if (!applied.ok) {
    if (applied.code === "unchanged") return { error: "바뀐 내용이 없어요." };
    if (applied.code === "invalid") return { error: "잘못된 요청이에요. 새로고침 후 다시 해 주세요." };
    if (applied.code === "schedule") return { error: "날짜·시간을 다시 확인해 주세요." };
    return { error: ko.validation[applied.code] };
  }
  try {
    await updateReservation(id, { request: applied.request });
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  // 날짜를 옮겼으면 예전 날짜 노션 표의 줄을 먼저 지움 (새 날짜 표에는 아래 syncNotion이 올림)
  const oldDate = reservation.request.date;
  const moved = oldDate !== applied.request.date;
  const removed = moved ? await removeReservationFromNotionDate(id, oldDate) : true;
  const notice = [
    await syncNotion(id, "status"),
    notifyOrderer ? await sendEditedSms(reservation, applied.request) : undefined,
    removed ? undefined : `노션 ‘${notionPageTitle(oldDate)}’ 표의 예전 줄은 지우지 못했어요. 노션에서 직접 지워 주세요.`,
    moved ? describeEventMove(reservation.request, applied.request) : undefined,
  ]
    .filter(Boolean)
    .join(" ");
  refresh();
  return { error: null, savedAt: Date.now(), notice: notice || undefined };
}

/**
 * 배송 → 매장 픽업으로 바꾸기 (상세 화면 버튼, 2026-12-29 사용자 요청).
 * 예전 배송지는 매장 메모 맨 위에 남기고, notifyOrderer면 예약자에게 변경 안내 문자(픽업 장소 포함)
 */
export async function switchToPickup(id: string, notifyOrderer = false): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };
  const reservation = await getReservation(id).catch(() => null);
  if (!reservation) return { error: "예약을 불러오지 못했어요." };
  const switched = toPickupRequest(reservation.request, new Date());
  if (!switched) return { error: "이미 매장 픽업 예약이에요." };
  const adminMemo = [switched.memoLine, reservation.adminMemo].filter(Boolean).join("\n").slice(0, ADMIN_MEMO_MAX);
  try {
    await updateReservation(id, { request: switched.request, adminMemo });
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  const notice = [
    "매장 픽업으로 바꿨어요. 예전 배송지는 매장 메모에 남겼어요.",
    await syncNotion(id, "status"),
    notifyOrderer ? await sendEditedSms(reservation, switched.request) : undefined,
  ]
    .filter(Boolean)
    .join(" ");
  refresh();
  return { error: null, savedAt: Date.now(), notice };
}

/** 배송비 확인 표시 (상세 화면 체크, 2026-12-29 사용자 요청) — paid: 배송비 입금 확인 / free: 무료배송 / none: 확인 전으로 */
export async function setDeliveryFee(id: string, state: "paid" | "free" | "none"): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };
  if (state !== "paid" && state !== "free" && state !== "none") return { error: "잘못된 요청이에요." };
  const reservation = await getReservation(id).catch(() => null);
  if (!reservation) return { error: "예약을 불러오지 못했어요." };
  if (reservation.request.receiveMethod !== "delivery") return { error: "배송 예약이 아니에요." };
  const request: ReservationRequest = { ...reservation.request };
  if (state === "none") {
    delete request.deliveryFee;
  } else {
    const stamp = new Date().toISOString();
    const previous = reservation.request.deliveryFee;
    request.deliveryFee =
      state === "paid" ? { paidAt: previous?.paidAt ?? stamp, freeAt: null } : { paidAt: null, freeAt: previous?.freeAt ?? stamp };
  }
  try {
    await updateReservation(id, { request });
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  refresh();
  return { error: null, savedAt: Date.now() };
}

/**
 * 기사님께 부탁 + 카카오퀵 비용 저장 (상세 화면, 2026-12-29 사용자 요청).
 * requested=false면 기록을 지움. cost는 원 단위(null = 아직 모름)
 * driverId = 부탁할 기사님 (새로 부탁할 때만 씀, 기사님이 여러 명이면 꼭 골라야 함 — 2027-01-01 사용자 요청)
 */
export async function setCourier(id: string, requested: boolean, cost: number | null, driverId: string | null = null): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };
  if (cost !== null && (!Number.isInteger(cost) || cost < 0 || cost > COURIER_COST_MAX)) {
    return { error: "카카오퀵 비용을 다시 확인해 주세요." };
  }
  const reservation = await getReservation(id).catch(() => null);
  if (!reservation) return { error: "예약을 불러오지 못했어요." };
  if (reservation.request.receiveMethod !== "delivery") return { error: "배송 예약이 아니에요." };
  const request: ReservationRequest = { ...reservation.request };
  // 새로 부탁하면 기사님께 문자 → 기사님이 기사님 화면에서 수락해야 최종 결정 (2026-12-29 사용자 요청)
  const newRequest = requested && !reservation.request.courier;
  let driver: Awaited<ReturnType<typeof findDriver>> = null;
  // 기사님 목록과 카카오퀵 요금을 동시에 불러옴 (빠르게)
  const [drivers, autoCost] = await Promise.all([
    newRequest ? readDrivers(true).catch(() => []) : [],
    requested && cost === null ? computeCourierCost(reservation.request, toNowInTimeZone(new Date())) : null,
  ]);
  if (newRequest) {
    driver = driverId ? (drivers.find((candidate) => candidate.id === driverId) ?? null) : drivers.length === 1 ? drivers[0] : null;
    if (!driver && drivers.length > 0) return { error: "부탁할 기사님을 먼저 골라 주세요." };
  }
  // 요금을 안 적었으면 카카오퀵 기준 요금을 자동으로 (2027-01-01 사용자 요청) — 실패해도 부탁은 저장, 안내만
  let costQuote = reservation.request.courier?.costQuote;
  let autoError: string | null = null;
  if (autoCost) {
    if (autoCost.ok) {
      costQuote = autoCost.quote;
      cost = autoCost.quote.cost;
    } else autoError = courierCostErrorText(autoCost);
  } else if (cost !== costQuote?.cost) costQuote = undefined;
  if (!requested) delete request.courier;
  // 특이사항(note, 기사님 화면용)은 그대로 둠
  else {
    const { costQuote: _previous, ...rest } = reservation.request.courier ?? {};
    void _previous;
    request.courier = {
      ...(driver ? { driverId: driver.id } : {}),
      ...rest,
      requestedAt: reservation.request.courier?.requestedAt ?? new Date().toISOString(),
      cost,
      ...(costQuote ? { costQuote } : {}),
    };
  }
  try {
    await updateReservation(id, { request });
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  // 매장 폰 발송 확인은 최대 40초 — 기다리지 않고 저장 뒤 바로 응답 (결과는 상세 화면·텔레그램)
  const requestedAt = request.courier?.requestedAt;
  if (newRequest && requestedAt) after(() => notifyDriverInBackground(id, requestedAt));
  refresh();
  const notices = [
    newRequest ? `${driverLabel(driver?.name)}께 부탁했어요. 기사님이 수락하면 확정돼요.` : null,
    autoError ? `⚠️ ${autoError}` : null,
  ].filter(Boolean);
  return { error: null, savedAt: Date.now(), notice: notices.length > 0 ? notices.join("\n") : undefined };
}

/**
 * 기사님 바꾸기 (정산 화면, 2027-01-02 사용자 요청).
 * - 이미 지급 완료면 막음(지급 완료를 먼저 지워야 함 — 드린 돈이 다른 기사님 정산으로 옮겨 가지 않게)
 * - 배송이 끝났거나(배송 완료 사진·전달 완료·취소) 받는 날이 지났으면 정산 기록만 바꿈(문자 없음, 수락 상태 그대로)
 * - 앞으로 할 배송이면 새 기사님께 새 요청 — 수락 기록을 지우고 요청 문자를 보냄(기사님이 수락해야 확정, 확인 문자도 새 기사님께)
 */
export async function changeCourierDriver(id: string, driverId: string): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id) || typeof driverId !== "string") return { error: "잘못된 요청이에요." };
  const [reservation, drivers] = await Promise.all([getReservation(id).catch(() => null), readDrivers(true).catch(() => null)]);
  const courier = reservation?.request.courier;
  if (!reservation || !courier) return { error: "기사님께 부탁한 배송이 아니에요." };
  if (!drivers) return { error: "기사님 목록을 불러오지 못했어요." };
  const driver = drivers.find((candidate) => candidate.id === driverId);
  if (!driver) return { error: "기사님을 찾지 못했어요. 새로고침해 주세요." };
  if (courierDriverId(courier) === driver.id) return { error: "이미 이 기사님 배송이에요." };
  if (courier.paidAt) return { error: "지급 완료된 배송이에요. 그날 지급 완료 표시를 먼저 지운 뒤 바꿔 주세요." };

  const today = toNowInTimeZone(new Date()).dateKey;
  const finished =
    Boolean(courier.deliveredSmsAt) ||
    reservation.status === "delivered" ||
    reservation.status === "canceled" ||
    reservation.request.date < today;
  const { answer: _answer, answeredAt: _answeredAt, smsSentAt: _smsSentAt, notifiedAt: _notifiedAt, smsError: _smsError, smsStartedAt: _smsStartedAt, ...rest } = courier;
  void _answer;
  void _answeredAt;
  void _smsSentAt;
  void _notifiedAt;
  void _smsError;
  void _smsStartedAt;
  const next = finished ? { ...courier, driverId: driver.id } : { ...rest, driverId: driver.id, requestedAt: new Date().toISOString() };
  try {
    await updateReservation(id, { request: { ...reservation.request, courier: next } });
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  // 매장 폰 발송 확인(최대 40초)을 기다리지 않음 — 못 보내면 상세 화면·텔레그램에 표시
  if (!finished) after(() => notifyDriverInBackground(id, next.requestedAt));
  refresh();
  const label = driverLabel(driver.name);
  const notice = finished
    ? `${label} 정산으로 옮겼어요. (끝난 배송이라 문자는 안 보냈어요)`
    : `${label}으로 바꾸고 새 요청 문자를 보내고 있어요(못 보내면 텔레그램으로 알려드려요). 기사님이 수락하면 확정돼요. 예전 기사님께는 따로 알려 주세요.`;
  return { error: null, savedAt: Date.now(), notice };
}

/** 기사님 카카오퀵 기준 요금 다시 계산 (관리자 상세 버튼, 2027-01-01 사용자 요청) — 카카오에 새로 물어봄 */
export async function recalcCourierCost(id: string): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };
  const reservation = await getReservation(id).catch(() => null);
  if (!reservation?.request.courier) return { error: "기사님께 부탁한 배송이 아니에요." };
  // 손님 신청 때 금액이 아니라 지금 주소로 새로 조회
  const result = await computeCourierCost({ ...reservation.request, deliveryQuote: undefined }, toNowInTimeZone(new Date()));
  if (!result.ok) return { error: courierCostErrorText(result) };
  const courier = { ...reservation.request.courier, cost: result.quote.cost, costQuote: result.quote };
  try {
    await updateReservation(id, { request: { ...reservation.request, courier } });
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  refresh();
  return { error: null, savedAt: Date.now() };
}

/**
 * 기사님 배송비 지급 완료 (정산 화면 날짜마다, 2026-12-30 사용자 요청) — 그날 그 기사님 배송 전부에 표시하거나(paid) 지움.
 * 실지급은 하루 합계로 계산해서 날짜 단위로 체크
 */
export async function setCourierDayPaid(dateKey: string, paid: boolean, driverId: string): Promise<AdminFormState> {
  await requireAdmin();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || typeof driverId !== "string") return { error: "잘못된 요청이에요." };
  const reservations = await listCourierReservations().catch(() => null);
  if (!reservations) return { error: "예약을 불러오지 못했어요." };
  const targets = reservations.filter(
    (r) => r.request.date === dateKey && isCourierRequested(r.request) && courierDriverId(r.request.courier) === driverId,
  );
  if (targets.length === 0) return { error: "그날 기사님 배송이 없어요." };
  const stamp = new Date().toISOString();
  try {
    for (const reservation of targets) {
      const courier = reservation.request.courier!;
      const next = { ...courier };
      if (paid) next.paidAt = courier.paidAt ?? stamp;
      else delete next.paidAt;
      await updateReservation(reservation.id, { request: { ...reservation.request, courier: next } });
    }
  } catch {
    return { error: "일부만 저장됐을 수 있어요. 새로고침해서 확인해 주세요." };
  }
  refresh();
  return { error: null, savedAt: Date.now() };
}

/** 예약 전 안내 문자 보냄 표시 켜기·끄기 (상세 화면 버튼) */
export async function setReminderSent(id: string, sent: boolean): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };

  try {
    await updateReservation(id, { reminderSentAt: sent ? new Date().toISOString() : null });
  } catch (error) {
    // 칸이 없으면(추가 SQL 실행 전) PostgREST가 PGRST204 / Postgres가 42703
    const code = typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
    if (code === "PGRST204" || code === "42703") {
      return { error: "DB에 '문자 보냄' 칸이 아직 없어요. Supabase SQL Editor에서 supabase/schema.sql 맨 아래 SQL을 실행해 주세요." };
    }
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  refresh();
  return { error: null, savedAt: Date.now() };
}

/** 현금영수증 발급 완료 표시 켜기·끄기 (현금영수증 화면·상세 화면 체크박스) */
export async function setCashReceiptIssued(id: string, issued: boolean): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };

  try {
    await updateReservation(id, { cashReceiptIssuedAt: issued ? new Date().toISOString() : null });
  } catch (error) {
    const code = typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
    if (code === "PGRST204" || code === "42703") {
      return { error: "DB에 '현금영수증 발급' 칸이 아직 없어요. Supabase SQL Editor에서 supabase/schema.sql 맨 아래 SQL을 실행해 주세요." };
    }
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  refresh();
  return { error: null, savedAt: Date.now() };
}

/**
 * 환불 완료 표시 켜기·끄기 (취소된 예약 상세, 2026-12-02 사용자 요청).
 * 켤 때 notifyOrderer면 예약자에게 "환불이 완료되었습니다" 문자 (한국 휴대폰만, 매장 폰 SMS Gate)
 */
export async function setRefundCompleted(id: string, done: boolean, notifyOrderer = false): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };

  try {
    await updateReservation(id, { refundCompletedAt: done ? new Date().toISOString() : null });
  } catch (error) {
    const code = typeof error === "object" && error !== null ? (error as { code?: unknown }).code : undefined;
    if (code === "PGRST204" || code === "42703") {
      return { error: "DB에 '환불 완료' 칸이 아직 없어요. Supabase SQL Editor에서 supabase/schema.sql 맨 아래 '2026-12-02 추가' SQL을 실행해 주세요." };
    }
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  let notice: string | undefined;
  if (done && notifyOrderer) {
    const reservation = await getReservation(id).catch(() => null);
    const phoneNumber = reservation ? toKoreanMobile(reservation.request.ordererPhone) : null;
    if (!reservation) notice = "예약을 불러오지 못해 문자는 보내지 않았어요.";
    else if (!phoneNumber) notice = "예약자 번호가 한국 휴대폰 번호가 아니라 문자는 보내지 않았어요.";
    else {
      try {
        const result = await sendSms({ phoneNumber, text: buildRefundCompletedSmsText(reservation), waitForResult: false });
        notice =
          result.state === "notConfigured"
            ? "문자 설정(SMS Gate)이 없어 문자는 보내지 않았어요."
            : result.state === "failed"
              ? `환불 완료 문자를 보내지 못했어요 (${result.error}).`
              : "예약자에게 환불 완료 문자를 보냈어요 📱";
      } catch {
        notice = "환불 완료 문자를 보내지 못했어요. 매장 폰을 확인해 주세요.";
      }
    }
  }
  refresh();
  return { error: null, savedAt: Date.now(), notice };
}

/** 노션에 다시 올리기 (실패했을 때 상세 화면 버튼) */
export async function resyncReservationNotion(id: string): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };
  const notice = await syncNotion(id, "manual");
  return { error: null, savedAt: Date.now(), notice };
}

/**
 * 저장된 예약을 노션 표에 맞추고 화면에 보여줄 한 줄 안내를 돌려줌 (알릴 게 없으면 undefined).
 * trigger: 무엇 때문에 불렀는지 — 메모 저장은 이미 올라간 줄이 고쳐졌을 때만 알림
 */
async function syncNotion(id: string, trigger: "status" | "memo" | "manual") {
  const reservation = await getReservation(id).catch(() => null);
  if (!reservation) return trigger === "manual" ? "예약을 불러오지 못했어요." : undefined;
  const result = await syncReservationToNotion(reservation);
  // 설정이 없다는 안내는 노션에 올라갈 상태로 바꿨을 때(또는 직접 누를 때)만
  if (result.kind === "not-configured" && trigger !== "manual" && !NOTION_SYNC_STATUSES.includes(reservation.status)) {
    return undefined;
  }
  return describeNotionResult(result, trigger);
}

function describeNotionResult(result: NotionSyncResult, trigger: "status" | "memo" | "manual") {
  switch (result.kind) {
    case "added":
      return `노션 ‘${result.title}’ 페이지에 올렸어요.`;
    case "updated":
      return trigger === "memo" ? "노션 표의 매장 메모도 고쳤어요." : `노션 ‘${result.title}’ 표도 고쳤어요.`;
    case "skipped":
      return trigger === "manual" ? "취소된 예약은 노션에 새로 올리지 않아요." : undefined;
    case "not-configured":
      return trigger === "memo" ? undefined : "노션 연결 설정이 아직 없어서 노션에는 올리지 않았어요.";
    case "failed":
      return "저장은 됐지만 노션에 올리지 못했어요. 아래 ‘노션에 다시 올리기’를 눌러 주세요.";
  }
}

/**
 * 기업 후불 켜기·고치기·끄기 (2026-12-04 사용자 요청 — 기업 예약은 선입금 없이 진행하고 세금계산서로 청구).
 * 켤 때 "접수"면 "입금·결제 확인"으로 바꿔 제작·자동 문자가 진행되게 함 (확인 문자는 "예약 완료되었습니다", 자동 취소 안 함).
 * input이 null이면 후불을 끔(상태는 그대로)
 */
export async function savePostpaidBilling(id: string, input: PostpaidInput | null): Promise<AdminFormState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };
  const reservation = await getReservation(id).catch(() => null);
  if (!reservation) return { error: "예약을 불러오지 못했어요." };
  if (reservation.status === "canceled") return { error: "취소된 예약은 후불로 바꿀 수 없어요." };

  let request: ReservationRequest;
  if (input === null) {
    request = { ...reservation.request };
    delete request.postpaid;
  } else {
    const applied = applyPostpaidInput(reservation.request.postpaid, input, reservation.request.totalPrice, new Date());
    if ("error" in applied) return { error: applied.error };
    request = { ...reservation.request, postpaid: applied.billing };
  }
  const startConfirmed = input !== null && reservation.status === "received";
  try {
    await updateReservation(id, { request, ...(startConfirmed ? { status: "confirmed" as const } : {}) });
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  const notionNotice = await syncNotion(id, "status");
  if (startConfirmed) {
    after(async () => {
      try {
        await sendDueAutoSms();
      } catch {
        console.error("[auto-sms] 후불 저장 뒤 바로 보내기 실패 — 10분 자동 실행이 다시 보냄");
      }
    });
  }
  refresh();
  const notice = [
    startConfirmed ? "후불로 진행해요 — 상태를 '입금·결제 확인'으로 바꿨고, 예약자에게 '예약 완료' 문자가 곧 나가요." : "저장했어요.",
    notionNotice,
  ]
    .filter(Boolean)
    .join(" ");
  return { error: null, savedAt: Date.now(), notice };
}
