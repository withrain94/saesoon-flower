"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { readSavedListUrl } from "./AdminListMemory";

/** 상세 화면 "← 예약 목록" — 직전에 보던 목록(필터·검색)으로 돌아감, 스크롤은 AdminListMemory가 되살림 */
export default function BackToListLink({ className }: { className?: string }) {
  const router = useRouter();
  return (
    <Link
      href="/admin"
      className={className}
      onClick={(event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
        event.preventDefault();
        router.push(readSavedListUrl());
      }}
    >
      ← 예약 목록
    </Link>
  );
}
