import "server-only";

import { randomUUID } from "node:crypto";
import { createDatabaseClient } from "./supabase";

/**
 * 완성 사진 — 관리자가 상품을 만든 뒤 찍어서 올리는 예약별 사진.
 * 손님 사진(메시지·이름이 보일 수 있음)이라 **비공개 보관함**에 두고, 볼 때마다 1시간짜리 임시 주소를 만듦.
 * 보관함이 없으면 처음 올릴 때 자동으로 만듦 (추가 SQL 필요 없음).
 *   {예약id}/full/{이름}.jpg — 화면용 (긴 변 1200px)
 *   {예약id}/mms/{이름}.jpg  — 사진 문자 첨부용 (작게)
 */
const BUCKET = "completion-photos";

/** 예약 하나에 올릴 수 있는 완성 사진 수 */
export const MAX_COMPLETION_PHOTOS = 10;

/** 임시 주소 유효 시간(초) */
const SIGNED_URL_SECONDS = 60 * 60;

export type CompletionPhoto = { name: string; url: string };

let bucketReady = false;

async function ensureBucket() {
  if (bucketReady) return;
  const storage = createDatabaseClient().storage;
  const { data } = await storage.getBucket(BUCKET);
  if (!data) {
    const { error } = await storage.createBucket(BUCKET, { public: false });
    // 동시에 두 곳에서 만들면 "이미 있음" 오류 — 괜찮음
    if (error && !/exist/i.test(error.message)) throw new Error(error.message);
  }
  bucketReady = true;
}

/** 사진 이름 — 올린 순서대로 정렬되도록 시각을 앞에 */
function newPhotoName() {
  return `${Date.now()}-${randomUUID().slice(0, 8)}.jpg`;
}

/** 파일 이름 검사 (지우기·첨부 요청에 다른 경로가 섞이지 않게) */
export function isPhotoName(name: string) {
  return /^[0-9]{13}-[0-9a-f]{8}\.jpg$/.test(name);
}

/** 그 예약의 완성 사진 — 올린 순서, 임시 주소 포함 (보관함이 없으면 빈 목록) */
export async function listCompletionPhotos(reservationId: string): Promise<CompletionPhoto[]> {
  const storage = createDatabaseClient().storage.from(BUCKET);
  const { data, error } = await storage.list(`${reservationId}/full`, {
    limit: 100,
    sortBy: { column: "name", order: "asc" },
  });
  if (error || !data) return [];
  const names = data.map((file) => file.name).filter(isPhotoName);
  if (names.length === 0) return [];

  const { data: signed, error: signError } = await storage.createSignedUrls(
    names.map((name) => `${reservationId}/full/${name}`),
    SIGNED_URL_SECONDS,
  );
  if (signError || !signed) return [];
  return names.flatMap((name, index) => {
    const url = signed[index]?.signedUrl;
    return url ? [{ name, url }] : [];
  });
}

/** 가장 최근에 올린 완성 사진 이름 + 전체 장수 (없으면 null) — 자동 사진 문자용 (여러 장이면 문자에 "나머지는 링크에서" 안내) */
export async function getLatestCompletionPhoto(reservationId: string): Promise<{ name: string; count: number } | null> {
  const { data, error } = await createDatabaseClient()
    .storage.from(BUCKET)
    .list(`${reservationId}/mms`, { limit: 100, sortBy: { column: "name", order: "desc" } });
  if (error || !data) return null;
  const names = data.map((file) => file.name).filter(isPhotoName);
  return names.length > 0 ? { name: names[0], count: names.length } : null;
}

