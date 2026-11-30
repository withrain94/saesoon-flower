"use server";

import { revalidatePath } from "next/cache";
import { buildNaverReservationRequest, type NaverDraft } from "@/lib/naverBooking";
import { compareNaverExcel, groupNaverExcelRows, type NaverExcelCheck } from "@/lib/naverExcel";
import { requireAdmin } from "../auth";
import { getNaverExcelPassword } from "../env";
import { syncReservationToNotionById } from "../notion";
import { readNaverExcel } from "../naverExcel";
import {
  findReservationIdByNaverBookingNumber,
  insertReservation,
  listNaverReservationSummaries,
  updateReservation,
} from "../reservations";

export type NaverImportResult =
  | { ok: true; id: string }
  | { ok: false; error: string; existingId?: string };

/**
 * 네이버 예약 옮겨 넣기 — 관리자가 고친 칸을 다시 검사해 저장.
 * 결제는 네이버에서 끝났으니 바로 "입금·결제 확인"(사용자 결정), 노션 표도 맞춤. 새 예약 텔레그램 알림은 보내지 않음(매장이 직접 넣는 예약)
 */
export async function importNaverReservation(draft: NaverDraft): Promise<NaverImportResult> {
  await requireAdmin();

  const built = buildNaverReservationRequest(draft, new Date().toISOString());
  if (!built.ok) return built;
  const { request } = built;

  try {
    const existingId = await findReservationIdByNaverBookingNumber(request.naver!.bookingNumber);
    if (existingId) return { ok: false, error: "이 네이버 예약번호는 이미 넣었어요.", existingId };

    const id = await insertReservation(request);
    await updateReservation(id, { status: "confirmed" });
    await syncReservationToNotionById(id);
    revalidatePath("/admin");
    return { ok: true, id };
  } catch (error) {
    // 동시에 두 번 저장된 경우 — DB의 같은 네이버 예약번호 막기(schema.sql 2026-11-30)에 걸림
    if ((error as { code?: unknown } | null)?.code === "23505") {
      const existingId = await findReservationIdByNaverBookingNumber(request.naver!.bookingNumber).catch(() => null);
      return { ok: false, error: "이 네이버 예약번호는 이미 넣었어요.", existingId: existingId ?? undefined };
    }
    return { ok: false, error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}

export type NaverExcelCheckResult =
  | { ok: true; check: NaverExcelCheck }
  | { ok: false; error: string };

const EXCEL_ERRORS: Record<string, string> = {
  needPassword: "비밀번호로 잠긴 파일이에요. 네이버에서 내려받을 때 정한 비밀번호를 적어 주세요.",
  wrongPassword: "비밀번호가 맞지 않아요. 네이버에서 내려받을 때 정한 비밀번호를 다시 확인해 주세요.",
  unsupported: "이 엑셀 파일은 열 수 없는 방식으로 잠겨 있어요.",
  notExcel: "엑셀(.xlsx) 파일이 아니에요. 네이버 \"예약자 관리\"에서 내려받은 파일을 골라 주세요.",
  noHeader: "\"예약번호\" 칸을 찾지 못했어요. 네이버 \"예약자 관리\" 엑셀이 맞는지 확인해 주세요.",
};

/**
 * 네이버 "예약자 관리" 엑셀로 빠진·중복 예약 확인 (2026-11-30 사용자 요청).
 * 파일·비밀번호는 저장하지 않고 비교만 함. 엑셀은 이름·전화번호가 가려져 있어 예약번호로 맞춤 — 규칙은 lib/naverExcel.ts
 */
export async function checkNaverExcel(formData: FormData): Promise<NaverExcelCheckResult> {
  await requireAdmin();
  const file = formData.get("file");
  // 칸을 비우면 저장해 둔 비밀번호(NAVER_EXCEL_PASSWORD)로
  const password = String(formData.get("password") ?? "").trim() || getNaverExcelPassword() || "";
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "엑셀 파일을 골라 주세요." };
  if (file.size > 2_500_000) return { ok: false, error: "파일이 너무 커요. 기간을 나눠서 내려받아 주세요." };

  const read = readNaverExcel(new Uint8Array(await file.arrayBuffer()), password);
  if (!read.ok) return { ok: false, error: EXCEL_ERRORS[read.code] };
  const excel = groupNaverExcelRows(read.rows);
  if (excel.length === 0) return { ok: false, error: "엑셀에 예약이 없어요." };

  try {
    return { ok: true, check: compareNaverExcel(excel, await listNaverReservationSummaries()) };
  } catch {
    return { ok: false, error: "사이트 예약을 불러오지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
}
