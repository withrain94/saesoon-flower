type Table = string[][];

/**
 * 옛날 엑셀(.xls, BIFF8 — 홈택스 목록조회 "엑셀 내려받기"가 이 모양) 첫 번째 시트 → 표.
 * 순수 함수(브라우저·Node 공용), 다른 부품 없이 직접 읽음: 겉 상자(CFB) → "Workbook" 스트림 → 기록(record)들.
 * 글자(공유 문자열·LABEL·수식 결과 글자)·숫자(NUMBER·RK·MULRK·수식 결과 숫자)만 꺼내고 서식은 무시.
 * 못 읽으면 null (암호 걸린 파일, 아주 옛날 BIFF5 등) → 부르는 쪽이 복사·붙여넣기 안내.
 */

const END_OF_CHAIN = 0xfffffffe;
const FREE = 0xffffffff;
const SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];

export const isCompoundFile = (bytes: Uint8Array) => SIGNATURE.every((value, index) => bytes[index] === value);

const concat = (parts: Uint8Array[]) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
};

/** 옛 오피스 상자(CFB)에서 이름으로 스트림 하나 꺼내기 */
function readCfbStream(bytes: Uint8Array, wanted: string[]): Uint8Array | null {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const u16 = (o: number) => view.getUint16(o, true);
  const u32 = (o: number) => view.getUint32(o, true);
  const sectorSize = 1 << u16(0x1e);
  const miniSectorSize = 1 << u16(0x20);
  const fatSectorCount = u32(0x2c);
  const firstDirSector = u32(0x30);
  const miniCutoff = u32(0x38);
  const firstMiniFatSector = u32(0x3c);
  let difatSector = u32(0x44);

  const sectorOffset = (sector: number) => (sector + 1) * sectorSize;
  const fatSectors: number[] = [];
  for (let i = 0; i < 109 && fatSectors.length < fatSectorCount; i++) fatSectors.push(u32(0x4c + i * 4));
  while (fatSectors.length < fatSectorCount && difatSector !== END_OF_CHAIN && difatSector !== FREE) {
    const base = sectorOffset(difatSector);
    const perSector = sectorSize / 4 - 1;
    for (let i = 0; i < perSector && fatSectors.length < fatSectorCount; i++) fatSectors.push(u32(base + i * 4));
    difatSector = u32(base + perSector * 4);
  }
  const fat: number[] = [];
  for (const sector of fatSectors) {
    const base = sectorOffset(sector);
    if (base + sectorSize > bytes.length) break;
    for (let i = 0; i < sectorSize / 4; i++) fat.push(u32(base + i * 4));
  }
  const chain = (start: number, table: number[]) => {
    const sectors: number[] = [];
    for (let s = start; s !== END_OF_CHAIN && s !== FREE && s < table.length && sectors.length <= table.length; s = table[s]) sectors.push(s);
    return sectors;
  };
  const readChain = (start: number) => concat(chain(start, fat).map((s) => bytes.subarray(sectorOffset(s), sectorOffset(s) + sectorSize)));

  const directory = readChain(firstDirSector);
  const dir = new DataView(directory.buffer, directory.byteOffset, directory.byteLength);
  type Entry = { name: string; type: number; start: number; size: number };
  const entries: Entry[] = [];
  for (let offset = 0; offset + 128 <= directory.length; offset += 128) {
    const nameLength = dir.getUint16(offset + 0x40, true);
    let name = "";
    for (let i = 0; i + 2 <= nameLength - 2; i += 2) name += String.fromCharCode(dir.getUint16(offset + i, true));
    entries.push({ name, type: directory[offset + 0x42], start: dir.getUint32(offset + 0x74, true), size: dir.getUint32(offset + 0x78, true) });
  }
  const entry = entries.find((e) => e.type === 2 && wanted.includes(e.name));
  if (!entry) return null;
  if (entry.size >= miniCutoff) return readChain(entry.start).subarray(0, entry.size);

  const root = entries.find((e) => e.type === 5);
  const miniStream = root ? readChain(root.start) : new Uint8Array(0);
  const miniFatBytes = firstMiniFatSector === END_OF_CHAIN ? new Uint8Array(0) : readChain(firstMiniFatSector);
  const miniFat: number[] = [];
  const mf = new DataView(miniFatBytes.buffer, miniFatBytes.byteOffset, miniFatBytes.byteLength);
  for (let i = 0; i + 4 <= miniFatBytes.length; i += 4) miniFat.push(mf.getUint32(i, true));
  return concat(chain(entry.start, miniFat).map((s) => miniStream.subarray(s * miniSectorSize, (s + 1) * miniSectorSize))).subarray(0, entry.size);
}

