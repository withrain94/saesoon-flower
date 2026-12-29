"use server";

import { refresh, revalidatePath } from "next/cache";
import { isReservationId, requireAdmin } from "../auth";
import { setReviewShown } from "../reservations";

/** 손님 후기를 첫 화면 '손님 후기'에 보이기/숨기기 (2026-12-30 사용자 요청 — 관리자가 고른 것만 공개) */
export async function setReviewVisibility(id: string, shown: boolean): Promise<{ error: string | null }> {
  await requireAdmin();
  if (!isReservationId(id)) return { error: "잘못된 요청이에요." };
  try {
    const saved = await setReviewShown(id, shown);
    if (!saved) return { error: "후기를 찾지 못했어요." };
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." };
  }
  revalidatePath("/");
  refresh();
  return { error: null };
}
