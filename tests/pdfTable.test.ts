import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { tableFromPdfItems, type PdfTextItem } from "@/lib/pdfTable";
import { detectBankLayout, parseBankTable } from "@/lib/purchaseInvoices";

/** 농협 거래내역 PDF와 같은 자리(가짜 이름·금액) — 한 거래가 위·가운데·아래 세 줄로 나뉨 */
const header = (y: number): PdfTextItem[] => [
  { x: 35, y, width: 17, text: "순번" },
  { x: 71, y, width: 35, text: "거래일시" },
  { x: 144, y, width: 35, text: "출금금액" },
  { x: 233, y, width: 35, text: "입금금액" },
  { x: 317, y, width: 44, text: "거래후잔액" },
  { x: 389, y, width: 35, text: "거래내용" },
  { x: 432, y, width: 53, text: "거래기록사항" },
  { x: 494, y, width: 26, text: "거래점" },
  { x: 528, y, width: 35, text: "거래메모" },
];
const row = (y: number, n: string, date: string, out: string, inn: string, kind: string, name: [string, string?]): PdfTextItem[] => [
  { x: 41, y, width: 5, text: n },
  { x: 63, y: y + 6, width: 49, text: date },
  { x: 69, y: y - 6, width: 37, text: "10:20:30" },
  ...(out ? [{ x: 166, y, width: 38, text: out }] : []),
  ...(inn ? [{ x: 230, y, width: 38, text: inn }] : []),
  { x: 325, y, width: 57, text: "1,000,000원" },
  { x: 390, y: y + 6, width: 34, text: kind },
  { x: 432, y: name[1] ? y + 6 : y, width: 53, text: name[0] },
  ...(name[1] ? [{ x: 453, y: y - 6, width: 12, text: name[1] }] : []),
  { x: 498, y: y + 6, width: 17, text: "농협" },
  { x: 491, y: y - 6, width: 32, text: "123456" },
];

const isBankHeader = (labels: string[]) => detectBankLayout([labels]) !== null;

describe("통장 거래내역 PDF 읽기", () => {
  const pages = [
    [
      { x: 40, y: 760, width: 80, text: "입출금거래내역" },
      { x: 40, y: 700, width: 60, text: "조회시작일" },
      { x: 150, y: 700, width: 60, text: "2026/11/01" },
      ...header(599),
      ...row(577, "1", "2026/11/03", "55,000원", "", "인터넷", ["(주)가나꽃도매"]),
      ...row(551, "2", "2026/11/05", "", "80,000원", "타행", ["홍길동"]),
    ],
    [
      ...header(707),
      ...row(684, "3", "2026/11/10", "120,000원", "", "B-모바일", ["다라화훼(주식회", "사)"]),
      { x: 290, y: 30, width: 20, text: "2/2" },
    ],
  ];

  it("칸 제목 아래 거래를 한 줄씩, 두 줄로 나뉜 칸은 이어서", () => {
    const table = tableFromPdfItems(pages, isBankHeader);
    assert.deepEqual(table[0], ["순번", "거래일시", "출금금액", "입금금액", "거래후잔액", "거래내용", "거래기록사항", "거래점", "거래메모"]);
    assert.equal(table.length, 4); // 제목 + 3건 (위쪽 조회 정보·페이지 번호는 빠짐)
    assert.deepEqual(table[1], ["1", "2026/11/03 10:20:30", "55,000원", "", "1,000,000원", "인터넷", "(주)가나꽃도매", "농협123456", ""]);
    assert.equal(table[2][3], "80,000원");
    assert.equal(table[3][6], "다라화훼(주식회사)");
  });

  it("통장 표로 읽혀 출금만, 받는 분은 거래기록사항", () => {
    const result = parseBankTable(tableFromPdfItems(pages, isBankHeader));
    assert.ok(result);
    assert.deepEqual(
      result.payments.map((p) => [p.date, p.amount, p.payee]),
      [
        ["2026-11-03", 55000, "(주)가나꽃도매"],
        ["2026-11-10", 120000, "다라화훼(주식회사)"],
      ],
    );
  });

  it("칸 제목이 없으면 빈 표", () => {
    assert.deepEqual(tableFromPdfItems([[{ x: 10, y: 10, width: 10, text: "안녕" }]], isBankHeader), []);
  });
});