/** 글자 읽기 — 한 바이트 글자(압축) / 두 바이트 글자. CONTINUE로 끊긴 곳에서는 새 기록 첫 바이트가 다시 압축 여부를 알려줌 */
class Reader {
  pos = 0;
  private data: Uint8Array;
  private breaks: number[];
  constructor(data: Uint8Array, breaks: number[] = []) {
    this.data = data;
    this.breaks = breaks;
  }
  u8() {
    return this.data[this.pos++];
  }
  u16() {
    const v = this.data[this.pos] | (this.data[this.pos + 1] << 8);
    this.pos += 2;
    return v;
  }
  u32() {
    const v = (this.data[this.pos] | (this.data[this.pos + 1] << 8) | (this.data[this.pos + 2] << 16)) + this.data[this.pos + 3] * 0x1000000;
    this.pos += 4;
    return v;
  }
  skip(n: number) {
    this.pos += n;
  }
  get done() {
    return this.pos >= this.data.length;
  }
  chars(count: number, high: boolean) {
    let text = "";
    let left = count;
    while (left > 0 && this.pos < this.data.length) {
      const nextBreak = this.breaks.find((b) => b > this.pos) ?? this.data.length;
      const fit = Math.min(left, Math.floor((nextBreak - this.pos) / (high ? 2 : 1)));
      for (let i = 0; i < fit; i++) text += String.fromCharCode(high ? this.data[this.pos + i * 2] | (this.data[this.pos + i * 2 + 1] << 8) : this.data[this.pos + i]);
      this.pos += fit * (high ? 2 : 1);
      left -= fit;
      if (left > 0 && this.pos === nextBreak) high = (this.u8() & 1) === 1;
      else if (fit === 0) break;
    }
    return text;
  }
  /** 글자 수 + 표시 바이트 + (서식·발음 정보) + 글자 — cchSize는 길이 칸 크기(1 또는 2바이트) */
  unicodeString(cchSize: 1 | 2 = 2) {
    const count = cchSize === 2 ? this.u16() : this.u8();
    const flags = this.u8();
    const runs = flags & 0x08 ? this.u16() : 0;
    const ext = flags & 0x04 ? this.u32() : 0;
    const text = this.chars(count, (flags & 1) === 1);
    this.skip(runs * 4 + ext);
    return text;
  }
}

type BiffRecord = { type: number; data: Uint8Array; offset: number };

function* records(stream: Uint8Array, from = 0): Generator<BiffRecord> {
  for (let pos = from; pos + 4 <= stream.length; ) {
    const type = stream[pos] | (stream[pos + 1] << 8);
    const length = stream[pos + 2] | (stream[pos + 3] << 8);
    yield { type, data: stream.subarray(pos + 4, pos + 4 + length), offset: pos };
    pos += 4 + length;
  }
}

function rkNumber(rk: number) {
  const value =
    rk & 2
      ? (rk >> 2) // 정수
      : new DataView(new Uint8Array([0, 0, 0, 0, rk & 0xfc, (rk >>> 8) & 0xff, (rk >>> 16) & 0xff, (rk >>> 24) & 0xff]).buffer).getFloat64(0, true);
  return rk & 1 ? value / 100 : value;
}

const numberText = (n: number) => (Number.isInteger(n) ? String(n) : String(Math.round(n * 1e10) / 1e10));

const REC = {
  BOF: 0x0809,
  EOF: 0x000a,
  FILEPASS: 0x002f,
  BOUNDSHEET: 0x0085,
  SST: 0x00fc,
  CONTINUE: 0x003c,
  LABELSST: 0x00fd,
  LABEL: 0x0204,
  RSTRING: 0x00d6,
  NUMBER: 0x0203,
  RK: 0x027e,
  MULRK: 0x00bd,
  FORMULA: 0x0006,
  STRING: 0x0207,
  BOOLERR: 0x0205,
} as const;

