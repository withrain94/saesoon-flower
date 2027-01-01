import "server-only";

import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { parseDrivers, serializeDrivers, upsertDriver, type Driver } from "@/lib/drivers";
import { createDatabaseClient } from "./supabase";

/**
 * 기사님 화면(/driver) 들어가기 (2026-12-29 사용자 요청 — 관리자 화면 대신 배송 전용 화면, 문자 없이).
 * 기사님 번호는 공개 저장소에 적지 않고 비공개 보관함 admin-data/driver.json 에 둠 (관리자 화면에서 바꿈).
 * 기사님이 번호를 맞게 넣으면 쿠키(번호 + 비밀값으로 만든 서명)를 30일 둠 — 번호를 바꾸면 예전 쿠키는 저절로 안 맞음.
 * 기사님 여러 명 (2027-01-01 사용자 요청) — 기사님마다 비밀값이 달라 쿠키로 어느 기사님인지 앎. 형식은 lib/drivers.
 */
const BUCKET = "admin-data";
const FILE = "driver.json";
const COOKIE = "saesoon_driver";
const COOKIE_DAYS = 30;

let cache: { drivers: Driver[]; at: number } | null = null;
const CACHE_MS = 60_000;

async function ensureBucket() {
  const storage = createDatabaseClient().storage;
  const { data } = await storage.getBucket(BUCKET);
  if (!data) {
    const { error } = await storage.createBucket(BUCKET, { public: false });
    if (error && !/exist/i.test(error.message)) throw new Error(error.message);
  }
}

/** 등록된 기사님 목록 (첫 번째가 처음 등록한 기사님) — 없거나 못 읽으면 []. fresh면 방금 저장한 값까지 새로 읽음 */
export async function readDrivers(fresh = false): Promise<Driver[]> {
  if (!fresh && cache && Date.now() - cache.at < CACHE_MS) return cache.drivers;
  const { data, error } = await createDatabaseClient().storage.from(BUCKET).download(FILE);
  if (error || !data) return [];
  try {
    const drivers = parseDrivers(JSON.parse(await data.text()));
    if (drivers.length > 0) cache = { drivers, at: Date.now() };
    return drivers;
  } catch {
    return [];
  }
}

export async function findDriver(id: string): Promise<Driver | null> {
  const find = (drivers: Driver[]) => drivers.find((driver) => driver.id === id) ?? null;
  // 방금 추가한 기사님은 이 서버 메모리에 아직 없을 수 있어 한 번 더 읽음
  return find(await readDrivers()) ?? find(await readDrivers(true));
}

/** 기사님 추가(id = null)·고치기. 실패 이유가 있으면 문구 */
export async function saveDriver(input: { id: string | null; name: string; phone: string }): Promise<string | null> {
  await ensureBucket();
  const storage = createDatabaseClient().storage.from(BUCKET);
  const current = await readDrivers(true);
  if (current.length === 0) {
    // 잠깐 못 읽은 것을 "없음"으로 보고 덮어쓰면 기존 기사님이 지워지므로 파일이 정말 없는지 확인
    const { data, error } = await storage.list("", { search: FILE });
    if (error || data.some((file) => file.name === FILE)) throw new Error("driver settings unreadable");
  }
  const result = upsertDriver(current, input, {
    id: () => randomBytes(6).toString("hex"),
    secret: () => randomBytes(32).toString("hex"),
  });
  if (result.error !== null) return result.error;
  const { error } = await storage.upload(FILE, JSON.stringify(serializeDrivers(result.drivers)), {
    contentType: "application/json",
    upsert: true,
    cacheControl: "0",
  });
  if (error) throw new Error(error.message);
  cache = { drivers: result.drivers, at: Date.now() };
  return null;
}

function sign(driver: Driver) {
  return createHmac("sha256", driver.secret).update(`driver:${driver.phone}`).digest("hex");
}

/** 지금 브라우저로 들어와 있는 기사님 — 없으면 null */
export async function getSessionDriver(): Promise<Driver | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  const given = Buffer.from(value);
  const match = (drivers: Driver[]) =>
    drivers.find((driver) => {
      const expected = Buffer.from(sign(driver));
      return given.length === expected.length && timingSafeEqual(given, expected);
    }) ?? null;
  return match(await readDrivers()) ?? match(await readDrivers(true));
}

/** 번호가 맞으면 쿠키를 둠 → true */
export async function startDriverSession(phoneDigits: string): Promise<boolean> {
  const driver = (await readDrivers(true)).find((candidate) => candidate.phone === phoneDigits);
  if (!driver) return false;
  (await cookies()).set(COOKIE, sign(driver), {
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
