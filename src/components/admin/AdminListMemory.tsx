"use client";

import { useEffect } from "react";

/** 관리자 목록 기억 — 상세에서 돌아와도 직전에 보던 목록(필터·검색·스크롤)이 나오게 (2027-01-03 사용자 요청) */
const LIST_URL_KEY = "admin:listUrl";
const LIST_SCROLL_KEY = "admin:listScroll";
/** 이보다 오래 지난 스크롤 위치는 되살리지 않음 */
const RESTORE_WITHIN_MS = 60 * 60 * 1000;
/** 접고 펼친 칸(🧰 도구·분석 메뉴 등) — 창을 닫았다 열어도 기억 (2027-01-03 사용자 요청 "모두 기억") */
const DETAILS_KEY = "admin:openDetails";

/** 관리자 화면의 접는 칸마다 이름표 = 제목 글자 */
function detailsName(details: HTMLDetailsElement): string {
  return details.querySelector("summary")?.textContent?.replace(/\s+/g, " ").trim() ?? "";
}

/** 접는 칸 상태 되살리고, 바뀔 때마다 저장 — 떼어낼 함수를 돌려줌 */
function rememberDetails(): () => void {
  let saved: Record<string, boolean> = {};
  try {
    saved = JSON.parse(localStorage.getItem(DETAILS_KEY) ?? "{}") as Record<string, boolean>;
  } catch {
    saved = {};
  }
  const all = [...document.querySelectorAll<HTMLDetailsElement>("details")];
  for (const details of all) {
    const name = detailsName(details);
    if (name && typeof saved[name] === "boolean") details.open = saved[name];
  }
  const onToggle = (event: Event) => {
    const details = event.target;
    if (!(details instanceof HTMLDetailsElement)) return;
    const name = detailsName(details);
    if (!name) return;
    saved[name] = details.open;
    try {
      localStorage.setItem(DETAILS_KEY, JSON.stringify(saved));
    } catch {
      // 무시
    }
  };
  // toggle은 거품이 안 올라가서 잡는 단계에서 받음
  document.addEventListener("toggle", onToggle, true);
  return () => document.removeEventListener("toggle", onToggle, true);
}

/** 지금 목록 주소 (/admin?status=…&item=…) — 상세 화면 "← 예약 목록"이 여기로 돌아감 */
export function readSavedListUrl(): string {
  try {
    const saved = sessionStorage.getItem(LIST_URL_KEY);
    return saved && saved.startsWith("/admin") ? saved : "/admin";
  } catch {
    return "/admin";
  }
}

/** 목록 화면에 한 번 넣어 두면: 접는 칸 상태·주소를 기억하고, 떠날 때 스크롤 위치를 적어 뒀다가 같은 목록으로 돌아오면 되살림 */
export default function AdminListMemory() {
  useEffect(() => {
    const url = window.location.pathname + window.location.search;
    let lastY = window.scrollY;
    try {
      sessionStorage.setItem(LIST_URL_KEY, url);
      const raw = sessionStorage.getItem(LIST_SCROLL_KEY);
      sessionStorage.removeItem(LIST_SCROLL_KEY);
      const saved = raw ? (JSON.parse(raw) as { url?: string; y?: number; at?: number }) : null;
      if (saved && saved.url === url && typeof saved.y === "number" && Date.now() - (saved.at ?? 0) < RESTORE_WITHIN_MS) {
        const y = saved.y;
        lastY = y;
        // 화면을 그린 뒤 맞추고, 다른 스크롤(맨 위로)이 끼어들 수 있어 한 번 더
        requestAnimationFrame(() => window.scrollTo(0, y));
        window.setTimeout(() => window.scrollTo(0, y), 120);
      }
    } catch {
      // 저장 공간을 못 쓰는 브라우저 — 기억 없이 평소처럼
    }
    const forgetDetails = rememberDetails();
    const onScroll = () => {
      lastY = window.scrollY;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      forgetDetails();
      try {
        sessionStorage.setItem(LIST_SCROLL_KEY, JSON.stringify({ url, y: lastY, at: Date.now() }));
      } catch {
        // 무시
      }
    };
  }, []);
  return null;
}
