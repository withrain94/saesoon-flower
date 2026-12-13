import { strFromU8, unzipSync } from "fflate";
import { isCompoundFile, parseXls } from "@/lib/xlsRead";

/**
 * 표 읽기 — 엑셀에서 복사해 붙여넣은 글, .xlsx, .csv, 은행이 주는 "HTML로 된 .xls" 파일을 모두 칸 배열로.
 * 순수 함수(브라우저·Node 공용). 옛날 .xls(이진 파일, 홈택스)는 lib/xlsRead가 읽고, 못 읽으면(암호 등) 안내 오류.
 */
export type Table = string[][];

export class UnreadableFileError extends Error {}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };

function decodeEntities(text: string) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
    if (code[0] === "#") {
      const n = code[1].toLowerCase() === "x" ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : whole;
    }
    return ENTITIES[code.toLowerCase()] ?? whole;
  });
}

const clean = (cell: string) => cell.replace(/ /g, " ").trim();

/** 글자로 된 표 — 탭(엑셀 복사)이 있으면 탭, 없으면 쉼표. 따옴표로 감싼 칸(줄바꿈 포함) 지원 */
export function parseDelimitedText(text: string): Table {
  const source = text.replace(/^﻿/, "");
  const delimiter = source.includes("\t") ? "\t" : ",";
  const rows: Table = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) {
      row.push(clean(cell));
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && source[i + 1] === "\n") i++;
      row.push(clean(cell));
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length > 0) {
    row.push(clean(cell));
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c !== ""));
}

/** HTML 표(<table>) — 여러 은행의 ".xls" 내려받기가 실제로는 이 모양. colspan은 빈 칸으로 채워 줄을 맞춤 */
export function parseHtmlTable(html: string): Table {
  const rows: Table = [];
  for (const tr of html.match(/<tr[\s\S]*?<\/tr>/gi) ?? []) {
    const row: string[] = [];
    for (const td of tr.match(/<t[dh][^>]*>[\s\S]*?<\/t[dh]>/gi) ?? []) {
      const span = Number(/colspan\s*=\s*["']?(\d+)/i.exec(td)?.[1] ?? 1);
      const inner = td.replace(/^<t[dh][^>]*>/i, "").replace(/<\/t[dh]>$/i, "");
      const text = decodeEntities(inner.replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, ""));
      row.push(clean(text));
      for (let k = 1; k < span; k++) row.push("");
    }
    if (row.some((c) => c !== "")) rows.push(row);
  }
  return rows;
}

function columnIndex(ref: string) {
  const letters = /^[A-Z]+/.exec(ref)?.[0] ?? "A";
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

function xmlText(fragment: string) {
  return decodeEntities((fragment.match(/<t[^>]*>[\s\S]*?<\/t>/g) ?? []).map((t) => t.replace(/<[^>]+>/g, "")).join(""));
}

function unzipXlsx(bytes: Uint8Array) {
  try {
    return unzipSync(bytes);
  } catch {
    throw new UnreadableFileError("엑셀 파일을 열지 못했어요.");
  }
}

function sharedStringsOf(files: Record<string, Uint8Array>) {
  return files["xl/sharedStrings.xml"]
    ? (strFromU8(files["xl/sharedStrings.xml"]).match(/<si>[\s\S]*?<\/si>/g) ?? []).map(xmlText)
    : [];
}

const isSheetFile = (name: string) => /^xl\/worksheets\/[^/]+\.xml$/.test(name);
const sheetNumber = (name: string) => Number(/(\d+)\.xml$/.exec(name)?.[1] ?? 0);

/** .xlsx 첫 번째 시트 */
export function parseXlsx(bytes: Uint8Array): Table {
  const files = unzipXlsx(bytes);
  const sheetName =
    "xl/worksheets/sheet1.xml" in files ? "xl/worksheets/sheet1.xml" : Object.keys(files).filter(isSheetFile).sort()[0];
  if (!sheetName) throw new UnreadableFileError("엑셀 파일에 시트가 없어요.");
  return parseSheetXml(strFromU8(files[sheetName]), sharedStringsOf(files));
}

/** .xlsx 모든 시트 (시트 번호 순) — 페이히어 결제 내역은 달마다 시트가 나뉨 */
export function parseXlsxSheets(bytes: Uint8Array): Table[] {
  const files = unzipXlsx(bytes);
  const shared = sharedStringsOf(files);
  const names = Object.keys(files)
    .filter(isSheetFile)
    .sort((a, b) => sheetNumber(a) - sheetNumber(b));
  if (names.length === 0) throw new UnreadableFileError("엑셀 파일에 시트가 없어요.");
  return names.map((name) => parseSheetXml(strFromU8(files[name]), shared));
}

function parseSheetXml(xml: string, shared: string[]): Table {
  const rows: Table = [];
  for (const rowXml of xml.match(/<row[\s\S]*?<\/row>/g) ?? []) {
    const row: string[] = [];
    for (const cellMatch of rowXml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cellMatch[1];
      const body = cellMatch[2] ?? "";
      const ref = /\br="([A-Z]+\d+)"/.exec(attrs)?.[1];
      const type = /\bt="(\w+)"/.exec(attrs)?.[1];
      const value = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1] ?? "";
      let text: string;
      if (type === "s") text = shared[Number(value)] ?? "";
      else if (type === "inlineStr") text = xmlText(body);
      else text = decodeEntities(value);
      const index = ref ? columnIndex(ref) : row.length;
      while (row.length < index) row.push("");
      row[index] = clean(text);
    }
    if (row.some((c) => c !== "")) rows.push(row);
  }
  return rows;
}

function decodeText(bytes: Uint8Array) {
  const utf8 = new TextDecoder("utf-8").decode(bytes);
  if (!utf8.includes("�")) return utf8;
  // 한국 은행 파일은 EUC-KR인 경우가 많음
  try {
    return new TextDecoder("euc-kr").decode(bytes);
  } catch {
    return utf8;
  }
}

/** 올린 파일 하나를 표로 */
export function readSpreadsheetBytes(bytes: Uint8Array): Table {
  if (bytes[0] === 0x50 && bytes[1] === 0x4b) return parseXlsx(bytes);
  if (isCompoundFile(bytes)) {
    const table = parseXls(bytes);
    if (table) return table;
    throw new UnreadableFileError(
      "이 엑셀(.xls) 파일은 읽지 못했어요(암호가 걸렸거나 아주 옛날 형식). 엑셀에서 열어 표 전체를 복사해 아래 칸에 붙여넣거나, '다른 이름으로 저장 → .xlsx'로 바꿔 올려 주세요.",
    );
  }
  const text = decodeText(bytes);
  if (/<table/i.test(text)) return parseHtmlTable(text);
  return parseDelimitedText(text);
}
