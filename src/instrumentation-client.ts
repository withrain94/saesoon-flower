/**
 * 화면 스크립트보다 먼저 실행되는 파일 (Next.js instrumentation-client).
 *
 * 옛 휴대폰(아이폰 iOS 14~15.3, 오래된 안드로이드 브라우저)에는 없는 기능을 채워 넣는다.
 * 문법은 package.json의 browserslist 설정으로 빌드할 때 옛 문법으로 바뀌지만,
 * 아래처럼 "나중에 생긴 함수"는 바뀌지 않아서 직접 채워야 화면이 하얗게 뜨지 않는다.
 * (2026-10-26 — 일부 손님이 "사이트가 안 열린다"고 한 원인)
 */

type Indexable<T> = { length: number; [index: number]: T };

/** 뒤에서부터 찾기 (Array.prototype.findLast) — iOS 15.4 미만에 없음 */
function findLastPolyfill<T>(this: T[], predicate: (value: T, index: number, array: T[]) => unknown): T | undefined {
  for (let index = this.length - 1; index >= 0; index -= 1) {
    if (predicate(this[index], index, this)) return this[index];
  }
  return undefined;
}

/** 음수 번호로도 꺼내기 (Array/String.prototype.at) — iOS 15.4 미만에 없음 */
function atPolyfill<T>(this: Indexable<T>, index: number): T | undefined {
  const position = Math.trunc(index) || 0;
  const target = position < 0 ? this.length + position : position;
  return target < 0 || target >= this.length ? undefined : this[target];
}

function define(target: object, name: string, value: unknown) {
  if (name in target) return;
  Object.defineProperty(target, name, { value, writable: true, configurable: true });
}

define(Array.prototype, "findLast", findLastPolyfill);
define(Array.prototype, "at", atPolyfill);
define(String.prototype, "at", atPolyfill);
define(Object, "hasOwn", (target: object, key: PropertyKey) =>
  Object.prototype.hasOwnProperty.call(target, key),
);

/*
 * 막히면 자동 새로고침 (2026-12-30 사용자 요청).
 * 사이트를 새로 올린 뒤 열어 둔 옛 화면에서 저장·페이지 넘김이 실패하면 멈춘 채 기다리지 않게 한 번 새로고침한다.
 * - 서버가 "이 저장 기능(Server Action)을 모른다"고 답할 때 (x-nextjs-action-not-found) — 저장이 실행되지 않은 경우라 다시 해도 안전
 * - 화면 조각(스크립트) 파일을 못 받을 때 (ChunkLoadError 등)
 * 새로고침이 되풀이되지 않게 1분에 한 번만. (Vercel Skew Protection이 대부분 막아 주고, 이건 그래도 남는 경우용)
 */
const RELOAD_KEY = "saesoon:auto-reload-at";
const RELOAD_GAP_MS = 60_000;

function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Date.now() - last < RELOAD_GAP_MS) return;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    // 저장소를 못 쓰면(사생활 보호 모드 등) 그냥 한 번 새로고침
  }
  const notice = document.createElement("div");
  notice.textContent = "사이트가 업데이트되어 새로고침할게요… · Updating, reloading…";
  notice.setAttribute("role", "status");
  notice.style.cssText =
    "position:fixed;left:50%;top:16px;transform:translateX(-50%);z-index:2147483647;padding:10px 16px;border-radius:12px;background:rgba(0,0,0,.8);color:#fff;font-size:14px;";
  document.body?.appendChild(notice);
  setTimeout(() => window.location.reload(), 600);
}

function isStaleChunkError(reason: unknown) {
  const text = reason instanceof Error ? `${reason.name} ${reason.message}` : String(reason ?? "");
  return /ChunkLoadError|Loading chunk [\w-]+ failed|Loading CSS chunk|Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(text);
}

if (typeof window !== "undefined") {
  const originalFetch = window.fetch.bind(window);
  window.fetch = async (...args: Parameters<typeof fetch>) => {
    const response = await originalFetch(...args);
    if (response.headers.get("x-nextjs-action-not-found") === "1") reloadOnce();
    return response;
  };
  window.addEventListener("error", (event) => {
    if (isStaleChunkError(event.error ?? event.message)) reloadOnce();
  });
  window.addEventListener("unhandledrejection", (event) => {
    if (isStaleChunkError(event.reason)) reloadOnce();
  });
}
