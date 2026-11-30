import "server-only";

import { strFromU8, unzipSync } from "fflate";
import { decryptOfficeFile, isOfficeEncrypted } from "./officeDecrypt";

/**
 * 네이버 "예약자 관리" 엑셀(.xlsx, 보통 비밀번호로 잠김) → 칸 이름 → 값 줄 목록.
 * 첫 시트에서 "예약번호" 칸이 있는 줄을 제목 줄로 봄(위에 안내 문구 2줄이 있음). 파일·비밀번호는 저장하지 않음.
 */

export type NaverExcelReadResult =
  | { ok: true; rows: Record<string, string>[] }
  | { ok: false; code: "needPassword" | "wrongPassword" | "unsupported" | "notExcel" | "noHeader" };

const unescapeXml = (text: string) =>
  text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&amp;/g, "&");

/** <si>·<is> 안의 글자 모두 이어 붙이기 (서식이 섞인 글자도) */
const joinText = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([^<]*)<\/t>/g)].map((m) => unescapeXml(m[1])).join("");

/** "AB" → 27 (0부터) */
const columnIndex = (letters: string) => [...letters].reduce((sum, ch) => sum * 26 + ch.charCodeAt(0) - 64, 0) - 1;

export function readNaverExcel(bytes: Uint8Array, password: string): NaverExcelReadResult {
  let zipBytes = bytes;
  if (isOfficeEncrypted(bytes)) {
    if (!password) return { ok: false, code: "needPassword" };
    const decrypted = decryptOfficeFile(bytes, password);
    if (!decrypted.ok) return { ok: false, code: decrypted.code === "wrongPassword" ? "wrongPassword" : decrypted.code === "unsupported" ? "unsupported" : "notExcel" };
    zipBytes = decrypted.data;
  }

  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(zipBytes);
  } catch {
    return { ok: false, code: "notExcel" };
  }
  const sheetName = Object.keys(files)
    .filter((name) => /^xl\/worksheets\/sheet\d+\.xml$/.test(name))
    .sort((a, b) => Number(/(\d+)\.xml$/.exec(a)![1]) - Number(/(\d+)\.xml$/.exec(b)![1]))[0];
  if (!sheetName) return { ok: false, code: "notExcel" };

  const shared = files["xl/sharedStrings.xml"]
    ? [...strFromU8(files["xl/sharedStrings.xml"]).matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => joinText(m[1]))
    : [];
  const sheet = strFromU8(files[sheetName]);

  const table: string[][] = [];
  for (const rowMatch of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: string[] = [];
    for (const cell of rowMatch[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = cell[1];
      const ref = /\br="([A-Z]+)\d+"/.exec(attrs)?.[1];
      if (!ref) continue;
      const type = /\bt="(\w+)"/.exec(attrs)?.[1];
      const inner = cell[2] ?? "";
      const raw = /<v>([^<]*)<\/v>/.exec(inner)?.[1];
      const value =
        type === "s" ? (shared[Number(raw)] ?? "") : type === "inlineStr" ? joinText(inner) : raw !== undefined ? unescapeXml(raw) : "";
      cells[columnIndex(ref)] = value;
    }
    table.push(Array.from(cells, (value) => value ?? ""));
  }

  const headerIndex = table.findIndex((row) => row.some((value) => value.trim() === "예약번호"));
  if (headerIndex < 0) return { ok: false, code: "noHeader" };
  const header = table[headerIndex].map((name) => name.trim());
  const rows = table
    .slice(headerIndex + 1)
    .filter((row) => row.some((value) => value.trim()))
    .map((row) => Object.fromEntries(header.map((name, index) => [name, (row[index] ?? "").trim()]).filter(([name]) => name)));
  return { ok: true, rows };
}
