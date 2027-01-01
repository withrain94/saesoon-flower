"use server";

import { headers } from "next/headers";
import { askChatBot, type ChatTurn } from "../chatBot";

/**
 * 손님 상담봇 질문 (2027-01-01 사용자 요청) — 누구나 부를 수 있으므로 길이·개수를 자르고, 너무 많이 부르면 막음(서버 메모리 기준).
 * 대화 내용은 저장·기록하지 않음
 */

export type ChatResponse = { ok: true; text: string } | { ok: false; reason: "off" | "failed" | "busy" | "invalid" };

const MAX_TURNS = 12;
const MAX_USER_LENGTH = 500;
const MAX_ASSISTANT_LENGTH = 2000;
const IP_WINDOW_MS = 10 * 60_000;
const IP_MAX = 20;
const GLOBAL_WINDOW_MS = 60 * 60_000;
const GLOBAL_MAX = 400;

const ipHits = new Map<string, number[]>();
let globalHits: number[] = [];

function allow(ip: string) {
  const now = Date.now();
  globalHits = globalHits.filter((at) => now - at < GLOBAL_WINDOW_MS);
  const hits = (ipHits.get(ip) ?? []).filter((at) => now - at < IP_WINDOW_MS);
  if (hits.length >= IP_MAX || globalHits.length >= GLOBAL_MAX) return false;
  hits.push(now);
  globalHits.push(now);
  ipHits.set(ip, hits);
  if (ipHits.size > 5000) ipHits.clear();
  return true;
}

export async function askChat(input: unknown): Promise<ChatResponse> {
  if (!Array.isArray(input) || input.length === 0) return { ok: false, reason: "invalid" };
  const turns: ChatTurn[] = [];
  for (const item of input.slice(-MAX_TURNS)) {
    const raw = (typeof item === "object" && item !== null ? item : {}) as Record<string, unknown>;
    if ((raw.role !== "user" && raw.role !== "assistant") || typeof raw.text !== "string") return { ok: false, reason: "invalid" };
    const text = raw.text.trim().slice(0, raw.role === "user" ? MAX_USER_LENGTH : MAX_ASSISTANT_LENGTH);
    if (text) turns.push({ role: raw.role, text });
  }
  // 첫 말은 손님, 마지막도 손님 질문
  while (turns.length > 0 && turns[0].role !== "user") turns.shift();
  if (turns.length === 0 || turns[turns.length - 1].role !== "user") return { ok: false, reason: "invalid" };

  const ip = (await headers()).get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!allow(ip)) return { ok: false, reason: "busy" };
  return askChatBot(turns);
}
