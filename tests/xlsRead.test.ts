import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseInvoiceTable } from "@/lib/purchaseInvoices";
import { readSpreadsheetBytes } from "@/lib/spreadsheetRead";
import { parseXls } from "@/lib/xlsRead";

/* ── 시험용 .xls 만들기 (엑셀 파일을 저장소에 넣지 않으려고 코드로 짬) ── */

const u16 = (n: number) => [n & 0xff, (n >> 8) & 0xff];
const u32 = (n: number) => [n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >>> 24) & 0xff];
const f64 = (n: number) => [...new Uint8Array(new Float64Array([n]).buffer)];
const utf16 = (s: string) => [...s].flatMap((ch) => u16(ch.charCodeAt(0)));
const record = (type: number, data: number[]) => [...u16(type), ...u16(data.length), ...data];
/** 두 바이트 글자 문자열 (길이 칸 2바이트) */
const wide = (s: string) => [...u16(s.length), 1, ...utf16(s)];

type Cell = string | number | { formula: string | number };

/** BIFF8 Workbook 스트림 — 공유 문자열은 일부러 문자열 한가운데에서 CONTINUE로 나눔(+ 한 바이트 글자로 바꿈) */
function workbookStream(rows: Cell[][]) {
  const shared: string[] = [];
  rows.flat().forEach((c) => typeof c === "string" && !shared.includes(c) && shared.push(c));
  const sstBody = [...u32(shared.length), ...u32(shared.length), ...shared.flatMap(wide)];
  // 마지막 문자열을 글자 중간에서 자름: 앞 기록은 두 바이트 글자, CONTINUE는 표시 0(한 바이트 글자)로 이어짐
  const last = shared[shared.length - 1];
  const cut = sstBody.length - last.length * 2 + 4; // 마지막 문자열의 2글자 뒤
  const asciiRest = [...last.slice(2)].every((ch) => ch.charCodeAt(0) < 0x80);
  const sst = asciiRest
    ? [...record(0x00fc, sstBody.slice(0, cut)), ...record(0x003c, [0, ...[...last.slice(2)].map((ch) => ch.charCodeAt(0))])]
    : record(0x00fc, sstBody);

  const sheet: number[] = [...record(0x0809, [...u16(0x0600), ...u16(0x0010), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])];
  rows.forEach((row, r) =>
    row.forEach((cell, c) => {
      const head = [...u16(r), ...u16(c), ...u16(15)];
      if (typeof cell === "string") sheet.push(...record(0x00fd, [...head, ...u32(shared.indexOf(cell))]));
      else if (typeof cell === "number") {
        // 정수는 RK(정수 표시), 아니면 NUMBER
        if (Number.isInteger(cell) && Math.abs(cell) < 2 ** 29) sheet.push(...record(0x027e, [...head, ...u32(((cell << 2) | 2) >>> 0)]));
        else sheet.push(...record(0x0203, [...head, ...f64(cell)]));
      } else if (typeof cell.formula === "number") sheet.push(...record(0x0006, [...head, ...f64(cell.formula), 0, 0, 0, 0, 0, 0]));
      else {
        sheet.push(...record(0x0006, [...head, 0, 0, 0, 0, 0, 0, 0xff, 0xff, 0, 0, 0, 0, 0, 0]));
        sheet.push(...record(0x0207, wide(cell.formula)));
      }
    }),
  );
  sheet.push(...record(0x000a, []));

  const bof = record(0x0809, [...u16(0x0600), ...u16(0x0005), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const name = "Sheet1";
  const boundsheetLength = 4 + 6 + 2 + name.length;
  const globalsLength = bof.length + boundsheetLength + sst.length + 4;
  const boundsheet = record(0x0085, [...u32(globalsLength), 0, 0, name.length, 0, ...[...name].map((ch) => ch.charCodeAt(0))]);
  const stream = [...bof, ...boundsheet, ...sst, ...record(0x000a, []), ...sheet];
  while (stream.length < 4096) stream.push(0); // 작은 스트림(mini) 말고 보통 칸에 들어가게
  return stream;
}

/** 옛 오피스 상자(CFB): 머리 + FAT 1칸 + 목록 1칸 + Workbook */
function compoundFile(stream: number[]) {
  const sectors = Math.ceil(stream.length / 512);
  const END = 0xfffffffe;
  const header = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1, ...Array(16).fill(0), ...u16(0x3e), ...u16(3), ...u16(0xfffe), ...u16(9), ...u16(6)];
  header.push(...Array(0x2c - header.length).fill(0), ...u32(1), ...u32(1), ...u32(0), ...u32(4096), ...u32(END), ...u32(0), ...u32(END), ...u32(0));
  header.push(...u32(0), ...Array(108).fill(0).flatMap(() => u32(0xffffffff)));
  const fat = [0xfffffffd, END, ...Array.from({ length: sectors }, (_, i) => (i === sectors - 1 ? END : 3 + i))];
  const fatSector = [...fat, ...Array(128 - fat.length).fill(0xffffffff)].flatMap(u32);
  const entry = (n: string, type: number, start: number, size: number) => {
    const nameBytes = [...utf16(n), 0, 0];
    return [...nameBytes, ...Array(64 - nameBytes.length).fill(0), ...u16(nameBytes.length), type, 1, ...u32(0xffffffff), ...u32(0xffffffff), ...u32(type === 5 ? 1 : 0xffffffff), ...Array(36).fill(0), ...u32(start), ...u32(size), 0, 0, 0, 0];
  };
  const dirSector = [...entry("Root Entry", 5, END, 0), ...entry("Workbook", 2, 2, stream.length), ...Array(256).fill(0)];
  const body = [...stream, ...Array(sectors * 512 - stream.length).fill(0)];
  return new Uint8Array([...header, ...fatSector, ...dirSector, ...body]);
}

describe("옛날 엑셀(.xls) 읽기", () => {
  const rows: Cell[][] = [
    ["매입 전자계산서 목록"],
    ["작성일자", "승인번호", "공급자사업자등록번호", "상호", "대표자명", "합계금액", "공급가액", "세액"],
    ["2026-11-03", "20261103-41000000-aaaa", "1234567890", "(주)가나꽃도매", "홍길동", 55000, 55000, 0],
    ["2026-11-10", "20261110-41000000-bbbb", "2223334445", "다라화훼", "김철수", 120000, { formula: 120000 }, 0.5],
    ["", "", "", { formula: "합계" }, "", 175000],
    ["Long supplier name continues in next record"],
  ];
  const bytes = compoundFile(workbookStream(rows));

  it("글자·숫자·수식 결과를 칸 그대로 (CONTINUE로 끊긴 문자열 포함)", () => {
    const table = parseXls(bytes);
    assert.ok(table);
    assert.deepEqual(table[1], rows[1]);
    assert.deepEqual(table[2], ["2026-11-03", "20261103-41000000-aaaa", "1234567890", "(주)가나꽃도매", "홍길동", "55000", "55000", "0"]);
    assert.deepEqual(table[3].slice(5), ["120000", "120000", "0.5"]);
    assert.equal(table[4][3], "합계");
    assert.equal(table[5][0], "Long supplier name continues in next record");
  });

  it("파일 올리기 길(readSpreadsheetBytes)로 홈택스 계산서 표가 됨", () => {
    const result = parseInvoiceTable(readSpreadsheetBytes(bytes));
    assert.ok(result);
    assert.deepEqual(
      result.invoices.map((i) => [i.date, i.supplierName, i.total]),
      [
        ["2026-11-03", "(주)가나꽃도매", 55000],
        ["2026-11-10", "다라화훼", 120000],
      ],
    );
  });

  it("엑셀 상자가 아니면 null", () => {
    assert.equal(parseXls(new Uint8Array([1, 2, 3, 4])), null);
  });
});
