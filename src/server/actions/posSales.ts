"use server";

import { revalidatePath } from "next/cache";
import { mergePosFile, posCoverage, sanitizeParsedPosFile } from "@/lib/posSales";
import { requireAdmin } from "../auth";
import { readPosSales, writePosSales } from "../posSales";

export type SavePosSalesResult =
  | { error: string }
  | { error: null; from: string; to: string; days: number; coverage: { first: string; last: string } | null };

/** 브라우저에서 읽은 페이히어 엑셀(날짜별 합계)을 저장 — 같은 기간을 다시 올리면 그 기간은 새 값으로 바뀜 */
export async function savePosSalesFile(raw: unknown): Promise<SavePosSalesResult> {
  await requireAdmin();
  const file = sanitizeParsedPosFile(raw);
  if (!file) return { error: "엑셀 내용을 알아보지 못했어요. 파일을 다시 올려 주세요." };
  try {
    const merged = mergePosFile(await readPosSales(), file, new Date().toISOString());
    await writePosSales(merged);
    revalidatePath("/admin/sales");
    return { error: null, from: file.from, to: file.to, days: Object.keys(file.days).length, coverage: posCoverage(merged) };
  } catch {
    return { error: "저장하지 못했어요. 잠시 후 다시 올려 주세요." };
  }
}
