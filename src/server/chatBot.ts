import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { buildChatKnowledge, buildChatToday, CHAT_RULES } from "@/lib/chatKnowledge";
import { toNowInTimeZone } from "@/lib/time";
import { getAnthropicEnv } from "./env";

/**
 * 손님 상담봇 (2027-01-01 사용자 요청) — Claude에게 매장 정보(lib/chatKnowledge)를 주고 손님 질문에 답하게 함.
 * 대화는 저장하지 않음. 매장 정보는 캐시해서 비용을 줄임(날짜 정보는 그 뒤에 따로)
 */

export type ChatTurn = { role: "user" | "assistant"; text: string };

const MODEL = "claude-opus-5-6";

let client: Anthropic | null = null;
let knowledge: string | null = null;

export async function askChatBot(turns: ChatTurn[]): Promise<{ ok: true; text: string } | { ok: false; reason: "off" | "failed" }> {
  const env = getAnthropicEnv();
  if (!env) return { ok: false, reason: "off" };
  client ??= new Anthropic({ apiKey: env.apiKey, timeout: 60_000, maxRetries: 1 });
  knowledge ??= buildChatKnowledge();
  try {
    const response = await client.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system: [
        { type: "text", text: `${CHAT_RULES}\n\n${knowledge}`, cache_control: { type: "ephemeral", ttl: "1h" } },
        { type: "text", text: buildChatToday(toNowInTimeZone(new Date())) },
      ],
      messages: turns.map((turn) => ({ role: turn.role, content: turn.text })),
    });
    if (response.stop_reason === "refusal") return { ok: false, reason: "failed" };
    const text = response.content
      .flatMap((block) => (block.type === "text" ? [block.text] : []))
      .join("")
      .trim();
    return text ? { ok: true, text } : { ok: false, reason: "failed" };
  } catch (error) {
    console.error("[chatBot] 답 만들기 실패", error instanceof Anthropic.APIError ? error.status : error instanceof Error ? error.name : "unknown");
    return { ok: false, reason: "failed" };
  }
}
