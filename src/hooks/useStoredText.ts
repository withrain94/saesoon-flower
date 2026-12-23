import { useSyncExternalStore } from "react";

/**
 * 브라우저 저장소(localStorage) 글 하나 읽기 — 서버 렌더링·첫 화면은 null, 그 뒤 저장된 값으로 바뀜 (hydration 오류 없음).
 * 사생활 보호 모드 등 저장소를 못 쓰면 늘 null
 */
const CHANGE_EVENT = "saesoon-stored-text-change";

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function read(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function useStoredText(key: string): string | null {
  return useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
}

/** 저장 (notify: 이 화면의 useStoredText도 새 값으로 다시 그림) */
export function writeStoredText(key: string, value: string, { notify = true } = {}) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    return;
  }
  if (notify) window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function removeStoredText(key: string) {
  try {
    window.localStorage.removeItem(key);
  } catch {
    return;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}
