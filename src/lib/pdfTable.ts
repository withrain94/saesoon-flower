import type { Table } from "@/lib/spreadsheetRead";

/**
 * PDF 글자 위치 → 표. 은행 거래내역 PDF(농협 "입출금거래내역조회결과" 기준)를 칸 배열로 바꿈.
 * 순수 함수(브라우저·Node 공용) — PDF 파일을 여는 건 components/admin/readPdfTable.ts(pdfjs).
 *
 * 방법: 칸 제목 줄(isHeader가 맞다고 한 줄)의 글자 가운데 위치로 칸 경계를 정하고,
 * 그 아래 글자를 가로 위치로 칸에, 세로 위치로 "첫 칸(순번)"이 있는 줄에 붙임.
 * 한 칸이 두 줄로 나뉜 것(날짜/시간, 긴 이름)은 이어 붙임. 페이지마다 제목 줄이 다시 나오면 그 페이지 칸으로 다시 맞춤.
 */
export type PdfTextItem = { x: number; y: number; width: number; text: string };

const LINE_TOLERANCE = 2;

function groupLines(items: PdfTextItem[]) {
  const lines: { y: number; items: PdfTextItem[] }[] = [];
  for (const item of [...items].sort((a, b) => b.y - a.y || a.x - b.x)) {
    const line = lines.find((l) => Math.abs(l.y - item.y) <= LINE_TOLERANCE);
    if (line) line.items.push(item);
    else lines.push({ y: item.y, items: [item] });
  }
  for (const line of lines) line.items.sort((a, b) => a.x - b.x);
  return lines;
}

const center = (item: PdfTextItem) => item.x + item.width / 2;

/** 한 칸 안 조각 잇기 — 숫자끼리(날짜 + 시간)는 띄우고, 글자가 줄에서 잘린 건(긴 이름) 붙임 */
function joinPieces(pieces: string[]) {
  return pieces.reduce((text, piece) => {
    if (text === "") return piece;
    return /\d$/.test(text) && /^\d/.test(piece) ? `${text} ${piece}` : `${text}${piece}`;
  }, "");
}

export function tableFromPdfItems(pages: PdfTextItem[][], isHeader: (labels: string[]) => boolean): Table {
  let header: string[] | null = null;
  let bounds: number[] = [];
  const rows: Table = [];

  for (const rawItems of pages) {
    const items = rawItems.map((i) => ({ ...i, text: i.text.trim() })).filter((i) => i.text !== "");
    const lines = groupLines(items);
    const headerLine = lines.find((line) => isHeader(line.items.map((i) => i.text)));
    if (headerLine) {
      const centers = headerLine.items.map(center);
      if (!header) header = headerLine.items.map((i) => i.text);
      bounds = centers.slice(1).map((c, i) => (centers[i] + c) / 2);
    }
    if (!header) continue;
    const top = headerLine ? headerLine.y - LINE_TOLERANCE : Infinity;
    const body = items.filter((i) => i.y < top);
    const columnOf = (item: PdfTextItem) => {
      const c = center(item);
      const index = bounds.findIndex((b) => c < b);
      return index < 0 ? bounds.length : index;
    };

    // 줄 기준 = 첫 칸(순번)에 있는 글자. 없으면 글자 줄마다 한 줄.
    const anchors = body.filter((i) => columnOf(i) === 0).map((i) => i.y);
    const rowYs = anchors.length > 0 ? anchors : groupLines(body).map((l) => l.y);
    const gaps = rowYs.slice(1).map((y, i) => rowYs[i] - y).filter((g) => g > LINE_TOLERANCE).sort((a, b) => a - b);
    const reach = gaps.length > 0 ? gaps[Math.floor(gaps.length / 2)] / 2 : 10;

    const pageRows = rowYs.map(() => header!.map(() => [] as PdfTextItem[]));
    for (const item of body) {
      let best = -1;
      let distance = Infinity;
      rowYs.forEach((y, i) => {
        const d = Math.abs(y - item.y);
        if (d < distance) {
          distance = d;
          best = i;
        }
      });
      if (best < 0 || distance > reach) continue; // 페이지 번호·꼬리말 등
      const col = Math.min(columnOf(item), header.length - 1);
      pageRows[best][col].push(item);
    }
    for (const cells of pageRows) {
      const row = cells.map((pieces) => joinPieces([...pieces].sort((a, b) => b.y - a.y || a.x - b.x).map((p) => p.text)));
      if (row.some((c) => c !== "")) rows.push(row);
    }
  }
  return header ? [header, ...rows] : [];
}
