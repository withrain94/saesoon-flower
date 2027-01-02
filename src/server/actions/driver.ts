"use server";

import { refresh } from "next/cache";
import { headers } from "next/headers";
import { after } from "next/server";
import { addDaysToKey } from "@/lib/date";
import { courierAnswer, DRIVER_NOTE_MAX, DRIVER_SMS_WAIT_MS, isDriverJob, normalizeDriverPhone } from "@/lib/driverJobs";
import { formatAdminDate, formatAdminTime } from "@/lib/adminFormat";
import { formatReceiptNumber } from "@/lib/format";
import { toNowInTimeZone } from "@/lib/time";
import type { ReservationRequest } from "@/types/reservation";
import { isReservationId, requireAdmin } from "../auth";
import {
  deleteDriverPhoto,
  downloadDriverMmsPhoto,
  isPhotoName,
  listDriverPhotos,
  MAX_DRIVER_PHOTOS,
  uploadDriverPhoto,
  type CompletionPhoto,
} from "../completionPhotos";
import { courierDriverId, driverLabel, normalizeDriverName } from "@/lib/drivers";
import { endDriverSession, getSessionDriver, saveDriver, startDriverSession } from "../driverAccess";
import { notifyDriverInBackground, notifyDriverReady } from "../driverNotify";
import { getSiteOrigin } from "../env";
import { syncReservationToNotionById } from "../notion";
import { sendSms } from "../sms";
import { buildDriverDeliveredSmsText, toSmsPhoneNumber } from "@/lib/ordererSms";
import { sendTelegramMessage } from "../notify";
import { getReservation, updateReservation } from "../reservations";

/* ── 기사님 (기사님 화면 /driver) ── */

export type DriverLoginState = { error: string | null };

/** 번호 틀린 횟수 — 같은 곳(IP)에서 10분에 10번까지 (서버 메모리 기준) */
const attempts = new Map<string, { count: number; since: number }>();
const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 10;

export async function driverLogin(_prev: DriverLoginState, formData: FormData): Promise<DriverLoginState> {
  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const now = Date.now();
  const record = attempts.get(ip);
  if (record && now - record.since < WINDOW_MS && record.count >= MAX_ATTEMPTS) {
    return { error: "여러 번 틀렸어요. 10분 뒤에 다시 해 주세요." };
  }
  const phone = normalizeDriverPhone(String(formData.get("phone") ?? ""));
  const ok = phone ? await startDriverSession(phone).catch(() => false) : false;
  if (!ok) {
    const fresh = !record || now - record.since >= WINDOW_MS;
    attempts.set(ip, { count: fresh ? 1 : record.count + 1, since: fresh ? now : record.since });
    return { error: "등록된 기사님 번호가 아니에요. 매장(010-5954-3963)에 확인해 주세요." };
  }
  attempts.delete(ip);
  refresh();
  return { error: null };
}

export async function driverLogout() {
  await endDriverSession();
  refresh();
}

export type DriverPhotoResult =
  | { error: string; photos?: undefined; deliveredSms?: undefined }
  | { error: null; photos: CompletionPhoto[]; deliveredSms?: boolean };

const MAX_PHOTO_BYTES = 2_000_000;
const MAX_MMS_BYTES = 400_000;

function isJpeg(bytes: ArrayBuffer) {
  const head = new Uint8Array(bytes.slice(0, 3));
  return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
}

/**
 * 배송 완료 문자 + 전달 완료 (2026-12-30 사용자 요청) — 기사님이 사진을 처음 올렸을 때 한 번만.
 * 먼저 "보냄 시작"을 저장해 두 번 안 나가게 하고, 문자는 주문자에게 사진 문자(매장 폰). 결과는 매장 텔레그램으로
 */
async function sendDeliveredSms(id: string, photoName: string): Promise<string> {
  const reservation = await getReservation(id).catch(() => null);
  if (!reservation?.request.courier) return "";
  const { request } = reservation;
  const phoneNumber = toSmsPhoneNumber(request.ordererPhone);
  const photo = await downloadDriverMmsPhoto(id, photoName).catch(() => null);
  if (!phoneNumber) return "📱 주문자 연락처가 휴대폰 번호가 아니라 배송 완료 문자를 못 보냈어요. 직접 연락해 주세요.";
  const result = await sendSms({ phoneNumber, text: buildDriverDeliveredSmsText(request, id), photo }).catch(() => ({
    state: "failed" as const,
    error: "문자 서버에 연결하지 못했어요.",
  }));
  if (result.state === "notConfigured") return "📱 문자 설정(SMS Gate)이 없어 배송 완료 문자를 못 보냈어요. 직접 보내 주세요.";
  if (result.state === "failed") return `📱 배송 완료 문자를 못 보냈어요 (${result.error}) — [지금 문자 보내기]로 직접 보내 주세요.`;
  return `📱 주문자에게 배송 완료 문자${photo ? "(사진)" : ""}를 ${result.state === "sent" ? "보냈어요" : "보내는 중이에요(폰 대기)"}.`;
}

