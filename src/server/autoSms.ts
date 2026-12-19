import "server-only";

import {
  autoSmsDates,
  autoSmsKindLabel,
  CANCEL_NOTICE_HOURS,
  findPaidTwin,
  skipsForDuplicate,
  PAYMENT_NOTICE_HOURS,
  toKoreanMobile,
  getDueAutoSms,
  withMorePhotosNote,
  type AutoSms,
  type AutoSmsReservation,
} from "@/lib/autoSms";
import { formatAdminDate, formatAdminTime } from "@/lib/adminFormat";
import { gatewayFailure, parseSentMarker, sentMarker } from "@/lib/smsGateHealth";
import { downloadMmsPhoto, getLatestCompletionPhoto } from "./completionPhotos";
import { getSiteOrigin, getSmsGateEnv } from "./env";
import { sendTelegramMessage } from "./notify";
import { listAutoSmsReservations, listPaidOnDates, updateReservation } from "./reservations";
import { getSmsGateStatus, sendSms } from "./sms";
import { createDatabaseClient } from "./supabase";

/**
 * 자동 문자 보내기 — 10분마다 app/cron/auto-sms 가 부름 (Supabase pg_cron, schema.sql 2026-11-18 추가 SQL).
 * 무엇을 언제 보낼지는 lib/autoSms, 보낸 기록은 auto_sms_log 표(같은 예약·종류·번호는 한 번만).
 * 사진 문자인데 완성 사진이 없으면 보내지 않고 매장 텔레그램에 한 번 알림 → 사진을 올리면 다음 실행(10분 안)에 보냄.
 */
const LOG_TABLE = "auto_sms_log";

/** 폰이 꺼져 있을 때 기다리는 시간 — 30분 넘게 늦으면 안 보냄 */
const AUTO_TTL_SECONDS = 30 * 60;

/**
 * retry = 폰에서 실패해 한 번 다시 보낼 차례 (2026-12-06).
 * ⚠️ DB 표의 state 칸은 sending·sent·failed·nophoto만 받음(check 제약) → "retry"는 state "failed" + error 앞에 "retry:"로 저장.
 * (2026-12-13 고침 — 처음엔 state "retry"로 저장하려다 DB가 거절해서 다시 보내기가 한 번도 안 됐음)
 */
type LogState = "sending" | "sent" | "failed" | "nophoto" | "retry";
type DbLogState = Exclude<LogState, "retry">;
type LogRow = { reservation_id: string; kind: string; phone: string; state: DbLogState; error: string | null };
const RETRY_PREFIX = "retry:";
const isRetryRow = (row: { state: string; error: string | null }) =>
  row.state === "failed" && (row.error ?? "").startsWith(RETRY_PREFIX);

const logKey = (reservationId: string, sms: Pick<AutoSms, "kind" | "phoneNumber">) =>
  `${reservationId}|${sms.kind}|${sms.phoneNumber}`;

async function readLog(reservationIds: string[]) {
  const { data, error } = await createDatabaseClient()
    .from(LOG_TABLE)
    .select("reservation_id, kind, phone, state, error")
    .in("reservation_id", reservationIds);
  if (error) throw error;
  return new Map(
    (data as LogRow[]).map((row): [string, LogState] => [
      `${row.reservation_id}|${row.kind}|${row.phone}`,
      isRetryRow(row) ? "retry" : row.state,
    ]),
  );
}

/** 보내기 전에 "보내는 중"으로 먼저 적어 둠 — 동시에 두 번 실행돼도 한 번만 나가게 (이미 있으면 false) */
async function claim(reservationId: string, sms: AutoSms, previous: LogState | undefined) {
  const client = createDatabaseClient();
  const row = { reservation_id: reservationId, kind: sms.kind, phone: sms.phoneNumber, state: "sending" as const };
  if (previous === "nophoto" || previous === "retry") {
    let query = client
      .from(LOG_TABLE)
      .update({ state: "sending", updated_at: new Date().toISOString() })
      .match({ reservation_id: reservationId, kind: sms.kind, phone: sms.phoneNumber, state: previous === "retry" ? "failed" : previous });
    if (previous === "retry") query = query.like("error", `${RETRY_PREFIX}%`);
    const { data, error } = await query.select("kind");
    return !error && (data?.length ?? 0) > 0;
  }
  const { error } = await client.from(LOG_TABLE).insert(row);
  return !error;
}

