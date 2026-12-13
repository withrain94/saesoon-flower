"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { parsePayhereWorkbook, PosFileError } from "@/lib/posSales";
import { parseXlsxSheets, UnreadableFileError } from "@/lib/spreadsheetRead";
import { savePosSalesFile } from "@/server/actions/posSales";

const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;

type Line = { name: string; text: string; ok: boolean };

/** 페이히어 결제 내역(상세) 엑셀 올리기 — 여러 파일 한꺼번에, 같은 기간을 다시 올리면 그 기간은 새 값으로 바뀜 */
export default function PosSalesUpload({ coverage }: { coverage: { first: string; last: string } | null }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [lines, setLines] = useState<Line[]>([]);

  async function upload(files: FileList | null) {
    if (!files || files.length === 0) return;
    setBusy(true);
    const results: Line[] = [];
    for (const file of Array.from(files)) {
      try {
        const parsed = parsePayhereWorkbook(parseXlsxSheets(new Uint8Array(await file.arrayBuffer())));
        const saved = await savePosSalesFile(parsed);
        results.push(
          saved.error
            ? { name: file.name, text: saved.error, ok: false }
            : {
                name: file.name,
                text: `${parsed.from} ~ ${parsed.to} · 결제 ${parsed.payments.toLocaleString("ko-KR")}건 · 실매출 ${won(parsed.total)} 저장`,
                ok: true,
              },
        );
      } catch (error) {
        const message =
          error instanceof PosFileError || error instanceof UnreadableFileError ? error.message : "파일을 읽지 못했어요.";
        results.push({ name: file.name, text: message, ok: false });
      }
      setLines([...results]);
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <section className="rounded-2xl bg-white px-4 py-3.5">
      <h2 className="text-[15px] font-extrabold text-ink">페이히어 포스 매출 올리기</h2>
      <p className="mt-0.5 text-[12.5px] text-sub">
        {coverage ? `지금 들어 있는 포스 매출: ${coverage.first} ~ ${coverage.last}` : "아직 포스 매출이 없어요."}
      </p>
      <ol className="mt-2 list-decimal space-y-0.5 pl-4 text-[12.5px] text-body">
        <li>페이히어 비즈니스 → 주문/결제 → 결제 내역</li>
        <li>기간을 고르고(최대 1년) → 엑셀 다운로드 → <b>상세 기준</b></li>
        <li>받은 파일을 아래에 올리기 (여러 개 한꺼번에 가능)</li>
      </ol>
      <p className="mt-1 text-[12px] text-sub">같은 기간을 다시 올리면 그 기간은 새 내용으로 바뀌어요(두 번 세지 않음). 최근 며칠만 올려도 돼요.</p>
      <label
        className={`mt-2.5 flex cursor-pointer items-center justify-center rounded-xl border border-dashed border-field px-3 py-3 text-[13.5px] font-semibold ${
          busy ? "text-sub" : "text-brand-dark hover:bg-panel"
        }`}
      >
        {busy ? "읽고 저장하는 중…" : "📂 엑셀 파일 고르기 (.xlsx)"}
        <input
          type="file"
          accept=".xlsx"
          multiple
          disabled={busy}
          className="hidden"
          onChange={(event) => {
            void upload(event.target.files);
            event.target.value = "";
          }}
        />
      </label>
      {lines.length > 0 && (
        <ul className="mt-2 space-y-1 text-[12.5px]">
          {lines.map((line, i) => (
            <li key={i} className={line.ok ? "text-body" : "text-danger"}>
              {line.ok ? "✅" : "❌"} {line.name} — {line.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
