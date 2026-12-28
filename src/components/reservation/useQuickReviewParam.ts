import { useSyncExternalStore } from "react";

/** 카카오퀵 시험 주소 표시 — 예약 페이지 주소에 ?quick=test 가 붙어 있으면 true (운영 연동 전 시험 서버 금액 확인용, 2026-12-29) */
export const QUICK_REVIEW_PARAM = { name: "quick", value: "test" } as const;

const subscribe = () => () => {};
const getSnapshot = () =>
  new URLSearchParams(window.location.search).get(QUICK_REVIEW_PARAM.name) === QUICK_REVIEW_PARAM.value;

export function useQuickReviewParam() {
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