async function writeLog(reservationId: string, sms: AutoSms, state: DbLogState, errorText: string | null = null) {
  await createDatabaseClient()
    .from(LOG_TABLE)
    .upsert({
      reservation_id: reservationId,
      kind: sms.kind,
      phone: sms.phoneNumber,
      state,
      error: errorText,
      updated_at: new Date().toISOString(),
    });
}

/**
 * 이 예약의 입금 확인 문자는 보내지 않음 — "보냄"으로 미리 적어 둠 (매장 예약 넣기에서 문자 끔을 골랐을 때).
 * 호출 전에 requireAdmin() 필수
 */
export async function skipPaymentConfirmedSms(reservationId: string, ordererPhone: string) {
  const phone = toKoreanMobile(ordererPhone);
  if (!phone) return;
  await createDatabaseClient().from(LOG_TABLE).upsert({
    reservation_id: reservationId,
    kind: "paymentConfirmed",
    phone,
    state: "sent",
    error: "관리자가 문자 안 보냄을 고름",
    updated_at: new Date().toISOString(),
  });
}

/** 취소된 예약 중 입금 확인 문자가 나갔던 것 표시 — 취소 문자에 "환불도 완료" 문구를 넣으려고 */
async function markPaidCanceled<T extends AutoSmsReservation>(reservations: T[]): Promise<T[]> {
  const canceledIds = reservations.filter((r) => r.status === "canceled").map((r) => r.id);
  if (canceledIds.length === 0) return reservations;
  const { data, error } = await createDatabaseClient()
    .from(LOG_TABLE)
    .select("reservation_id")
    .in("reservation_id", canceledIds)
    .eq("kind", "paymentConfirmed")
    .eq("state", "sent");
  if (error) throw error;
  const paid = new Set((data as { reservation_id: string }[]).map((row) => row.reservation_id));
  return reservations.map((r) => (paid.has(r.id) ? { ...r, paymentSmsSent: true } : r));
}

function describeReservation(reservation: AutoSmsReservation) {
  const { request } = reservation;
  const origin = getSiteOrigin();
  return [
    `· ${formatAdminDate(request.date)} ${formatAdminTime(request.time)} ${request.ordererName} (${reservation.id.slice(0, 8).toUpperCase()})`,
    origin ? `  ${origin}/admin/${reservation.id}` : null,
  ]
    .filter(Boolean)
    .join("\n");
}

/** 다시 볼 기간 — 문자는 30분 기다리다 버려지므로 넉넉히 3시간 */
const RECHECK_HOURS = 3;
type RecheckRow = { reservation_id: string; kind: string; phone: string; error: string | null };

/**
 * 최근 "보냄" 기록 중 매장 폰에서 실패한 문자(시간 초과 등)를 찾음 (2026-12-06 사용자 요청 — 12/4 폰이 멈춰 사진 문자 3통이 안 나갔는데 기록은 "보냄"이었음).
 * 처음 실패 → "retry"(DB에는 failed + "retry:…")로 바꿔 이번 실행에서 한 번 다시 보냄 / 다시 보낸 것도 실패 → "failed"로 두고 매장에 알림
 */
async function findGatewayFailures(now: Date) {
  const since = new Date(now.getTime() - RECHECK_HOURS * 60 * 60 * 1000).toISOString();
  const { data, error } = await createDatabaseClient()
    .from(LOG_TABLE)
    .select("reservation_id, kind, phone, error")
    .eq("state", "sent")
    .like("error", "msg:%")
    .gte("updated_at", since);
  if (error || !data || data.length === 0) return { retry: [] as RecheckRow[], gaveUp: [] as (RecheckRow & { reason: string })[] };
  const status = await getSmsGateStatus(100);
  if (!status) return { retry: [], gaveUp: [] };
  const byId = new Map(status.messages.map((message) => [message.id, message]));

  const retry: RecheckRow[] = [];
  const gaveUp: (RecheckRow & { reason: string })[] = [];
  for (const row of data as RecheckRow[]) {
    const marker = parseSentMarker(row.error);
    const message = marker ? byId.get(marker.messageId) : undefined;
    const reason = message ? gatewayFailure(message) : null;
    if (!marker || !reason) continue;
    const match = { reservation_id: row.reservation_id, kind: row.kind, phone: row.phone, state: "sent" };
    if (marker.retried) {
      await createDatabaseClient()
        .from(LOG_TABLE)
        .update({ state: "failed", error: `다시 보내도 ${reason}`, updated_at: now.toISOString() })
        .match(match);
      gaveUp.push({ ...row, reason: `다시 보내도 ${reason}` });
    } else {
      await createDatabaseClient()
        .from(LOG_TABLE)
        .update({ state: "failed", error: `${RETRY_PREFIX}${reason}`, updated_at: now.toISOString() })
        .match(match);
      retry.push({ ...row, error: reason });
    }
  }
  return { retry, gaveUp };
}

