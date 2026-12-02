"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { isReservationStatus } from "@/data/reservationStatus";
import { ko } from "@/i18n/ko";
import { getEventOn } from "@/data/events";
import { NOTION_SYNC_STATUSES, notionPageTitle } from "@/lib/notionReservation";
import type { ReservationRequest } from "@/types/reservation";
import { applyRecipientEdit, type RecipientEditInput } from "@/lib/recipientEdit";
import { ADMIN_HOME_PATH, ADMIN_LOGIN_PATH, isReservationId, requireAdmin } from "../auth";
import { sendDueAutoSms } from "../autoSms";
import { getAdminEmails, getSupabaseEnv } from "../env";
import { removeReservationFromNotionDate, syncReservationToNotion, type NotionSyncResult } from "../notion";
import { getReservation, updateReservation } from "../reservations";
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
export async function editReservationInfo(id: string, edit: RecipientEditInput): Promise<AdminFormState> {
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
    removed ? undefined : `노션 ‘${notionPageTitle(oldDate)}’ 표의 예전 줄은 지우지 못했어요. 노션에서 직접 지워 주세요.`,
    moved ? describeEventMove(reservation.request, applied.request) : undefined,
  ]
    .filter(Boolean)
    .join(" ");
  refresh();
  return { error: null, savedAt: Date.now(), notice: notice || undefined };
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
