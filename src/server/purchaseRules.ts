import "server-only";

import { sanitizePurchaseRules, type PurchaseRules } from "@/lib/purchaseInvoices";
import { createDatabaseClient } from "./supabase";

/**
 * 매입 계산서 확인의 "짝지은 규칙"(통장 이름 → 업체 / 계산서 필요 없음, 종이로 받음 표시) 저장.
 * 통장·홈택스 자료 자체는 저장하지 않음(브라우저에서만 맞춰 봄).
 * 추가 SQL 없이 쓰려고 **비공개 보관함** admin-data 의 JSON 파일 하나에 둠 (처음 저장할 때 보관함 자동 생성).
 */
const BUCKET = "admin-data";
const FILE = "purchase-rules.json";

let bucketReady = false;

async function ensureBucket() {
  if (bucketReady) return;
  const storage = createDatabaseClient().storage;
  const { data } = await storage.getBucket(BUCKET);
  if (!data) {
    const { error } = await storage.createBucket(BUCKET, { public: false });
    if (error && !/exist/i.test(error.message)) throw new Error(error.message);
  }
  bucketReady = true;
}

/** 파일이 정말 없는지 (보관함이 없거나 목록에 파일이 없음) — 잠깐 연결이 안 된 것과 구분해야 저장할 때 규칙을 날리지 않음 */
async function rulesFileMissing() {
  const storage = createDatabaseClient().storage;
  const { data: bucket } = await storage.getBucket(BUCKET);
  if (!bucket) return true;
  const { data, error } = await storage.from(BUCKET).list("", { search: FILE });
  if (error) throw new Error(error.message);
  return !data.some((file) => file.name === FILE);
}

/** 저장된 규칙 — 아직 없으면 빈 규칙, 읽지 못하면 오류 */
export async function readPurchaseRules(): Promise<PurchaseRules> {
  const { data, error } = await createDatabaseClient().storage.from(BUCKET).download(FILE);
  if (error || !data) {
    if (await rulesFileMissing()) return sanitizePurchaseRules(null);
    throw new Error(error?.message ?? "규칙 파일을 읽지 못했습니다.");
  }
  try {
    return sanitizePurchaseRules(JSON.parse(await data.text()));
  } catch {
    return sanitizePurchaseRules(null);
  }
}

export async function writePurchaseRules(rules: PurchaseRules) {
  await ensureBucket();
  const { error } = await createDatabaseClient()
    .storage.from(BUCKET)
    .upload(FILE, JSON.stringify(rules), { contentType: "application/json", upsert: true, cacheControl: "0" });
  if (error) throw new Error(error.message);
}