/** 다시 보낼 차례인데 보낼 시간이 지나 못 보낸 기록 → "failed" */
async function closeUnsentRetries(rows: RecheckRow[], resent: Set<string>, now: Date) {
  const closed: RecheckRow[] = [];
  for (const row of rows) {
    if (resent.has(`${row.reservation_id}|${row.kind}|${row.phone}`)) continue;
    // 아직 "retry"로 남은 것만 (사진이 없어 "nophoto"로 바뀐 것 등은 그쪽 알림으로)
    const { data } = await createDatabaseClient()
      .from(LOG_TABLE)
      .update({ state: "failed", error: `${row.error ?? "폰에서 보내지 못함"} — 보낼 시간이 지나 다시 못 보냄`, updated_at: now.toISOString() })
      .match({ reservation_id: row.reservation_id, kind: row.kind, phone: row.phone, state: "failed" })
      .like("error", `${RETRY_PREFIX}%`)
      .select("kind");
    if ((data?.length ?? 0) > 0) closed.push(row);
  }
  return closed;
}

const describeLogRow = (row: RecheckRow) =>
  `${autoSmsKindLabel[row.kind as AutoSms["kind"]] ?? row.kind} · 접수번호 ${row.reservation_id.slice(0, 8).toUpperCase()}${
    getSiteOrigin() ? `
  ${getSiteOrigin()}/admin/${row.reservation_id}` : ""
  }`;

