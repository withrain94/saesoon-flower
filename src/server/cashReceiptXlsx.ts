import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import type { NtsCashReceiptRow } from "@/lib/cashReceipts";

/**
 * 국세청 홈택스 "현금영수증 일괄발급" 엑셀 — 국세청 양식(사용자가 준 .xls를 .xlsx로 바꾼 것, 작성자 정보는 지움)의
 * "엑셀업로드양식" 시트 7행부터 채움. 양식 안내대로 다른 시트(항목설명·예시·오류코드·계산식)는 그대로 둠.
 * 양식 파일은 next.config.ts outputFileTracingIncludes로 배포에 포함
 */
const TEMPLATE = path.join(process.cwd(), "src/server/cashReceiptTemplate/nts-cash-receipt-template.xlsx");
const SHEET = "xl/worksheets/sheet1.xml";
const FIRST_ROW = 7;
/** 양식 안내: 최대 1,000건 */
export const NTS_MAX_ROWS = 1000;

const escapeXml = (text: string) =>
  text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const textCell = (ref: string, text: string) =>
  `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(text)}</t></is></c>`;
const numberCell = (ref: string, value: number) => `<c r="${ref}"><v>${value}</v></c>`;

function rowXml(row: NtsCashReceiptRow, rowNumber: number) {
  const r = rowNumber;
  return [
    `<row r="${r}">`,
    numberCell(`A${r}`, row.purpose),
    textCell(`B${r}`, row.number),
    numberCell(`C${r}`, row.total),
    numberCell(`D${r}`, row.supply),
    numberCell(`E${r}`, row.vat),
    row.memo ? textCell(`F${r}`, row.memo) : "",
    `</row>`,
  ].join("");
}

export async function buildNtsCashReceiptXlsx(rows: NtsCashReceiptRow[]): Promise<Uint8Array> {
  const files = unzipSync(new Uint8Array(await readFile(TEMPLATE)));
  const sheet = strFromU8(files[SHEET]);
  const lastRow = FIRST_ROW + Math.max(rows.length, 1) - 1;
  const filled = sheet
    .replace(/<dimension ref="[^"]*"\/>/, `<dimension ref="A1:J${Math.max(lastRow, 6)}"/>`)
    .replace("</sheetData>", `${rows.slice(0, NTS_MAX_ROWS).map((row, index) => rowXml(row, FIRST_ROW + index)).join("")}</sheetData>`);
  files[SHEET] = strToU8(filled);
  return zipSync(files, { level: 6 });
}
