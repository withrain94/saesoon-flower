import "server-only";

import { after } from "next/server";
import { bookingSiteUrl } from "@/data/shop";
import {
  buildDriverJob,
  buildDriverReadySms,
  buildDriverReminderSms,
  buildDriverRequestSms,
  canSendDriverReadySms,
  courierAnswer,
  driverReminderLogKind,
  dueDriverReminders,
  type DriverReadySmsStatus,
} from "@/lib/driverJobs";
import { courierDriverId } from "@/lib/drivers";
import { formatReceiptNumber } from "@/lib/format";
import { toSmsPhoneNumber } from "@/lib/ordererSms";
import type { CourierRecord } from "@/types/reservation";
import { findDriver } from "./driverAccess";
import { sendTelegramMessage } from "./notify";
import { getReservation, listCourierReservations, updateReservation } from "./reservations";
import { getSmsMessageStatus, sendSms, waitForSmsResult } from "./sms";
import { createDatabaseClient } from "./supabase";

/**
 * 기사님께 새 배송 요청 문자 (2026-12-29 사용자 요청) — 매장 폰(SMS Gate)으로, 가격·손님 연락처 없이.
 * 매장 폰이 실제 발송한 것으로 확인됐을 때만 courier.smsSentAt을 기록.
 */
export async function notifyDriverOfRequest(id: string): Promise<string | null> {
  const reservation = await getReservation(id);
  const courier = reservation?.request.courier;
  if (!reservation || !courier || courierAnswer(courier) !== "waiting") return "보낼 요청이 없어요.";
  const driver = await findDriver(courierDriverId(courier)).catch(() => null);
  const phone = driver ? toSmsPhoneNumber(driver.phone) : null;
  if (!phone) return "기사님 번호가 없어요. '기사님 배송 정산' 화면에서 번호를 저장해 주세요.";

  const text = buildDriverRequestSms(buildDriverJob(reservation), `${bookingSiteUrl}/driver`);
  // 오래 대기하다가 뒤늦게 중복 요청이 가지 않도록 기사님 요청은 2분 뒤 만료.
  const result = await sendSms({ phoneNumber: phone, text, ttlSeconds: 120 });
  if (result.state === "notConfigured") return "문자 보내기(SMS Gate) 설정이 없어요.";
  if (result.state === "failed") return result.error;
  if (result.state === "pending") {
    return "문자 요청은 접수됐지만 매장 폰 발송은 아직 확인되지 않았어요. 바로 다시 보내지 말고 2분 뒤 매장 폰 문자함과 SMS Gate 앱을 확인해 주세요.";
  }

  // 문자를 보내는 동안 다른 저장이 끼어들 수 있어 다시 읽고 시각만 더함
  try {
    const latest = await getReservation(id);
    if (latest?.request.courier?.requestedAt === courier.requestedAt) {
      await updateReservation(id, {
        request: { ...latest.request, courier: { ...latest.request.courier, smsSentAt: new Date().toISOString(), smsError: undefined } },
      });
    }
  } catch {
    return "매장 폰에서 발송은 됐지만 기록을 저장하지 못했어요. 중복 발송하지 마세요.";
  }
  return null;
}

/**
 * 새 요청 문자를 화면 응답 뒤에 보냄 (2027-01-03 사용자 요청 — 매장 폰 발송 확인이 최대 40초라 버튼이 느렸음).
 * after() 안에서 부름. 못 보냈으면 이유를 courier.smsError에 적고(관리자 상세에 보임) 매장 텔레그램으로 알림.
 */
export async function notifyDriverInBackground(id: string, requestedAt: string): Promise<void> {
  const smsError = await notifyDriverOfRequest(id).catch(() => "문자를 보내지 못했어요.");
  if (!smsError) return;
  // 보내는 동안 부탁을 취소했거나 다시 부탁했으면 예전 요청의 결과는 버림
  const latest = await getReservation(id).catch(() => null);
  const courier = latest?.request.courier;
  if (!latest || courier?.requestedAt !== requestedAt || courierAnswer(courier) !== "waiting") return;
  await updateReservation(id, { request: { ...latest.request, courier: { ...courier, smsError } } }).catch(() => {
    console.error("[driver-request] 문자 결과 저장 실패");
  });
  await sendTelegramMessage(`⚠️ 기사님 배송 요청 문자 확인 필요 (${formatReceiptNumber(id)})\n${smsError}`).catch(() => {});
}