export async function sendDueAutoSms(now: Date = new Date()) {
  if (!getSmsGateEnv()) return { configured: false, sent: 0 };
  const failures = await findGatewayFailures(now).catch(() => ({ retry: [] as RecheckRow[], gaveUp: [] as (RecheckRow & { reason: string })[] }));

  const canceledSince = new Date(now.getTime() - CANCEL_NOTICE_HOURS * 60 * 60 * 1000);
  const paidSince = new Date(now.getTime() - PAYMENT_NOTICE_HOURS * 60 * 60 * 1000);
  const listed = await listAutoSmsReservations(autoSmsDates(now), canceledSince, paidSince);
  const reservations = await markPaidCanceled(listed);
  const dueList = reservations
    .map((reservation) => ({ reservation, due: getDueAutoSms(reservation, now) }))
    .filter((item) => item.due.length > 0);
  const log = dueList.length > 0 ? await readLog(dueList.map((item) => item.reservation.id)) : new Map<string, LogState>();
  // 중복 접수 확인용 — 입금 요청·기한 안내·자동 취소 안내를 보낼 예약의 받는 날, 입금 확인된 예약 (2026-12-15)
  const twinDates = [
    ...new Set(
      dueList.filter((item) => item.due.some((sms) => skipsForDuplicate(item.reservation, sms))).map((item) => item.reservation.request.date),
    ),
  ];
  const paidOnDates = twinDates.length > 0 ? await listPaidOnDates(twinDates).catch(() => []) : [];
  const duplicates: string[] = [];
  const sent: string[] = [];
  const noPhoto: string[] = [];
  const failed: string[] = failures.gaveUp.map((row) => `${row.reason}
${describeLogRow(row)}`);
  const resent = new Set<string>();

  for (const { reservation, due } of dueList) {
    for (const sms of due) {
      const previous = log.get(logKey(reservation.id, sms));
      if (previous === "sending" || previous === "sent" || previous === "failed") continue;

      const twin = skipsForDuplicate(reservation, sms) ? findPaidTwin(reservation, paidOnDates) : null;
      if (twin) {
        // 안 보내고 "보냄"으로 적어 다시 고르지 않게 + 매장에 알림 (취소는 매장이 판단)
        if (await claim(reservation.id, sms, previous)) {
          const twinReceipt = twin.id.slice(0, 8).toUpperCase();
          await writeLog(reservation.id, sms, "sent", `중복 접수 — 같은 날 입금 확인된 ${twinReceipt}가 있어 안 보냄`);
          duplicates.push(`${autoSmsKindLabel[sms.kind]} — 입금 확인된 ${twinReceipt}와 같은 예약자·같은 날\n${describeReservation(reservation)}`);
        }
        continue;
      }

      let photo: ArrayBuffer | null = null;
      let text = sms.text;
      if (sms.withPhoto) {
        const latest = await getLatestCompletionPhoto(reservation.id);
        photo = latest ? await downloadMmsPhoto(reservation.id, latest.name) : null;
        // 문자엔 대표 사진 1장만 붙으니, 여러 장이면 나머지는 링크에서 보라고 (2026-12-19 사용자 요청)
        if (latest) text = withMorePhotosNote(text, latest.count);
        if (!photo) {
          // 사진이 아직 없음 → 처음 한 번만 매장에 알리고, 사진이 올라오면 다음 실행 때 보냄
          if (previous !== "nophoto") {
            await writeLog(reservation.id, sms, "nophoto");
            noPhoto.push(`${autoSmsKindLabel[sms.kind]}\n${describeReservation(reservation)}`);
          }
          continue;
        }
      }

      if (!(await claim(reservation.id, sms, previous))) continue;
      const result = await sendSms({
        phoneNumber: sms.phoneNumber,
        text,
        photo,
        waitForResult: false,
        ttlSeconds: AUTO_TTL_SECONDS,
      });
      if (result.state === "notConfigured") {
        await createDatabaseClient()
          .from(LOG_TABLE)
          .delete()
          .match({ reservation_id: reservation.id, kind: sms.kind, phone: sms.phoneNumber });
        return { configured: false, sent: sent.length };
      }
      if (result.state === "failed") {
        await writeLog(reservation.id, sms, "failed", result.error);
        failed.push(`${autoSmsKindLabel[sms.kind]} — ${result.error}\n${describeReservation(reservation)}`);
        continue;
      }
      await writeLog(reservation.id, sms, "sent", sentMarker(result.state === "pending" || result.state === "sent" ? result.id : undefined, previous === "retry"));
      if (previous === "retry") resent.add(logKey(reservation.id, sms));
      sent.push(`${autoSmsKindLabel[sms.kind]} · ${reservation.request.ordererName}${previous === "retry" ? " (폰에서 못 나가 다시 보냄)" : ""}`);
      // 사진 문자를 보냈으면 관리자 화면 "안내 문자 보냄"도 켬
      if (sms.withPhoto) await updateReservation(reservation.id, { reminderSentAt: new Date().toISOString() }).catch(() => {});
    }
  }

  for (const row of await closeUnsentRetries(failures.retry, resent, now)) {
    failed.push(`${row.error ?? "폰에서 보내지 못함"} — 보낼 시간이 지나 다시 못 보냄
${describeLogRow(row)}`);
  }

  const parts: string[] = [];
  if (noPhoto.length > 0) {
    parts.push(
      `📷 완성 사진이 없어 사진 문자를 아직 안 보냈어요 (${noPhoto.length}건)\n사진을 올리면 10분 안에 자동으로 보내요. 직접 보내셔도 돼요.\n\n${noPhoto.join("\n\n")}`,
    );
  }
  if (duplicates.length > 0) {
    parts.push(
      `🔁 중복 접수로 보여 문자를 안 보냈어요 (${duplicates.length}건)\n같은 예약자·같은 날 입금 확인된 예약이 따로 있어요. 중복이면 이 예약을 취소해 주세요.\n\n${duplicates.join("\n\n")}`,
    );
  }
  if (failed.length > 0) {
    parts.push(`⚠️ 자동 문자를 보내지 못했어요 (${failed.length}건) — 직접 연락해 주세요\n\n${failed.join("\n\n")}`);
  }
  if (sent.length > 0) parts.push(`📱 자동 문자 ${sent.length}통 보냄\n${sent.map((line) => `· ${line}`).join("\n")}`);
  if (parts.length > 0) await sendTelegramMessage(parts.join("\n\n────────\n\n"));

  return { configured: true, sent: sent.length, noPhoto: noPhoto.length, failed: failed.length };
}
