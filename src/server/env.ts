import "server-only";

import { getSupabasePublicConfig } from "@/lib/supabaseUrl";

/**
 * 서버 환경변수 — .env.local(로컬) / Vercel 프로젝트 설정(배포)에 넣음. 값은 .env.example 참고.
 * 비밀 키(SUPABASE_SECRET_KEY)는 서버에서만 읽고 브라우저로 절대 보내지 않음.
 */
export function getSupabaseEnv() {
  const publicConfig = getSupabasePublicConfig();
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!publicConfig || !secretKey) return null;
  return { ...publicConfig, secretKey };
}

/**
 * 사이트 주소 — 알림 속 관리자 링크용. 요청 헤더는 조작될 수 있어 쓰지 않고,
 * 배포(Vercel)에서는 Vercel이 넣어주는 실제 사이트 주소, 내 컴퓨터에서는 localhost
 */
export function getSiteOrigin() {
  const production = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (production) return `https://${production}`;
  return process.env.NODE_ENV === "development" ? "http://localhost:3000" : null;
}

/**
 * 새 예약 텔레그램 알림 — 봇 토큰(비밀) + 받을 채팅 id(쉼표로 여러 곳). 둘 중 하나라도 없으면 알림 끔
 */
export function getTelegramEnv() {
  const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
  const chatIds = (process.env.TELEGRAM_CHAT_ID ?? "")
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (!botToken || chatIds.length === 0) return null;
  return { botToken, chatIds };
}

/** 노션 페이지 주소나 id에서 32자리 id만 뽑음 (예: https://www.notion.so/새순-예약-1a2b…) */
export function parseNotionPageId(value: string | undefined) {
  const match = value?.replace(/-/g, "").match(/[0-9a-f]{32}(?![0-9a-f])/i);
  return match ? match[0].toLowerCase() : null;
}

/**
 * 노션 날짜별 예약 표 — NOTION_TOKEN(노션 연결 비밀 토큰) + NOTION_PARENT_PAGE_ID(날짜별 페이지를 만들 노션 페이지 주소 또는 id).
 * 둘 중 하나라도 없으면 노션 올리기 끔
 */
export function getNotionEnv() {
  const token = process.env.NOTION_TOKEN?.trim();
  const parentPageId = parseNotionPageId(process.env.NOTION_PARENT_PAGE_ID);
  if (!token || !parentPageId) return null;
  return { token, parentPageId };
}

/**
 * 전날 "내일 예약 목록" 자동 실행(Vercel Cron) 확인용 비밀 값 — Vercel이 Authorization: Bearer <값>으로 보내줌.
 * 없으면 자동 실행 주소를 아무도 못 부르게 막음
 */
export function getCronSecret() {
  const secret = process.env.CRON_SECRET?.trim();
  return secret && secret.length >= 16 ? secret : null;
}

/** 관리자 페이지에 들어올 수 있는 이메일 (쉼표로 여러 개) */
export function getAdminEmails() {
  return (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

/**
 * 토스페이먼츠 온라인 결제 (계좌이체 = 예약마다 전용 입금 계좌, 개인카드 = 카드 결제창).
 * TOSS_CLIENT_KEY(결제창을 여는 공개 키, test_ck_/live_ck_) + TOSS_SECRET_KEY(비밀 키, test_sk_/live_sk_).
 * 둘 다 있어야 켜짐 — 없으면 예전처럼 매장 계좌 안내 + 카드는 전화(키인) 결제.
 * 시험 키(test_)와 실제 키(live_)를 섞어 넣으면 결제가 안 되므로 같은 종류인지도 확인
 */
export function getTossEnv() {
  const clientKey = process.env.TOSS_CLIENT_KEY?.trim();
  const secretKey = process.env.TOSS_SECRET_KEY?.trim();
  if (!clientKey || !secretKey) return null;
  const clientMode = clientKey.startsWith("live_ck_") ? "live" : clientKey.startsWith("test_ck_") ? "test" : null;
  const secretMode = secretKey.startsWith("live_sk_") ? "live" : secretKey.startsWith("test_sk_") ? "test" : null;
  if (!clientMode || clientMode !== secretMode) {
    console.error("[toss] 키 형식이 맞지 않아 온라인 결제를 껐어요 (test_ck_/test_sk_ 또는 live_ck_/live_sk_ 짝)");
    return null;
  }
  return { clientKey, secretKey, testMode: clientMode === "test" };
}

/**
 * 예약자에게 문자 보내기 — 매장 안드로이드 폰의 SMS Gate 앱(https://sms-gate.app, 무료) 클라우드 접속 정보.
 * 앱 화면 "Cloud server"의 사용자 이름·비밀번호. 둘 중 하나라도 없으면 자동 발송 끔(휴대폰 문자 앱 열기만 됨)
 */
export function getSmsGateEnv() {
  const username = process.env.SMS_GATE_USERNAME?.trim();
  const password = process.env.SMS_GATE_PASSWORD?.trim();
  if (!username || !password) return null;
  return { username, password };
}

/** 네이버 "예약자 관리" 엑셀 비밀번호 (매번 같음 — 2026-11-30 사용자). 관리자 화면 비밀번호 칸을 비우면 이 값으로 엶. 없으면 null */
export function getNaverExcelPassword() {
  return process.env.NAVER_EXCEL_PASSWORD?.trim() || null;
}

/** 카카오퀵 시험 서버 / 실제(운영) 서버 주소 (카카오 T 퀵·도보 배송 API) */
export const KAKAO_QUICK_SANDBOX_URL = "https://open-api-logistics.kakaomobility.com/goa-sandbox-service";
export const KAKAO_QUICK_LIVE_URL = "https://open-api-logistics.kakaomobility.com/goa-open-service";

/**
 * 카카오퀵 배송비 조회 (2026-12-29 사용자 요청) — KAKAO_QUICK_API_KEY(비밀) + KAKAO_QUICK_VENDOR_ID + KAKAO_REST_API_KEY(주소→좌표, 비밀).
 * 셋 다 있어야 켜짐. KAKAO_QUICK_LIVE=1 이면 운영 서버(실제 금액, 카카오 운영 연동 승인 뒤) — 아니면 시험 서버라
 * 손님 화면에는 안 나오고 ?quick=test 주소에서만 보임
 */
export function getKakaoQuickEnv() {
  const apiKey = process.env.KAKAO_QUICK_API_KEY?.trim();
  const vendorId = process.env.KAKAO_QUICK_VENDOR_ID?.trim();
  const restKey = process.env.KAKAO_REST_API_KEY?.trim();
  if (!apiKey || !vendorId || !restKey) return null;
  const live = process.env.KAKAO_QUICK_LIVE?.trim() === "1";
  return { apiKey, vendorId, restKey, live, baseUrl: live ? KAKAO_QUICK_LIVE_URL : KAKAO_QUICK_SANDBOX_URL };
}

/** 손님 상담봇(AI, 2027-01-01 사용자 요청) — ANTHROPIC_API_KEY(비밀)가 있으면 켜짐 */
export function getAnthropicEnv() {
  const apiKey = process.env.ANTHROPIC_API_KEY?.trim();
  return apiKey ? { apiKey } : null;
}