const READY_LOG = "auto_sms_log";
const pendingMessage = "아직 발송이 확인되지 않았어요. 새 문자는 보내지 않았어요. 잠시 후 발송 상태를 다시 확인해 주세요.";
type ReadyKey = { reservation_id: string; kind: string; phone: string };
type ReadyRow = { state: DriverReadySmsStatus["state"]; updated_at: string; error: string | null };

async function readySmsKey(id: string, courier: CourierRecord): Promise<ReadyKey | null> {
  const driver = await findDriver(courierDriverId(courier));
  const phone = driver ? toSmsPhoneNumber(driver.phone) : null;
  return phone ? { reservation_id: id, kind: `driver_ready:${courier.requestedAt}`, phone } : null;
}

async function readReadyRow(key: ReadyKey): Promise<ReadyRow | null> {
  const { data, error } = await createDatabaseClient().from(READY_LOG)
    .select("state, updated_at, error").match(key).maybeSingle();
  if (error) throw error;
  return data as ReadyRow | null;
}

export async function getDriverReadySmsStatus(id: string, courier: CourierRecord): Promise<DriverReadySmsStatus | null> {
  const key = await readySmsKey(id, courier);
  const row = key && await readReadyRow(key);
  return row ? { state: row.state, updatedAt: row.updated_at } : null;
}

/** 관리자가 직접 누른 경우만 호출. 로그의 고유 키로 같은 배송 요청의 동시·중복 발송을 막음. */
export async function notifyDriverReady(id: string, checkOnly: boolean): Promise<string | null> {
  const reservation = await getReservation(id);
  const courier = reservation?.request.courier;
  if (!reservation || !courier || !canSendDriverReadySms(reservation.status, reservation.request)) {
    return "제작을 완료하고 기사님이 수락한 배송 건에만 보낼 수 있어요.";
  }
  const key = await readySmsKey(id, courier);
  if (!key) return "기사님 휴대폰 번호를 먼저 저장해 주세요.";
  const row = await readReadyRow(key);
  if (row?.state === "sent") return null;

  const log = () => createDatabaseClient().from(READY_LOG);
  const update = async (state: ReadyRow["state"], errorText: string | null, match: Partial<ReadyRow> = { state: "sending" }) => {
    const { error } = await log().update({ state, error: errorText, updated_at: new Date().toISOString() }).match({ ...key, ...match });
    if (error) throw error;
  };
  if (row?.state === "sending") {
    // SMS Gate 번호를 따로 저장해 기존 요청만 확인. 자동 안내 문자의 재발송 로직과는 분리.
    const gatewayId = row.error?.startsWith("gateway:") ? row.error.slice("gateway:".length) : null;
    if (!gatewayId) return "발송이 진행 중이거나 결과를 확인할 수 없어요. 중복 발송을 막기 위해 매장 폰의 보낸 문자함을 확인해 주세요.";
    const result = await getSmsMessageStatus(gatewayId);
    const match = { state: "sending" as const, updated_at: row.updated_at };
    if (result?.state === "sent") { await update("sent", null, match); return null; }
    if (result?.state === "failed") { await update("failed", result.error, match); return "매장 폰에서 발송하지 못했어요. 연결 상태를 확인한 뒤 다시 보낼 수 있어요."; }
    return pendingMessage;
  }
  if (checkOnly) return row?.state === "failed" ? "발송이 실패했어요. 다시 보내기를 눌러 주세요." : "발송 기록이 없어요.";

  if (row?.state === "failed") {
    const { data, error } = await log().update({ state: "sending", error: null, updated_at: new Date().toISOString() })
      .match({ ...key, state: "failed", updated_at: row.updated_at }).select("kind");
    if (error) throw error;
    if (!data?.length) return pendingMessage;
  } else {
    const { error } = await log().insert({ ...key, state: "sending" });
    if (error?.code === "23505") return pendingMessage;
    if (error) throw error;
  }

  const text = buildDriverReadySms(buildDriverJob(reservation), `${bookingSiteUrl}/driver`);
  // 접수만 확인하고 바로 응답 — 매장 폰 발송 결과(최대 40초)는 응답 뒤에 확인해 기록 (2027-01-03 사용자 요청)
  const result = await sendSms({ phoneNumber: key.phone, text, ttlSeconds: 120, waitForResult: false });
  if (result.state === "sent") { await update("sent", null); return null; }
  if (result.state === "pending") {
    const gatewayId = result.id;
    if (!gatewayId) return "문자 요청은 접수됐지만 매장 폰 발송은 아직 확인되지 않았어요.";
    await update("sending", `gateway:${gatewayId}`);
    after(async () => {
      const final = await waitForSmsResult(gatewayId);
      if (final.state === "sent") return update("sent", null);
      if (final.state === "failed") await update("failed", final.error);
      const reason = final.state === "failed" ? final.error : "매장 폰에서 아직 발송이 확인되지 않았어요. 매장 폰 문자함을 확인해 주세요.";
      await sendTelegramMessage(`⚠️ 기사님 제작 완료 문자 확인 필요 (${formatReceiptNumber(id)})\n${reason}`).catch(() => {});
    });
    return null;
  }
  if (result.state === "failed" && result.uncertain) {
    return "문자 서버 응답을 받지 못했어요. 중복 발송을 막기 위해 매장 폰의 보낸 문자함을 확인해 주세요.";
  }
  const failure = result.state === "failed" ? result.error : "문자 보내기(SMS Gate) 설정이 없어요.";
  await update("failed", failure);
  return failure;
}

