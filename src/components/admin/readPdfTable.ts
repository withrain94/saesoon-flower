import { tableFromPdfItems, type PdfTextItem } from "@/lib/pdfTable";
import { detectBankLayout } from "@/lib/purchaseInvoices";
import { UnreadableFileError, type Table } from "@/lib/spreadsheetRead";

/**
 * 브라우저에서 통장 거래내역 PDF → 표 (매입 계산서 확인 화면용). 파일은 서버로 보내지 않음.
 * PDF 부품(pdfjs)은 PDF를 올릴 때만 내려받고, 별도 작업 스레드 없이 이 화면 안에서 읽음.
 */
export async function readBankPdf(bytes: Uint8Array): Promise<Table> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const worker = await import("pdfjs-dist/legacy/build/pdf.worker.mjs");
  (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = worker;

  const task = pdfjs.getDocument({ data: bytes });
  let doc;
  try {
    doc = await task.promise;
  } catch {
    throw new UnreadableFileError("PDF 파일을 열지 못했어요. 비밀번호가 걸려 있으면 풀고 올려 주세요.");
  }
  try {
    const pages: PdfTextItem[][] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      const content = await page.getTextContent();
      const items: PdfTextItem[] = [];
      for (const item of content.items) {
        if (!("str" in item) || item.str.trim() === "") continue;
        items.push({ x: item.transform[4], y: item.transform[5], width: item.width, text: item.str });
      }
      pages.push(items);
      page.cleanup();
    }
    const table = tableFromPdfItems(pages, (labels) => detectBankLayout([labels]) !== null);
    if (table.length < 2) {
      throw new UnreadableFileError(
        "PDF에서 통장 거래내역 표를 찾지 못했어요. 지금은 농협 거래내역 PDF에 맞춰져 있어요 — 엑셀로 받아 올리거나, 파일 위치를 Claude에게 알려 주세요.",
      );
    }
    return table;
  } finally {
    void task.destroy();
  }
}