/** 사진 올리기 — 화면용·문자용 두 크기를 같은 이름으로 저장 */
export async function uploadCompletionPhoto(reservationId: string, full: ArrayBuffer, mms: ArrayBuffer) {
  await ensureBucket();
  const storage = createDatabaseClient().storage.from(BUCKET);
  const name = newPhotoName();
  const options = { contentType: "image/jpeg", upsert: false };
  // 두 크기를 동시에 저장 (2026-11-28 사용자 요청: 속도) — 하나라도 실패하면 둘 다 지움
  const [first, second] = await Promise.all([
    storage.upload(`${reservationId}/full/${name}`, full, options),
    storage.upload(`${reservationId}/mms/${name}`, mms, options),
  ]);
  if (first.error || second.error) {
    await storage.remove([`${reservationId}/full/${name}`, `${reservationId}/mms/${name}`]).catch(() => {});
    throw new Error((first.error ?? second.error)!.message);
  }
  return name;
}

export async function deleteCompletionPhoto(reservationId: string, name: string) {
  const { error } = await createDatabaseClient()
    .storage.from(BUCKET)
    .remove([`${reservationId}/full/${name}`, `${reservationId}/mms/${name}`]);
  if (error) throw new Error(error.message);
}

/** 사진 문자에 붙일 작은 사진 (없으면 null) */
export async function downloadMmsPhoto(reservationId: string, name: string): Promise<ArrayBuffer | null> {
  const { data, error } = await createDatabaseClient().storage.from(BUCKET).download(`${reservationId}/mms/${name}`);
  if (error || !data) return null;
  return data.arrayBuffer();
}

/**
 * 기사님 배송 완료 사진 (2026-12-29 사용자 요청) — 같은 비공개 보관함 {예약id}/driver/{이름}.jpg.
 * 기사님 화면(/driver)에서 올리고, 관리자 상세에서 봄
 */
export const MAX_DRIVER_PHOTOS = 5;

export async function listDriverPhotos(reservationId: string): Promise<CompletionPhoto[]> {
  const storage = createDatabaseClient().storage.from(BUCKET);
  const { data, error } = await storage.list(`${reservationId}/driver`, { limit: 100, sortBy: { column: "name", order: "asc" } });
  if (error || !data) return [];
  const names = data.map((file) => file.name).filter(isPhotoName);
  if (names.length === 0) return [];
  const { data: signed, error: signError } = await storage.createSignedUrls(
    names.map((name) => `${reservationId}/driver/${name}`),
    SIGNED_URL_SECONDS,
  );
  if (signError || !signed) return [];
  return names.flatMap((name, index) => {
    const url = signed[index]?.signedUrl;
    return url ? [{ name, url }] : [];
  });
}

/** 기사님 사진 올리기 — mms(사진 문자용 작은 사진, {예약id}/driver-mms/)가 있으면 같이 (2026-12-30 배송 완료 문자) */
export async function uploadDriverPhoto(reservationId: string, photo: ArrayBuffer, mms: ArrayBuffer | null = null) {
  await ensureBucket();
  const name = newPhotoName();
  const storage = createDatabaseClient().storage.from(BUCKET);
  const { error } = await storage.upload(`${reservationId}/driver/${name}`, photo, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error(error.message);
  if (mms) {
    // 문자용 사진은 못 올려도 사진 올리기는 성공으로 (문자는 글자만 나감)
    await storage.upload(`${reservationId}/driver-mms/${name}`, mms, { contentType: "image/jpeg", upsert: false }).catch(() => null);
  }
  return name;
}

/** 기사님 사진의 사진 문자용 작은 사진 (없으면 null) */
export async function downloadDriverMmsPhoto(reservationId: string, name: string): Promise<ArrayBuffer | null> {
  const { data, error } = await createDatabaseClient().storage.from(BUCKET).download(`${reservationId}/driver-mms/${name}`);
  if (error || !data) return null;
  return data.arrayBuffer();
}

export async function deleteDriverPhoto(reservationId: string, name: string) {
  const { error } = await createDatabaseClient().storage.from(BUCKET).remove([`${reservationId}/driver/${name}`, `${reservationId}/driver-mms/${name}`]);
  if (error) throw new Error(error.message);
}