/** 들어와 있는 기사님께 부탁한 예약인지 (어제 받는 날 예약까지 — 늦게 올리는 사진 대비). 다른 기사님 배송은 못 봄 */
async function getDriverReservation(id: string) {
  if (!isReservationId(id)) return null;
  const driver = await getSessionDriver();
  if (!driver) return null;
  const reservation = await getReservation(id).catch(() => null);
  const yesterday = addDaysToKey(toNowInTimeZone(new Date()).dateKey, -1);
  if (!reservation || !isDriverJob(reservation, yesterday) || courierDriverId(reservation.request.courier) !== driver.id) return null;
  return { reservation, driver };
}

/** 배송 완료 사진 올리기 → 매장 텔레그램 알림 */
export async function addDriverPhoto(id: string, formData: FormData): Promise<DriverPhotoResult> {
  const found = await getDriverReservation(id);
  if (!found) return { error: "다시 들어와 주세요. (기사님 번호 확인이 필요해요)" };
  const { reservation, driver } = found;
  if (courierAnswer(reservation.request.courier) !== "accepted") return { error: "먼저 [수락]을 눌러 주세요." };
  const file = formData.get("photo");
  if (!(file instanceof File) || file.size === 0 || file.size > MAX_PHOTO_BYTES) return { error: "사진을 읽지 못했어요. 다시 찍어 주세요." };
  const bytes = await file.arrayBuffer();
  if (!isJpeg(bytes)) return { error: "사진을 읽지 못했어요. 다시 찍어 주세요." };
  const mmsFile = formData.get("mms");
  const mmsBytes = mmsFile instanceof File && mmsFile.size > 0 && mmsFile.size <= MAX_MMS_BYTES ? await mmsFile.arrayBuffer() : null;
  const mms = mmsBytes && isJpeg(mmsBytes) ? mmsBytes : null;
  try {
    const current = await listDriverPhotos(id);
    if (current.length >= MAX_DRIVER_PHOTOS) return { error: `사진은 ${MAX_DRIVER_PHOTOS}장까지 올릴 수 있어요.` };
    const photoName = await uploadDriverPhoto(id, bytes, mms);
    const photos = await listDriverPhotos(id);
    const { request } = reservation;
    const origin = getSiteOrigin();
    // 처음 올린 사진이면 배송 완료 문자 + 전달 완료 (한 번만 — 먼저 표시를 저장)
    let firstDelivered = false;
    if (!request.courier?.deliveredSmsAt && request.courier) {
      try {
        await updateReservation(id, {
          status: "delivered",
          request: { ...request, courier: { ...request.courier, deliveredSmsAt: new Date().toISOString() } },
        });
        firstDelivered = true;
      } catch {
        console.error("[driver] 전달 완료 저장 실패");
      }
    }
    after(async () => {
      const smsLine = firstDelivered ? await sendDeliveredSms(id, photoName).catch(() => "📱 배송 완료 문자를 못 보냈어요. 직접 보내 주세요.") : "";
      if (firstDelivered) await syncReservationToNotionById(id).catch(() => {});
      await sendTelegramMessage(
        [
          `🛵 ${driverLabel(driver.name)}이 배송 완료 사진을 올렸어요 (${photos.length}장째)${firstDelivered ? " → 전달 완료로 바꿈" : ""}`,
          `${formatReceiptNumber(id)} · ${formatAdminDate(request.date)} ${formatAdminTime(request.time)} · ${request.ordererName}`,
          smsLine,
          origin ? `${origin}/admin/${id}` : "",
        ]
          .filter(Boolean)
          .join("\n"),
      ).catch(() => {});
    });
    if (firstDelivered) refresh();
    return { error: null, photos, deliveredSms: firstDelivered };
  } catch {
    return { error: "사진을 저장하지 못했어요. 잠시 후 다시 해 주세요." };
  }
}

export async function removeDriverPhoto(id: string, name: string): Promise<DriverPhotoResult> {
  const found = await getDriverReservation(id);
  if (!found || !isPhotoName(name)) return { error: "다시 들어와 주세요. (기사님 번호 확인이 필요해요)" };
  try {
    await deleteDriverPhoto(id, name);
    return { error: null, photos: await listDriverPhotos(id) };
  } catch {
    return { error: "사진을 지우지 못했어요. 잠시 후 다시 해 주세요." };
  }
}

/**
 * 기사님 수락·거절 (2026-12-29 사용자 요청) — 수락해야 최종 결정. 매장 텔레그램으로 알림.
 * 이미 답한 건은 바꾸지 않음 (바꾸려면 매장에 연락 → 매장이 체크를 끄고 다시 부탁)
 */
