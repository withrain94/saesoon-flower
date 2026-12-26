import type { Table } from "@/lib/spreadsheetRead";

/**
 * 페이히어 포스 매출 — "결제 내역 조회(상세)" 엑셀(달마다 시트)을 하루 단위 합계로 줄여 저장 (2026-12-14 사용자 요청).
 * 결제 한 건 한 건은 저장하지 않고 날짜(영업일)별 합계·결제수단·채널·시간대·상품만 남김.
 * 순수 함수(브라우저·Node 공용) — 엑셀은 브라우저에서 읽고(lib/spreadsheetRead parseXlsxSheets), 이 합계만 서버로 보냄.
 */

/** 하루 포스 매출 */
export type PosDay = {
  /** 실매출 = 결제 금액 합계 (할인·포인트 뺀 금액, 환불은 빼서) — 페이히어 "실 매출"과 같음 */
  sales: number;
  /** 결제 건수 (환불 줄 제외) */
  count: number;
  /** 환불 금액 (양수) */
  refunds: number;
  /** 주문 채널별 실매출 — 키오스크·셀러(카운터) */
  channels: Record<string, number>;
  /** 결제 수단별 실매출 — 카드·현금·간편결제·기타 */
  methods: Record<string, number>;
  /** 시간대(0~23시)별 실매출 */
  hours: number[];
  /** 시간대(0~23시)별 결제 건수(환불 제외) = 매장에 온 손님 수 — 2026-12-26 추가, 그 전에 올린 날은 없음(엑셀을 다시 올리면 생김) */
  hourCounts?: number[];
  /** 상품 카테고리별 주문 금액 (할인 전) — 생화·식물·프리저브드플라워·자재 */
  categories: Record<string, number>;
  /** 상품별 [수량, 주문 금액] */
  items: Record<string, [number, number]>;
};

export type PosUpload = { from: string; to: string; at: string; payments: number; total: number };

/** 저장 파일 모양 (admin-data/pos-sales.json) */
export type PosSalesData = {
  days: Record<string, PosDay>;
  /** 올린 기록 (최근 20개) */
  uploads: PosUpload[];
};

/** 엑셀 한 파일을 읽은 결과 */
export type ParsedPosFile = {
  /** 엑셀에 적힌 조회 기간 — 이 기간의 날은 저장된 값을 지우고 새 값으로 바꿈(매출 없는 날 포함) */
  from: string;
  to: string;
  days: Record<string, PosDay>;
  payments: number;
  total: number;
};

export class PosFileError extends Error {}

export const emptyPosSales: PosSalesData = { days: {}, uploads: [] };

const DATE = /^\d{4}-\d{2}-\d{2}$/;

const emptyDay = (): PosDay => ({
  sales: 0,
  count: 0,
  refunds: 0,
  channels: {},
  methods: {},
  hours: Array.from({ length: 24 }, () => 0),
  hourCounts: Array.from({ length: 24 }, () => 0),
  categories: {},
  items: {},
});

const num = (text: string | undefined) => {
  const n = Number((text ?? "").replace(/,/g, ""));
  return Number.isFinite(n) ? n : 0;
};

const add = (map: Record<string, number>, key: string, amount: number) => {
  const k = key.trim() || "기타";
  map[k] = Math.round((map[k] ?? 0) + amount);
};

/** "기간:2025-12-15~2025-12-31" */
function periodOf(table: Table): [string, string] | null {
  for (const row of table.slice(0, 5)) {
    const m = /(\d{4}-\d{2}-\d{2})\s*~\s*(\d{4}-\d{2}-\d{2})/.exec(row.join(" "));
    if (m) return [m[1], m[2]];
  }
  return null;
}

/** 페이히어 "결제 내역 조회(상세)" 엑셀의 모든 시트 → 날짜별 합계 */
export function parsePayhereWorkbook(sheets: Table[]): ParsedPosFile {
  const days: Record<string, PosDay> = {};
  let from = "";
  let to = "";
  let payments = 0;
  let total = 0;
  let foundHeader = false;

  for (const table of sheets) {
    const headerIndex = table.findIndex((row) => row[0] === "구분" && row.includes("결제 금액"));
    if (headerIndex < 0) continue;
    foundHeader = true;
    const header = table[headerIndex];
    const col = (name: string) => header.indexOf(name);
    const c = {
      kind: 0,
      day: col("영업일"),
      time: col("결제시간(환불)"),
      channel: col("주문 채널"),
      paid: col("결제 금액"),
      method: col("결제 수단"),
      category: col("카테고리"),
      item: col("상품"),
      qty: col("수량"),
      itemAmount: col("상품 주문 금액"),
    };
    if (c.day < 0 || c.paid < 0) throw new PosFileError("페이히어 결제 내역(상세) 엑셀의 칸 이름이 달라요. 파일을 확인해 주세요.");

    const period = periodOf(table);
    for (const date of period ?? []) {
      if (!from || date < from) from = date;
      if (!to || date > to) to = date;
    }

    let current: PosDay | null = null;
    let refundRow = false;
    for (const row of table.slice(headerIndex + 1)) {
      const kind = row[c.kind];
      if (kind === "합계") continue;
      if (kind === "결제" || kind === "환불") {
        const date = row[c.day];
        if (!DATE.test(date ?? "")) {
          current = null;
          continue;
        }
        if (!from || date < from) from = date;
        if (!to || date > to) to = date;
        const day = (days[date] ??= emptyDay());
        const paid = Math.round(num(row[c.paid]));
        refundRow = kind === "환불";
        day.sales += paid;
        total += paid;
        if (refundRow) day.refunds += -paid;
        else {
          day.count += 1;
          payments += 1;
        }
        add(day.channels, row[c.channel] ?? "", paid);
        add(day.methods, row[c.method] ?? "", paid);
        const hour = Number((row[c.time] ?? "").slice(0, 2));
        if (Number.isInteger(hour) && hour >= 0 && hour < 24) {
          day.hours[hour] += paid;
          if (!refundRow && day.hourCounts) day.hourCounts[hour] += 1;
        }
        current = day;
      }
      // 상품 칸 — 결제 줄 첫 상품 + 아래 빈 "구분" 줄들
      if (!current || c.item < 0) continue;
      const itemName = (row[c.item] ?? "").trim();
      if (!itemName) continue;
      const sign = refundRow ? -1 : 1;
      const amount = Math.abs(num(row[c.itemAmount])) * sign;
      const qty = Math.abs(num(row[c.qty])) * sign;
      add(current.categories, row[c.category] ?? "", amount);
      const prev = current.items[itemName] ?? [0, 0];
      current.items[itemName] = [prev[0] + qty, Math.round(prev[1] + amount)];
    }
  }

  if (!foundHeader) throw new PosFileError("페이히어 결제 내역(상세) 엑셀이 아닌 것 같아요. 주문/결제 → 결제 내역 → 엑셀 다운로드 → 상세 기준 파일을 올려 주세요.");
  if (!from || !to) throw new PosFileError("엑셀에서 날짜를 찾지 못했어요.");
  return { from, to, days, payments, total };
}

