import "server-only";

import { emptyPosSales, sanitizePosSales, type PosSalesData } from "@/lib/posSales";
import { createDatabaseClient } from "./supabase";

/**
 * 페이히어 포스 매출(날짜별 합계) 저장 — 비공개 보관함 admin-data 의 pos-sales.json 하나 (추가 SQL 없음, 처음 저장할 때 보관함 자동 생성).
 * 결제 한 건씩은 저장하지 않음(lib/posSales).
 */
const BUCKET = "admin-data";
const FILE = "pos-sales.json";

async function ensureBucket() {
  const storage = createDatabaseClient().storage;
  const { data } = await storage.getBucket(BUCKET);
  if (!data) {
    const { error } = await storage.createBucket(BUCKET, { public: false });
    if (error && !/exist/i.test(error.message)) throw new Error(error.message);
  }
}

async function fileMissing() {
  const storage = createDatabaseClient().storage;
  const { data: bucket } = await storage.getBucket(BUCKET);
  if (!bucket) return true;
  const { data, error } = await storage.from(BUCKET).list("", { search: FILE });
  if (error) throw new Error(error.message);
  return !data.some((file) => file.name === FILE);
}

/** 저장된 포스 매출 — 아직 없으면 빈 값, 읽지 못하면 오류(저장할 때 기존 값을 날리지 않게) */
export async function readPosSales(): Promise<PosSalesData> {
  const { data, error } = await createDatabaseClient().storage.from(BUCKET).download(FILE);
  if (error || !data) {
    if (await fileMissing()) return { ...emptyPosSales, days: {}, uploads: [] };
    throw new Error(error?.message ?? "포스 매출 파일을 읽지 못했습니다.");
  }
  return sanitizePosSales(JSON.parse(await data.text()));
}

export async function writePosSales(sales: PosSalesData) {
  await ensureBucket();
  const { error } = await createDatabaseClient()
    .storage.from(BUCKET)
    .upload(FILE, JSON.stringify(sales), { contentType: "application/json", upsert: true, cacheControl: "0" });
  if (error) throw new Error(error.message);
}
