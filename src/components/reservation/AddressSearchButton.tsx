"use client";

import { useEffect, useRef, useState } from "react";
import { useT } from "@/hooks/useLocale";

/**
 * 도로명 주소 찾기 (2026-12-29 사용자 요청) — 카카오(다음) 우편번호 서비스. 무료·키 없음, 누를 때만 스크립트를 불러옴.
 * 새 창(팝업)은 카톡 안 브라우저에서 막힐 수 있어 화면 위 창 안에 띄움(embed).
 * 고르면 "도로명주소 (동, 건물명) "을 넘겨주고 → 손님이 이어서 동·호수를 적음. 못 불러오면 직접 적으라고 안내
 */

const SCRIPT_URL = "https://t1.kakaocdn.net/mapjsapi/bundle/postcode/prod/postcode.v2.js";

type PostcodeData = {
  roadAddress: string;
  jibunAddress: string;
  autoJibunAddress?: string;
  userSelectedType: "R" | "J";
  bname: string;
  buildingName: string;
  apartment: "Y" | "N";
};

type PostcodeConstructor = new (options: {
  oncomplete: (data: PostcodeData) => void;
  width?: string | number;
  height?: string | number;
}) => { embed: (element: HTMLElement, options?: { autoClose?: boolean }) => void };

type PostcodeWindow = Window & {
  kakao?: { Postcode?: PostcodeConstructor };
  daum?: { Postcode?: PostcodeConstructor };
};

let loading: Promise<PostcodeConstructor> | null = null;

function loadPostcode(): Promise<PostcodeConstructor> {
  const found = () => (window as PostcodeWindow).kakao?.Postcode ?? (window as PostcodeWindow).daum?.Postcode;
  const ready = found();
  if (ready) return Promise.resolve(ready);
  loading ??= new Promise<PostcodeConstructor>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      const Postcode = found();
      if (Postcode) resolve(Postcode);
      else reject(new Error("postcode"));
    };
    script.onerror = () => reject(new Error("postcode"));
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
}

/** 카카오 안내 예시와 같은 모양 — 도로명이면 (법정동, 아파트 이름)을 덧붙임 */
export function formatPostcodeAddress(data: PostcodeData) {
  if (data.userSelectedType === "J") return data.jibunAddress || data.autoJibunAddress || data.roadAddress;
  const extras = [
    /[동로가]$/.test(data.bname) ? data.bname : "",
    data.buildingName && data.apartment === "Y" ? data.buildingName : "",
  ].filter(Boolean);
  return extras.length > 0 ? `${data.roadAddress} (${extras.join(", ")})` : data.roadAddress;
}

export default function AddressSearchButton({ onSelect }: { onSelect: (address: string) => void }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);
  const selectRef = useRef(onSelect);
  useEffect(() => {
    selectRef.current = onSelect;
  }, [onSelect]);

  useEffect(() => {
    if (!open) return;
    let canceled = false;
    loadPostcode()
      .then((Postcode) => {
        if (canceled || !boxRef.current) return;
        new Postcode({
          width: "100%",
          height: "100%",
          oncomplete: (data) => {
            selectRef.current(formatPostcodeAddress(data));
            setOpen(false);
          },
        }).embed(boxRef.current, { autoClose: false });
      })
      .catch(() => {
        if (canceled) return;
        setFailed(true);
        setOpen(false);
      });
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => {
      canceled = true;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setFailed(false);
          setOpen(true);
        }}
        className="h-12 shrink-0 rounded-lg border border-brand bg-white px-3 text-[14px] font-bold text-brand-dark transition hover:bg-brand-tint"
      >
        {t.recipient.addressSearch}
      </button>
      {failed && <p className="basis-full text-[12.5px] font-semibold text-danger">{t.recipient.addressSearchFailed}</p>}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.recipient.addressSearchTitle}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center"
          onClick={(event) => event.target === event.currentTarget && setOpen(false)}
        >
          <div className="flex h-[85dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl bg-white sm:h-[600px] sm:rounded-2xl">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <p className="text-[15px] font-bold text-ink">{t.recipient.addressSearchTitle}</p>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-full px-3 py-1 text-[14px] font-bold text-sub hover:bg-soft"
              >
                ✕ {t.recipient.addressSearchClose}
              </button>
            </div>
            <div ref={boxRef} className="min-h-0 flex-1" />
          </div>
        </div>
      )}
    </>
  );
}