function cleanRecord(value: unknown): Record<string, number> {
  const out: Record<string, number> = {};
  if (!value || typeof value !== "object") return out;
  for (const [key, amount] of Object.entries(value as Record<string, unknown>).slice(0, 500)) {
    if (typeof amount === "number" && Number.isFinite(amount)) out[key.slice(0, 60)] = Math.round(amount);
  }
  return out;
}

function cleanDay(value: unknown): PosDay | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const n = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.round(x) : 0);
  const hours = Array.isArray(v.hours) ? v.hours.slice(0, 24).map(n) : [];
  while (hours.length < 24) hours.push(0);
  const hourCounts = Array.isArray(v.hourCounts) ? v.hourCounts.slice(0, 24).map(n) : null;
  while (hourCounts && hourCounts.length < 24) hourCounts.push(0);
  const items: Record<string, [number, number]> = {};
  if (v.items && typeof v.items === "object") {
    for (const [name, pair] of Object.entries(v.items as Record<string, unknown>).slice(0, 500)) {
      if (Array.isArray(pair) && pair.length === 2) items[name.slice(0, 60)] = [n(pair[0]), n(pair[1])];
    }
  }
  return {
    sales: n(v.sales),
    count: n(v.count),
    refunds: n(v.refunds),
    channels: cleanRecord(v.channels),
    methods: cleanRecord(v.methods),
    hours,
    ...(hourCounts ? { hourCounts } : {}),
    categories: cleanRecord(v.categories),
    items,
  };
}

/** 저장 파일·서버로 온 값을 믿지 않고 모양을 다시 맞춤 */
export function sanitizePosSales(raw: unknown): PosSalesData {
  const out: PosSalesData = { days: {}, uploads: [] };
  if (!raw || typeof raw !== "object") return out;
  const r = raw as Record<string, unknown>;
  if (r.days && typeof r.days === "object") {
    for (const [date, day] of Object.entries(r.days as Record<string, unknown>)) {
      const clean = DATE.test(date) ? cleanDay(day) : null;
      if (clean) out.days[date] = clean;
    }
  }
  if (Array.isArray(r.uploads)) {
    for (const u of r.uploads.slice(-20)) {
      const x = u as Record<string, unknown>;
      if (typeof x?.from === "string" && DATE.test(x.from) && typeof x.to === "string" && DATE.test(x.to)) {
        out.uploads.push({
          from: x.from,
          to: x.to,
          at: typeof x.at === "string" ? x.at.slice(0, 40) : "",
          payments: typeof x.payments === "number" ? x.payments : 0,
          total: typeof x.total === "number" ? x.total : 0,
        });
      }
    }
  }
  return out;
}

export function sanitizeParsedPosFile(raw: unknown): ParsedPosFile | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  if (typeof r.from !== "string" || typeof r.to !== "string" || !DATE.test(r.from) || !DATE.test(r.to) || r.from > r.to) return null;
  const { days } = sanitizePosSales({ days: r.days });
  for (const date of Object.keys(days)) if (date < r.from || date > r.to) delete days[date];
  return {
    from: r.from,
    to: r.to,
    days,
    payments: typeof r.payments === "number" ? r.payments : 0,
    total: typeof r.total === "number" ? r.total : 0,
  };
}

/** 새 파일을 저장된 값에 합침 — 파일 기간 안의 날은 전부 새 값으로(같은 기간을 다시 올리면 업데이트, 두 번 세지 않음) */
export function mergePosFile(data: PosSalesData, file: ParsedPosFile, at: string): PosSalesData {
  const days: Record<string, PosDay> = {};
  for (const [date, day] of Object.entries(data.days)) if (date < file.from || date > file.to) days[date] = day;
  for (const [date, day] of Object.entries(file.days)) days[date] = day;
  const sorted = Object.fromEntries(Object.entries(days).sort(([a], [b]) => a.localeCompare(b)));
  const uploads = [...data.uploads, { from: file.from, to: file.to, at, payments: file.payments, total: file.total }].slice(-20);
  return { days: sorted, uploads };
}

/** 저장된 포스 매출이 들어 있는 기간 */
export function posCoverage(data: PosSalesData): { first: string; last: string } | null {
  const dates = Object.keys(data.days).sort();
  return dates.length ? { first: dates[0], last: dates[dates.length - 1] } : null;
}