/**
 * 기사님 배송 확인 문자 — 전날 저녁 + 배송 3시간 전 (2027-01-01 사용자 요청, 규칙 lib/driverJobs dueDriverReminders).
 * 10분마다 자동 문자 실행에서 부름. auto_sms_log 고유 키(예약·종류·번호)로 한 번만, 실패하면 매장 텔레그램
 */
export async function sendDueDriverReminders(now = new Date()): Promise<{ sent: number; failed: number }> {
  const reservations = await listCourierReservations();
  const log = () => createDatabaseClient().from(READY_LOG);
  let sent = 0;
  const failures: string[] = [];
  for (const reservation of reservations) {
    const courier = reservation.request.courier;
    if (!courier) continue;
    const kinds = dueDriverReminders(reservation, now);
    if (kinds.length === 0) continue;
    // 그 배송을 맡은 기사님 번호 (기사님 여러 명, lib/drivers)
    const driver = await findDriver(courierDriverId(courier)).catch(() => null);
    const phone = driver ? toSmsPhoneNumber(driver.phone) : null;
    // 번호가 없으면 건너뜀 (10분마다 텔레그램이 쌓이지 않게 — 기사님 번호는 정산 화면에서 저장)
    if (!phone) continue;
    for (const kind of kinds) {
      const key = { reservation_id: reservation.id, kind: driverReminderLogKind(kind, courier.requestedAt), phone };
      // 먼저 기록 — 이미 있으면(보냈거나 보내는 중) 건너뜀
      const { error: insertError } = await log().insert({ ...key, state: "sending" });
      if (insertError) {
        if (insertError.code !== "23505") console.error("[driver-remind] 기록 실패");
        continue;
      }
      const text = buildDriverReminderSms(buildDriverJob(reservation), kind, `${bookingSiteUrl}/driver`);
      const result = await sendSms({ phoneNumber: phone, text, waitForResult: false }).catch(() => ({ state: "failed" as const, error: "문자 서버에 연결하지 못했어요." }));
      const ok = result.state === "sent" || result.state === "pending";
      const errorText = ok ? ("id" in result && result.id ? `gateway:${result.id}` : null) : result.state === "failed" ? result.error : "문자 설정(SMS Gate)이 없어요.";
      await log().update({ state: ok ? "sent" : "failed", error: errorText, updated_at: new Date().toISOString() }).match(key);
      if (ok) sent += 1;
      else failures.push(`${formatReceiptNumber(reservation.id)} ${kind === "eve" ? "전날" : "3시간 전"} — ${errorText}`);
    }
  }
  if (failures.length > 0) {
    await sendTelegramMessage(["⚠️ 기사님 배송 확인 문자를 못 보냈어요 — 기사님께 직접 연락해 주세요", ...failures].join("\n")).catch(() => {});
  }
  return { sent, failed: failures.length };
}
