import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { createDatabaseClient } from "./supabase";

/**
 * 기사님 화면(/driver) 들어가기 (2026-12-29 사용자 요청 — 관리자 화면 대신 배송 전용 화면, 문자 없이).
 * 기사님 번호는 공개 저장소에 적지 않고 비공개 보관함 admin-data/driver.json 에 둠 (관리자 화면에서 바꿈).
 * 기사님이 번호를 맞게 넣으면 쿠키(번호 + 비밀값으로 만든 서명)를 30일 둠 — 번호를 바꾸면 예전 쿠키는 저절로 안 맞음.
 */
const BUCKET = "admin-data";
const FILE = "driver.json";
const COOKIE = "saesoon_driver";
const COOKIE_DAYS = 30;

/** phone = 숫자만, secret = 쿠키 서명용 무작위 값 */
type DriverSettings = { phone: string; secret: string };

let cache: { settings: DriverSettings; at: number } | null = null;
const CACHE_MS = 60_000;

async function ensureBucket() {
  const storage = createDatabaseClient().storage;
  const { data } = await storage.getBucket(BUCKET);
  if (!data) {
    const { error } = await storage.createBucket(BUCKET, { public: false });
    if (error && !/exist/i.test(error.message)) throw new Error(error.message);
  }
}

function sanitize(value: unknown): DriverSettings | null {
  if (!value || typeof value !== "object") return null;
  const { phone, secret } = value as Record<string, unknown>;
  if (typeof phone !== "string" || typeof secret !== "string" || secret.length < 32) return null;
  return { phone, secret };
}

/** 저장된 설정 — 없으면 null (아직 기사님 번호를 안 넣음) */
export async function readDriverSettings(): Promise<DriverSettings | null> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.settings;
  const { data, error } = await createDatabaseClient().storage.from(BUCKET).download(FILE);
  if (error || !data) return null;
  try {
    const settings = sanitize(JSON.parse(await data.text()));
    if (settings) cache = { settings, at: Date.now() };
    return settings;
  } catch {
    return null;
  }
}

/** 기사님 번호 저장 (숫자만). 번호가 바뀌면 비밀값도 새로 — 예전 기기는 다시 번호를 넣어야 함 */
export async function writeDriverPhone(phone: string) {
  const current = await readDriverSettings();
  const settings: DriverSettings = {
    phone,
    secret: current && current.phone === phone ? current.secret : randomBytes(32).toString("hex"),
  };
  await ensureBucket();
  const { error } = await createDatabaseClient()
    .storage.from(BUCKET)
    .upload(FILE, JSON.stringify(settings), { contentType: "application/json", upsert: true, cacheControl: "0" });
  if (error) throw new Error(error.message);
  cache = { settings, at: Date.now() };
}

function sign(settings: DriverSettings) {
  return createHmac("sha256", settings.secret).update(`driver:${settings.phone}`).digest("hex");
}

/** 지금 브라우저가 기사님으로 들어와 있는지 */
export async function hasDriverSession(): Promise<boolean> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return false;
  const settings = await readDriverSettings();
  if (!settings) return false;
  const expected = Buffer.from(sign(settings));
  const given = Buffer.from(value);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/** 번호가 맞으면 쿠키를 둠 → true */
export async function startDriverSession(phoneDigits: string): Promise<boolean> {
  const settings = await readDriverSettings();
  if (!settings || settings.phone !== phoneDigits) return false;
  (await cookies()).set(COOKIE, sign(settings), {
    httpOnly: true,
    secure: true,
    sameSite: "lax",
    path: "/",
    maxAge: COOKIE_DAYS * 24 * 60 * 60,
  });
  return true;
}

export async function endDriverSession() {
  (await cookies()).delete(COOKIE);
}