/** .xls 첫 번째 (보이는) 시트 → 표. 못 읽으면 null */
export function parseXls(bytes: Uint8Array): Table | null {
  if (!isCompoundFile(bytes)) return null;
  let stream: Uint8Array | null;
  try {
    stream = readCfbStream(bytes, ["Workbook", "Book"]);
  } catch {
    return null;
  }
  if (!stream) return null;

  // 1) 전체 정보: 공유 문자열(SST), 시트 위치
  const strings: string[] = [];
  const sheets: { offset: number; hidden: boolean; kind: number }[] = [];
  const all = [...records(stream)];
  for (let i = 0; i < all.length; i++) {
    const rec = all[i];
    if (rec.type === REC.FILEPASS) return null; // 암호 걸린 파일
    if (rec.type === REC.BOF && i === 0 && (rec.data[0] | (rec.data[1] << 8)) !== 0x0600) return null; // BIFF8만
    if (rec.type === REC.BOUNDSHEET) {
      const d = rec.data;
      sheets.push({ offset: (d[0] | (d[1] << 8) | (d[2] << 16)) + d[3] * 0x1000000, hidden: (d[4] & 3) !== 0, kind: d[5] });
    } else if (rec.type === REC.SST) {
      const parts = [rec.data];
      for (let j = i + 1; j < all.length && all[j].type === REC.CONTINUE; j++) parts.push(all[j].data);
      const breaks: number[] = [];
      let at = 0;
      for (const part of parts.slice(0, -1)) breaks.push((at += part.length));
      const reader = new Reader(concat(parts), breaks);
      reader.skip(4);
      const unique = reader.u32();
      for (let k = 0; k < unique && !reader.done; k++) strings.push(reader.unicodeString());
    } else if (rec.type === REC.EOF) break; // 전체 정보 끝
  }
  const sheet = sheets.find((s) => s.kind === 0 && !s.hidden) ?? sheets.find((s) => s.kind === 0);
  if (!sheet) return null;

  // 2) 시트 칸
  const rows: string[][] = [];
  const put = (row: number, col: number, text: string) => {
    while (rows.length <= row) rows.push([]);
    const r = rows[row];
    while (r.length < col) r.push("");
    r[col] = text.replace(/ /g, " ").trim();
  };
  let pendingFormula: [number, number] | null = null;
  for (const rec of records(stream, sheet.offset)) {
    if (rec.type === REC.EOF) break;
    const reader = new Reader(rec.data);
    const head = () => [reader.u16(), reader.u16(), reader.u16()] as const; // 줄·칸·서식
    switch (rec.type) {
      case REC.LABELSST: {
        const [row, col] = head();
        put(row, col, strings[reader.u32()] ?? "");
        break;
      }
      case REC.LABEL:
      case REC.RSTRING: {
        const [row, col] = head();
        put(row, col, reader.unicodeString());
        break;
      }
      case REC.NUMBER: {
        const [row, col] = head();
        put(row, col, numberText(new DataView(rec.data.buffer, rec.data.byteOffset + 6, 8).getFloat64(0, true)));
        break;
      }
      case REC.RK: {
        const [row, col] = head();
        put(row, col, numberText(rkNumber(reader.u32())));
        break;
      }
      case REC.MULRK: {
        const row = reader.u16();
        const first = reader.u16();
        const count = (rec.data.length - 6) / 6;
        for (let k = 0; k < count; k++) {
          reader.skip(2);
          put(row, first + k, numberText(rkNumber(reader.u32())));
        }
        break;
      }
      case REC.FORMULA: {
        const [row, col] = head();
        const r = rec.data.subarray(6, 14);
        if (r[6] === 0xff && r[7] === 0xff) {
          if (r[0] === 0) pendingFormula = [row, col]; // 결과 글자는 바로 뒤 STRING 기록에
          else if (r[0] === 1) put(row, col, r[2] ? "TRUE" : "FALSE");
        } else put(row, col, numberText(new DataView(r.buffer, r.byteOffset, 8).getFloat64(0, true)));
        break;
      }
      case REC.STRING:
        if (pendingFormula) put(pendingFormula[0], pendingFormula[1], reader.unicodeString());
        pendingFormula = null;
        break;
    }
  }
  return rows.map((r) => r.map((c) => c ?? "")).filter((r) => r.some((c) => c !== ""));
}