export async function answerCourierRequest(id: string, accept: boolean): Promise<{ error: string | null }> {
  const found = await getDriverReservation(id);
  const courier = found?.reservation.request.courier;
  if (!found || !courier) return { error: "다시 들어와 주세요. (기사님 번호 확인이 필요해요)" };
  const { reservation, driver } = found;
  if (courierAnswer(courier) !== "waiting") return { error: "이미 답한 요청이에요. 바꾸려면 매장(010-5954-3963)에 연락해 주세요." };
  const answer = accept ? "accepted" : "declined";
  try {
    await updateReservation(id, {
      request: { ...reservation.request, courier: { ...courier, answer, answeredAt: new Date().toISOString() } },
    });
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 해 주세요." };
  }
  const { request } = reservation;
  const origin = getSiteOrigin();
  after(() =>
    sendTelegramMessage(
      [
        accept
          ? `✅ ${driverLabel(driver.name)}이 배송 요청을 수락했어요 (확정)`
          : `❌ ${driverLabel(driver.name)}이 배송 요청을 거절했어요 — 다른 방법으로 배송해 주세요`,
        `${formatReceiptNumber(id)} · ${formatAdminDate(request.date)} ${formatAdminTime(request.time)} · ${request.ordererName}`,
        origin ? `${origin}/admin/${id}` : "",
      ]
        .filter(Boolean)
        .join("\n"),
    ).catch(() => {}),
  );
  refresh();
  return { error: null };
}

/* ── 관리자 ── */

/** 기사님께 새 요청 문자 다시 보내기 (관리자 상세 — 처음에 못 보냈을 때) */
export async function resendDriverRequestSms(id: string): Promise<DriverAdminState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };
  const reservation = await getReservation(id).catch(() => null);
  const courier = reservation?.request.courier;
  if (!reservation || !courier || courierAnswer(courier) !== "waiting") return { error: "보낼 요청이 없어요. 새로고침해 주세요." };
  // 아직 결과를 기다리는 중이면 같은 문자를 또 보내지 않음
  const startedAt = new Date(courier.smsStartedAt ?? courier.requestedAt).getTime();
  if (!courier.smsSentAt && !courier.notifiedAt && !courier.smsError && Date.now() - startedAt < DRIVER_SMS_WAIT_MS) {
    return { error: "지금 문자를 보내는 중이에요. 잠시 후 결과를 확인해 주세요." };
  }
  const next = { ...courier, smsStartedAt: new Date().toISOString() };
  delete next.smsSentAt;
  delete next.notifiedAt;
  delete next.smsError;
  try {
    await updateReservation(id, { request: { ...reservation.request, courier: next } });
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  // 매장 폰 발송 확인(최대 40초)은 기다리지 않음 — 결과는 상세 화면·텔레그램
  after(() => notifyDriverInBackground(id, courier.requestedAt));
  refresh();
  return { error: null, savedAt: Date.now() };
}

/** 제작 완료 안내는 관리자 버튼으로만 보냄. 상태 확인은 다시 발송하지 않음. */
export async function sendDriverReadySms(id: string, checkOnly: boolean): Promise<DriverAdminState> {
  await requireAdmin();
  if (!isReservationId(id) || typeof checkOnly !== "boolean") return { error: "잘못된 요청이에요." };
  try {
    const error = await notifyDriverReady(id, checkOnly);
    return { error };
  } catch {
    return { error: "발송 상태를 확인하지 못했어요. 중복 문자가 가지 않도록 매장 폰의 보낸 문자함을 먼저 확인해 주세요." };
  } finally {
    refresh();
  }
}

export type DriverAdminState = { error: string | null; savedAt?: number };

/** 기사님 추가(id = null)·이름과 번호 고치기 (기사님 배송 정산 화면) — 문자는 안 나감 */
export async function saveDriverInfo(id: string | null, nameText: string, phoneText: string): Promise<DriverAdminState> {
  await requireAdmin();
  if (id !== null && typeof id !== "string") return { error: "잘못된 요청이에요." };
  const name = normalizeDriverName(nameText);
  if (!name) return { error: "기사님 이름을 적어 주세요." };
  const phone = normalizeDriverPhone(phoneText);
  if (!phone) return { error: "휴대폰 번호를 확인해 주세요. (예: 010-1234-5678)" };
  try {
    const error = await saveDriver({ id, name, phone });
    if (error) return { error };
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  refresh();
  return { error: null, savedAt: Date.now() };
}

/** 기사님께 전할 특이사항 저장 (예약 상세 "기사님께 부탁" 칸) */
export async function setCourierNote(id: string, note: string): Promise<DriverAdminState> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };
  const reservation = await getReservation(id).catch(() => null);
  if (!reservation) return { error: "예약을 불러오지 못했어요." };
  if (!reservation.request.courier) return { error: "먼저 '기사님께 부탁'을 체크해 주세요." };
  const request: ReservationRequest = {
    ...reservation.request,
    courier: { ...reservation.request.courier, note: note.trim().slice(0, DRIVER_NOTE_MAX) },
  };
  try {
    await updateReservation(id, { request });
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  refresh();
  return { error: null, savedAt: Date.now() };
}

/** 관리자 상세에서 기사님 사진 지우기 */
export async function removeDriverPhotoByAdmin(id: string, name: string): Promise<DriverPhotoResult> {
  await requireAdmin();
  if (!isReservationId(id) || !isPhotoName(name)) return { error: "잘못된 요청이에요." };
  try {
    await deleteDriverPhoto(id, name);
    return { error: null, photos: await listDriverPhotos(id) };
  } catch {
    return { error: "사진을 지우지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}
