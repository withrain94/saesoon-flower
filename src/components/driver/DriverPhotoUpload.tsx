"use client";

import { useRef, useState, useTransition, type ChangeEvent } from "react";
import ErrorText from "@/components/ui/ErrorText";
import { resizeToJpeg } from "@/lib/resizeImage";
import { addDriverPhoto, removeDriverPhoto, type DriverPhotoResult } from "@/server/actions/driver";
import type { CompletionPhoto } from "@/server/completionPhotos";

/** 기사님 배송 완료 사진 — [📷 배송 완료 사진 찍기] + 올린 사진 지우기 */
export default function DriverPhotoUpload({ id, initial, max }: { id: string; initial: CompletionPhoto[]; max: number }) {
  const [photos, setPhotos] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  function upload(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = "";
    if (files.length === 0) return;
    setError(null);
    setNotice(null);
    startTransition(async () => {
      for (const file of files) {
        let blob: Blob;
        try {
          blob = await resizeToJpeg(file, 1600, 0.85);
        } catch {
          setError("사진을 읽지 못했어요. 다시 찍어 주세요.");
          return;
        }
        const formData = new FormData();
        formData.set("photo", new File([blob], "photo.jpg", { type: "image/jpeg" }));
        const result: DriverPhotoResult = await addDriverPhoto(id, formData).catch(() => ({
          error: "저장하지 못했어요. 잠시 후 다시 해 주세요.",
        }));
        if (result.error !== null) {
          setError(result.error);
          return;
        }
        setPhotos(result.photos);
      }
      setNotice("✅ 올렸어요. 매장에 알림이 갔어요.");
    });
  }

  function remove(name: string) {
    if (!window.confirm("이 사진을 지울까요?")) return;
    setError(null);
    startTransition(async () => {
      const result: DriverPhotoResult = await removeDriverPhoto(id, name).catch(() => ({
        error: "지우지 못했어요. 잠시 후 다시 해 주세요.",
      }));
      if (result.error !== null) setError(result.error);
      else setPhotos(result.photos);
    });
  }

  return (
    <div>
      <button
        type="button"
        disabled={isPending || photos.length >= max}
        onClick={() => input.current?.click()}
        className="w-full rounded-xl bg-brand px-3 py-3 text-[15px] font-bold text-white transition hover:bg-brand-dark disabled:opacity-50"
      >
        {isPending ? "올리는 중…" : photos.length > 0 ? "📷 배송 완료 사진 더 올리기" : "📷 배송 완료 사진 찍기"}
      </button>
      <input ref={input} type="file" accept="image/*" capture="environment" onChange={upload} className="hidden" />
      {notice && !isPending && <p className="mt-1.5 text-[13px] font-semibold text-brand-dark">{notice}</p>}
      {error && <ErrorText>{error}</ErrorText>}
      {photos.length > 0 && (
        <ul className="mt-2 grid grid-cols-3 gap-2">
          {photos.map((photo) => (
            <li key={photo.name} className="relative overflow-hidden rounded-lg bg-soft">
              {/* 비공개 보관함 임시 주소 */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={photo.url} alt="배송 완료 사진" className="aspect-square w-full object-cover" />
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
