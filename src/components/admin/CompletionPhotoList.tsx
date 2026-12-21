"use client";

import { useRef, useState, useTransition, type ChangeEvent } from "react";
import ErrorText from "@/components/ui/ErrorText";
import { formatReceiptNumber } from "@/lib/format";
import { makeCompletionPhotoFiles } from "@/lib/resizeImage";
import { changeReservationStatus } from "@/server/actions/admin";
import { addCompletionPhoto, removeCompletionPhoto, type CompletionPhotoResult } from "@/server/actions/completion";
import type { CompletionPhoto } from "@/server/completionPhotos";
import type { ReservationStatus } from "@/types/reservation";

/** 완성 사진 — [사진 찍기](휴대폰 카메라 바로 열림) · [사진첩에서 고르기](여러 장) + 지우기 */
export default function CompletionPhotoList({
  id,
  photos,
  onChange,
  max,
  flowers,
  status,
}: {
  id: string;
  photos: CompletionPhoto[];
  onChange: (photos: CompletionPhoto[]) => void;
  max: number;
  /** 꽃 상품 개수 — 1개면 사진을 올릴 때 "제작 완료"로 자동, 여러 개면 [전부 완성] 버튼 */
  flowers: number;
  status: ReservationStatus;
}) {
  const [error, setError] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const cameraInput = useRef<HTMLInputElement>(null);
  const galleryInput = useRef<HTMLInputElement>(null);
  const full = photos.length >= max;
  const [madeNotice, setMadeNotice] = useState<string | null>(null);

  /** 꽃이 여러 개인 예약 — 사진 장수와 상관없이 전부 만들었으면 관리자가 직접 제작 완료로 (2026-12-21 사용자 요청) */
  function markAllMade() {
    setError(null);
    startTransition(async () => {
      const result = await changeReservationStatus(id, "made").catch(() => ({ error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요." }));
      if (result.error) setError(result.error);
      else setMadeNotice("✅ 제작 완료로 바꿨어요.");
    });
  }

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    if (files.length === 0) return;
    setError(null);
    // 화면용(긴 변 1600px) + 사진 문자용(긴 변 1280px·화질 85%, 통신사 사진 문자 용량 제한 때문에 300KB 이하로(실제 발송 확인한 크기) — 2026-11-26 화질 개선)
    const prepare = (file: File) =>
      makeCompletionPhotoFiles(file, { fullSide: 1600, fullQuality: 0.85, mmsSide: 1280, mmsQuality: 0.85, mmsMaxBytes: 300_000 });
    startTransition(async () => {
      // 한 장을 올리는 동안 다음 사진을 미리 줄여 둠 (2026-11-28 사용자 요청: 속도)
      let next = prepare(files[0]);
      for (const [index, file] of files.entries()) {
        setProgress(files.length > 1 ? `올리는 중… (${index + 1}/${files.length})` : "올리는 중…");
        const formData = new FormData();
        try {
          const { full, mms } = await next;
          formData.set("full", new File([full], "full.jpg", { type: "image/jpeg" }));
          formData.set("mms", new File([mms], "mms.jpg", { type: "image/jpeg" }));
        } catch {
          setError(`"${file.name}" 사진을 읽지 못했어요. JPG·PNG 사진으로 올려 주세요.`);
          break;
        }
        if (index + 1 < files.length) {
          next = prepare(files[index + 1]);
          next.catch(() => {}); // 실패는 다음 차례에 await할 때 알림
        }
        const result: CompletionPhotoResult = await addCompletionPhoto(id, formData).catch(() => ({
          error: "저장하지 못했어요. 잠시 후 다시 시도해 주세요.",
        }));
        if (result.error !== null) {
          setError(result.error);
          break;
        }
        onChange(result.photos);
      }
      setProgress(null);
    });
  }

  /**
   * [사진 찍기]로 찍은 사진은 휴대폰 사진첩에 남지 않아서(웹 카메라) 원본을 내려받기로 저장 (2026-12-03 사용자 요청)
   * — 안드로이드(갤럭시)는 "다운로드" 폴더에 저장되어 갤러리 앱에서 보임. 아이폰은 "파일" 앱에 저장됨.
   */
  function saveToDevice(file: File) {
    try {
      const stamp = new Date().toLocaleString("sv-SE", { timeZone: "Asia/Seoul" }).replace(/[-: ]/g, "").slice(0, 14);
      const extension = file.type === "image/png" ? "png" : file.type === "image/heic" ? "heic" : "jpg";
      const url = URL.createObjectURL(file);
      const link = document.createElement("a");
      link.href = url;
      link.download = `새순-완성사진-${formatReceiptNumber(id)}-${stamp}.${extension}`;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch {
      // 저장이 안 돼도 올리기는 계속
    }
  }

  function takePhoto(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (file) saveToDevice(file);
    upload(event);
  }

  function remove(name: string) {
    if (!window.confirm("이 완성 사진을 지울까요?")) return;
    setError(null);
    startTransition(async () => {
      const result: CompletionPhotoResult = await removeCompletionPhoto(id, name).catch(() => ({
        error: "지우지 못했어요. 잠시 후 다시 시도해 주세요.",
      }));
      if (result.error !== null) setError(result.error);
      else onChange(result.photos);
    });
  }

  const buttonClassName =
    "flex-1 rounded-xl border-2 border-brand bg-white px-3 py-3 text-[15px] font-bold text-brand-dark transition hover:bg-brand-tint disabled:cursor-not-allowed disabled:opacity-40";

  return (
    <div>
      <div className="flex gap-2">
        <button type="button" disabled={isPending || full} onClick={() => cameraInput.current?.click()} className={buttonClassName}>
          📷 사진 찍기
        </button>
        <button type="button" disabled={isPending || full} onClick={() => galleryInput.current?.click()} className={buttonClassName}>
          🖼 사진첩에서 고르기
        </button>
        <input ref={cameraInput} type="file" accept="image/*" capture="environment" onChange={takePhoto} className="hidden" />
        <input ref={galleryInput} type="file" accept="image/*" multiple onChange={upload} className="hidden" />
      </div>
      <p className="mt-1.5 text-[12px] text-sub">
        {progress ?? `${photos.length}장 / 최대 ${max}장 · 손님은 문자 속 링크로만 볼 수 있어요`}
      </p>
      {flowers > 1 && status === "confirmed" && !madeNotice && (
        <div className="mt-2 rounded-xl bg-brand-tint p-3">
          <p className="text-[12px] font-semibold text-brand-dark">
            🌷 꽃 {flowers}개 예약 — 사진을 올려도 자동으로 “제작 완료”가 되지 않아요. 사진은 몇 장이든 괜찮아요.
            꽃 {flowers}개를 전부 다 만들었을 때 아래 버튼을 눌러 주세요.
          </p>
          <button
            type="button"
            disabled={isPending}
            onClick={markAllMade}
            className="mt-2 w-full rounded-xl bg-brand px-3 py-2.5 text-[14px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-40"
          >
            ✅ 꽃 {flowers}개 전부 완성 — 제작 완료로 바꾸기
          </button>
        </div>
      )}
      {madeNotice && <p className="mt-1 text-[12px] font-semibold text-brand-dark">{madeNotice}</p>}
      <p className="mt-0.5 text-[12px] text-sub">📥 [사진 찍기]로 찍은 사진은 휴대폰에도 저장돼요 (갤러리 → 다운로드 앨범)</p>
      {error && <ErrorText>{error}</ErrorText>}

      {photos.length > 0 && (
        <ul className="mt-2 grid grid-cols-3 gap-2">
          {photos.map((photo) => (
            <li key={photo.name} className="relative overflow-hidden rounded-lg bg-soft">
              <a href={photo.url} target="_blank" rel="noreferrer">
                {/* 비공개 보관함의 임시 주소라 next/image 대신 그냥 그림 */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt="완성 사진" className="aspect-square w-full object-cover" />
              </a>
              <button
                type="button"
                disabled={isPending}
                onClick={() => remove(photo.name)}
                className="absolute right-1 top-1 rounded-md bg-white/90 px-1.5 py-0.5 text-[12px] font-semibold text-danger disabled:opacity-40"
              >
                지우기
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
