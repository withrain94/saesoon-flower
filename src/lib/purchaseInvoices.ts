import { businessInfo } from "@/data/shop";
import type { Table } from "./spreadsheetRead";

/**
 * 매입 계산서 확인 (2026-11-30 사용자 요청) — "통장에서 업체로 보낸 돈" ↔ "홈택스에 들어온 매입 (세금)계산서"를 달마다 맞춰 봄.
 * 순수 함수: 표 읽기 → 계산서·출금 줄 → 업체별·달별 비교. 맞춰 보는 건 브라우저에서 하고, 저장하는 건 짝지은 규칙(PurchaseRules)뿐.
 */

export type PurchaseInvoice = {
  /** 승인번호 (같은 계산서를 두 번 붙여넣어도 한 번만 세려고) */
  id: string;
  /** 작성일자 YYYY-MM-DD */
  date: string;
  /** 공급자 사업자등록번호 숫자 10자리 */
  bizNo: string;
  supplierName: string;
  ceoName: string;
  /** 합계금액 (공급가액 + 세액) */
  total: number;
  item: string;
};

export type BankPayment = {
  id: string;
  date: string;
  /** 통장에 찍힌 받는 분·내용 */
  payee: string;
  amount: number;
};

/** 통장 이름 하나를 어떻게 볼지 — 업체(계산서 받아야 함, bizNo null이면 아직 계산서가 한 장도 없는 업체) / 계산서 필요 없음(월세·급여·카드값 등) */
export type PayeeRule = { kind: "vendor"; bizNo: string | null; name: string } | { kind: "ignore" };

export type PurchaseRules = {
  /** 키 = payeeKey(통장 이름) */
  payees: Record<string, PayeeRule>;
  /** 종이 계산서로 받음 — 키 = `${달}|${업체 키}` */
  paper: Record<string, true>;
  /** 다음 달에 결제하는 업체(한 달치 계산서를 말일로 받고 다음 달 초에 보냄) — 보낸 돈을 앞 달 계산서와 맞춤. 키 = 업체 키 */
  shift: Record<string, true>;
};

export const emptyPurchaseRules: PurchaseRules = { payees: {}, paper: {}, shift: {} };

/* ───────── 작은 도구 ───────── */

const squash = (text: string) => text.replace(/\s+/g, "");

export const payeeKey = (payee: string) => squash(payee);

export const digitsOnly = (text: string) => text.replace(/\D/g, "");

export function formatBizNo(bizNo: string) {
  return bizNo.length === 10 ? `${bizNo.slice(0, 3)}-${bizNo.slice(3, 5)}-${bizNo.slice(5)}` : bizNo;
}

/** 금액 칸 → 숫자 ("1,234,000원", "-5,000", "(5,000)") — 못 읽으면 null */
export function parseAmount(cell: string | undefined): number | null {
  if (!cell) return null;
  const text = cell.replace(/[,\s원₩]/g, "");
  if (text === "" || text === "-") return null;
  const negative = /^\(.*\)$/.test(text);
  const n = Number(text.replace(/[()]/g, ""));
  if (!Number.isFinite(n)) return null;
  return Math.round(negative ? -n : n);
}

/** 날짜 칸 → YYYY-MM-DD ("2026.11.03 14:22", "2026-11-03", "20261103", 엑셀 날짜 숫자 46329) — 못 읽으면 null */
export function parseDateCell(cell: string | undefined): string | null {
  if (!cell) return null;
  const text = cell.trim();
  if (/^\d{5}(\.\d+)?$/.test(text)) {
    const serial = Math.floor(Number(text));
    if (serial < 30000 || serial > 80000) return null;
    const date = new Date(Date.UTC(1899, 11, 30) + serial * 86_400_000);
    return date.toISOString().slice(0, 10);
  }
  const match = /^(\d{4})\s*[.\-/년]?\s*(\d{1,2})\s*[.\-/월]?\s*(\d{1,2})(?!\d)/.exec(text);
  if (!match) return null;
  const [, y, m, d] = match;
  const month = Number(m);
  const day = Number(d);
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export const monthOf = (date: string) => date.slice(0, 7);

function addMonths(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + delta;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/**
 * 그 달 거래 계산서의 발행 기한 = 다음 달 10일 (부가가치세법 — 월합계 계산서도 같음).
 * 10일이 주말·공휴일이면 실제로는 다음 영업일까지지만, 여기서는 10일로 봄.
 */
export function invoiceDeadline(month: string) {
  return `${addMonths(month, 1)}-10`;
}

/** "12/10" */
export const formatShortDate = (date: string) => `${Number(date.slice(5, 7))}/${Number(date.slice(8, 10))}`;

export function formatMonth(month: string) {
  const [y, m] = month.split("-");
  return `${y}년 ${Number(m)}월`;
}

const label = (cell: string | undefined) => squash(cell ?? "").replace(/\(원\)/g, "");

/** 머리줄에서 조건에 맞는 첫 칸 */
function findColumn(header: string[], test: (label: string) => boolean): number {
  return header.findIndex((cell) => test(label(cell)));
}

/* ───────── 홈택스 매입 (세금)계산서 표 ───────── */

export type InvoiceTableResult = {
  invoices: PurchaseInvoice[];
  /** 매출(우리가 발급한) 계산서라 뺀 줄 수 — 매입 대신 매출 목록을 붙여넣은 경우 */
  skippedOwn: number;
};

/**
 * 홈택스 "전자(세금)계산서 목록조회 → 매입" 엑셀 표.
 * 머리줄: 작성일자·승인번호·…·공급자 사업자등록번호·상호·대표자명·…·합계금액·공급가액·세액·…·품목명
 * (머리줄이 두 줄로 나뉜 경우 — 위 "공급자", 아래 "사업자등록번호" — 도 합쳐 읽음. 매입 목록에서는 공급자 칸이 공급받는자보다 앞)
 * 홈택스 표가 아니면 null.
 */
export function parseInvoiceTable(table: Table): InvoiceTableResult | null {
  const headerIndex = table.slice(0, 40).findIndex((row) => {
    const labels = row.map(label);
    return labels.some((c) => c.includes("작성일자")) && labels.some((c) => c.includes("합계금액") || c.includes("공급가액"));
  });
  if (headerIndex < 0) return null;

  let header = table[headerIndex];
  let start = headerIndex + 1;
  const dateCol = findColumn(header, (c) => c.includes("작성일자"));
  const next = table[headerIndex + 1];
  if (next && !parseDateCell(next[dateCol])) {
    // 두 줄 머리 — 위아래 글자를 이어 붙임 (가로로 합쳐진 "공급자"는 오른쪽 빈 칸에도 이어 줌)
    const width = Math.max(header.length, next.length);
    let carry = "";
    header = Array.from({ length: width }, (_, i) => {
      const top = header[i] ?? "";
      if (top) carry = top;
      const bottom = next[i] ?? "";
      return bottom ? `${top || carry}${bottom}` : top;
    });
    start = headerIndex + 2;
  }

  const notBuyer = (c: string) => !c.includes("받는");
  const bizCol =
    findColumn(header, (c) => c.includes("공급자") && c.includes("등록번호") && notBuyer(c)) >= 0
      ? findColumn(header, (c) => c.includes("공급자") && c.includes("등록번호") && notBuyer(c))
      : findColumn(header, (c) => c.includes("등록번호"));
  const nameCol =
    findColumn(header, (c) => c.includes("공급자") && c.includes("상호") && notBuyer(c)) >= 0
      ? findColumn(header, (c) => c.includes("공급자") && c.includes("상호") && notBuyer(c))
      : findColumn(header, (c) => c.includes("상호"));
  const ceoCol =
    findColumn(header, (c) => c.includes("공급자") && c.includes("대표자") && notBuyer(c)) >= 0
      ? findColumn(header, (c) => c.includes("공급자") && c.includes("대표자") && notBuyer(c))
      : findColumn(header, (c) => c.includes("대표자"));
  const approvalCol = findColumn(header, (c) => c.includes("승인번호"));
  const totalCol = findColumn(header, (c) => c.includes("합계금액"));
  const supplyCol = findColumn(header, (c) => c.includes("공급가액") && !c.includes("품목"));
  const taxCol = findColumn(header, (c) => (c === "세액" || c.endsWith("세액")) && !c.includes("품목"));
  const itemCol = findColumn(header, (c) => c.includes("품목명"));
  if (bizCol < 0 || (totalCol < 0 && supplyCol < 0)) return null;

  const ownBizNo = digitsOnly(businessInfo.businessNumber);
  const invoices: PurchaseInvoice[] = [];
  let skippedOwn = 0;
  table.slice(start).forEach((row, index) => {
    const date = parseDateCell(row[dateCol]);
    const bizNo = digitsOnly(row[bizCol] ?? "");
    const total =
      totalCol >= 0
        ? parseAmount(row[totalCol])
        : (parseAmount(row[supplyCol]) ?? 0) + (taxCol >= 0 ? (parseAmount(row[taxCol]) ?? 0) : 0);
    if (!date || bizNo.length !== 10 || total === null) return;
    if (bizNo === ownBizNo) {
      skippedOwn++;
      return;
    }
    const approval = approvalCol >= 0 ? (row[approvalCol] ?? "").trim() : "";
    invoices.push({
      id: approval || `${date}|${bizNo}|${total}|${index}`,
      date,
      bizNo,
      supplierName: (row[nameCol] ?? "").trim(),
      ceoName: ceoCol >= 0 ? (row[ceoCol] ?? "").trim() : "",
      total,
      item: itemCol >= 0 ? (row[itemCol] ?? "").trim() : "",
    });
  });
  return { invoices, skippedOwn };
}

/* ───────── 통장 거래내역 표 ───────── */

export type BankTableLayout = {
  headerIndex: number;
  dateCol: number;
  /** 출금 금액 칸 (없으면 amountCol + kindCol로 출금 줄만 고름) */
  outCol: number;
  amountCol: number;
  kindCol: number;
  /** 받는 분·내용으로 쓸 수 있는 칸들 — 앞일수록 먼저 씀 */
  nameCols: number[];
  header: string[];
};

/** 받는 분 이름이 들어 있을 가능성이 높은 순서 (은행마다 칸 이름이 다름) */
const NAME_PRIORITY: ((c: string) => boolean)[] = [
  // 농협: "거래기록사항" = 상대 이름, "거래내용" = 인터넷뱅킹·타행이체 같은 거래 종류
  (c) => /받는분|받으신분|수취인|예금주|기재내용|통장표시|보낸분|의뢰인|상대방|거래상대|기록사항/.test(c),
  (c) => /^내용$|거래내용|메모|적요내용|비고/.test(c),
  (c) => /적요/.test(c),
];

export function detectBankLayout(table: Table): BankTableLayout | null {
  const isDate = (c: string) => /거래일|일자|날짜|거래시간|일시/.test(c);
  const isOut = (c: string) => /출금|찾으신|지급금액|인출|보내신금액/.test(c) && !/계좌|후잔액|가능/.test(c);
  const headerIndex = table.slice(0, 40).findIndex((row) => {
    const labels = row.map(label);
    const hasDate = labels.some(isDate);
    const hasOut = labels.some(isOut) || (labels.some((c) => /금액/.test(c)) && labels.some((c) => /구분|입출/.test(c)));
    return hasDate && hasOut;
  });
  if (headerIndex < 0) return null;
  const header = table[headerIndex];
  const dateCol = findColumn(header, isDate);
  const outCol = findColumn(header, isOut);
  const amountCol = outCol >= 0 ? -1 : findColumn(header, (c) => /금액/.test(c) && !/잔액/.test(c));
  const kindCol = outCol >= 0 ? -1 : findColumn(header, (c) => /구분|입출/.test(c));
  const nameCols: number[] = [];
  for (const test of NAME_PRIORITY) {
    header.forEach((cell, i) => {
      if (test(label(cell)) && !nameCols.includes(i)) nameCols.push(i);
    });
  }
  return { headerIndex, dateCol, outCol, amountCol, kindCol, nameCols, header };
}

/**
 * 통장 출금 줄만. nameCol을 주면 그 칸을 받는 분으로(사용자가 고른 칸), 안 주면 nameCols 순서대로 처음 글자가 있는 칸.
 * 통장 표가 아니면 null.
 */
export function parseBankTable(table: Table, nameCol?: number): { payments: BankPayment[]; layout: BankTableLayout } | null {
  const layout = detectBankLayout(table);
  if (!layout) return null;
  const payments: BankPayment[] = [];
  // 같은 날·같은 금액·같은 이름이 한 파일에 여러 번이면 1번째, 2번째…로 구분 (기간이 겹친 파일 두 개를 올려도 한 번만 세게)
  const seen = new Map<string, number>();
  table.slice(layout.headerIndex + 1).forEach((row) => {
    const date = parseDateCell(row[layout.dateCol]);
    if (!date) return;
    let amount: number | null;
    if (layout.outCol >= 0) amount = parseAmount(row[layout.outCol]);
    else {
      const kind = row[layout.kindCol] ?? "";
      amount = /출금|지급|인출/.test(kind) ? parseAmount(row[layout.amountCol]) : null;
    }
    if (amount === null || amount <= 0) return;
    const cols = nameCol !== undefined && nameCol >= 0 ? [nameCol] : layout.nameCols;
    const payee = cols.map((i) => (row[i] ?? "").trim()).find((text) => text !== "") ?? "";
    const base = `${date}|${amount}|${payeeKey(payee)}`;
    const nth = (seen.get(base) ?? 0) + 1;
    seen.set(base, nth);
    payments.push({ id: `${base}|${nth}`, date, payee: payee || "(내용 없음)", amount });
  });
  return { payments, layout };
}

/* ───────── 통장 이름 → 업체 짝짓기 ───────── */

export type Supplier = { bizNo: string; name: string; ceoName: string };

export function listSuppliers(invoices: PurchaseInvoice[]): Supplier[] {
  const map = new Map<string, Supplier>();
  for (const invoice of invoices) {
    if (!map.has(invoice.bizNo)) map.set(invoice.bizNo, { bizNo: invoice.bizNo, name: invoice.supplierName, ceoName: invoice.ceoName });
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name, "ko"));
}

/** 회사 이름 비교용 — (주)·주식회사·농업회사법인 등과 띄어쓰기·괄호를 뺌 */
function companyCore(name: string) {
  return squash(name)
    .replace(/\(주\)|㈜|주식회사|\(유\)|유한회사|농업회사법인|영농조합법인|\(합\)|합자회사/g, "")
    .replace(/[()[\]{}.,·\-_]/g, "")
    .toLowerCase();
}

/** 통장 이름과 홈택스 업체를 자동으로 짝지을 수 있으면 그 업체 (후보가 딱 하나일 때만) */
export function guessSupplier(payee: string, suppliers: Supplier[]): Supplier | null {
  const core = companyCore(payee);
  if (core.length < 2) return null;
  const matches = suppliers.filter((supplier) => {
    const name = companyCore(supplier.name);
    const ceo = companyCore(supplier.ceoName);
    return (name.length >= 2 && (name.includes(core) || core.includes(name))) || (ceo.length >= 2 && ceo === core);
  });
  return matches.length === 1 ? matches[0] : null;
}

/* ───────── 맞춰 보기 ───────── */

export type CheckStatus = "missing" | "diff" | "waiting" | "invoiceOnly" | "paper" | "ok";

export const checkStatusLabels: Record<CheckStatus, string> = {
  missing: "❌ 계산서 없음",
  diff: "⚠️ 금액 다름",
  waiting: "⏳ 기한 전",
  invoiceOnly: "❔ 계산서만 있음",
  paper: "📄 종이로 받음",
  ok: "✅ 받음",
};

export const checkStatusHints: Record<CheckStatus, string> = {
  missing: "돈은 보냈는데 홈택스에 계산서가 없어요 → 업체에 발행을 요청하세요.",
  diff: "보낸 돈과 계산서 금액이 달라요 → 업체에 확인하세요. (여러 번 나눠 보낸 돈은 합이 계산서 한 장과 정확히 같을 때만 자동으로 묶어요)",
  waiting: "아직 계산서 발행 기한(다음 달 10일) 전이라 기다리는 중이에요. 기한이 지나도 없으면 빨간색으로 바뀌어요.",
  invoiceOnly: "계산서는 왔는데 이 기간 통장 출금이 없어요 → 카드·현금으로 냈거나, 다른 기간에 보냈거나, 잘못 온 계산서예요.",
  paper: "종이 계산서로 받았다고 표시했어요.",
  ok: "보낸 돈과 계산서 금액이 같아요.",
};

/** 업체에 연락해야 하는 상태 (달 탭의 "확인 N"·빨간 테두리·요청 문구) */
export const needsAction = (status: CheckStatus) => status === "missing" || status === "diff";

const STATUS_ORDER: CheckStatus[] = ["missing", "diff", "invoiceOnly", "waiting", "paper", "ok"];

/** 통장 출금 한 건 + 어느 달 계산서와 맞추는지 (다음 달 결제 업체는 앞 달) */
export type MatchedPayment = BankPayment & { forMonth: string };

export type VendorCheck = {
  /** 업체 키 — "biz:1234567890" 또는 아직 계산서가 없는 업체는 "payee:통장이름" */
  key: string;
  name: string;
  bizNo: string | null;
  /** 이 업체로 짝지어진 통장 이름들 (auto = 자동으로 짝지음, 아직 저장 안 됨) */
  payees: { payee: string; auto: boolean }[];
  /** 다음 달에 결제하는 업체로 정함 */
  shifted: boolean;
  paid: number;
  invoiced: number;
  payments: MatchedPayment[];
  invoices: PurchaseInvoice[];
  status: CheckStatus;
  /** 기한 전이면 그 기한 (YYYY-MM-DD) */
  deadline: string | null;
};

export type UnknownPayee = {
  payee: string;
  total: number;
  payments: BankPayment[];
};

export type PurchaseCheck = {
  /** 자료가 있는 달 (최근 달부터) */
  months: string[];
  /** 달 → 업체별 결과 (문제 있는 것부터). "all" = 올린 기간 전체 */
  byMonth: Record<string, VendorCheck[]>;
  /** 자료가 있는 해 (최근 해부터) — 화면은 1년 총액으로 봄(2026-12-01 사용자 요청) */
  years: string[];
  /** 해 → 업체별 결과. "all" = 올린 기간 전체 */
  byYear: Record<string, VendorCheck[]>;
  /** 누구인지 정해야 하는 통장 이름 (출금 많은 순) */
  unknown: UnknownPayee[];
  /** "계산서 필요 없음"으로 정한 통장 이름 */
  ignored: UnknownPayee[];
};

export const ALL_MONTHS = "all";

export const paperKey = (month: string, vendorKey: string) => `${month}|${vendorKey}`;

function dedupe<T extends { id: string }>(items: T[]) {
  const seen = new Set<string>();
  return items.filter((item) => (seen.has(item.id) ? false : (seen.add(item.id), true)));
}

function groupPayees(payments: BankPayment[]): UnknownPayee[] {
  const map = new Map<string, UnknownPayee>();
  for (const payment of payments) {
    const key = payeeKey(payment.payee);
    const group = map.get(key) ?? { payee: payment.payee, total: 0, payments: [] };
    group.total += payment.amount;
    group.payments.push(payment);
    map.set(key, group);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

const dayNumber = (date: string) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;

/** 나눠 보낸 돈을 찾는 범위: 계산서 날짜 기준 앞 93일 ~ 뒤 62일 (두세 달치를 한 장으로 끊거나, 계산서 뒤에 나눠 내는 경우) */
const SPLIT_BEFORE_DAYS = 93;
const SPLIT_AFTER_DAYS = 62;

/**
 * 여러 번 나눠 보낸 돈 ↔ 한 번에 발행된 계산서 (2026-11-30 사용자 요청).
 * 같은 달 안이면 원래도 합계로 맞춰 보므로, 업체·달 합계가 안 맞는 달에서만 찾음:
 * 계산서 한 장마다 그 업체의 남은 출금 중 날짜가 이어진 몇 건(1건 이상)의 합이 계산서 금액과 같으면
 * 그 출금들을 계산서 달에 맞춘 것으로 옮김(forMonth) — 화면에는 "N월 계산서와 맞춤"으로 보임.
 * 후보가 여러 개면 계산서 날짜에 가장 가까운 묶음. 금액이 정확히 같을 때만.
 */
function combineSplitPayments(assigned: { payment: MatchedPayment; vendorKey: string }[], invoices: PurchaseInvoice[]) {
  const byVendor = new Map<string, typeof assigned>();
  for (const item of assigned) {
    if (!item.vendorKey.startsWith("biz:")) continue;
    byVendor.set(item.vendorKey, [...(byVendor.get(item.vendorKey) ?? []), item]);
  }
  for (const [vendorKey, items] of byVendor) {
    const vendorInvoices = invoices.filter((invoice) => `biz:${invoice.bizNo}` === vendorKey);
    const paidBy = new Map<string, number>();
    const invoicedBy = new Map<string, number>();
    for (const { payment } of items) paidBy.set(payment.forMonth, (paidBy.get(payment.forMonth) ?? 0) + payment.amount);
    for (const invoice of vendorInvoices) invoicedBy.set(monthOf(invoice.date), (invoicedBy.get(monthOf(invoice.date)) ?? 0) + invoice.total);
    const balanced = (month: string) => (paidBy.get(month) ?? 0) === (invoicedBy.get(month) ?? 0);

    const pool = items.filter((item) => !balanced(item.payment.forMonth)).sort((a, b) => a.payment.date.localeCompare(b.payment.date));
    const used = new Set<(typeof items)[number]>();
    const open = vendorInvoices.filter((invoice) => invoice.total > 0 && !balanced(monthOf(invoice.date))).sort((a, b) => a.date.localeCompare(b.date));
    for (const invoice of open) {
      const day = dayNumber(invoice.date);
      const free = pool.filter((item) => {
        const d = dayNumber(item.payment.date);
        return !used.has(item) && d >= day - SPLIT_BEFORE_DAYS && d <= day + SPLIT_AFTER_DAYS;
      });
      let best: typeof free | null = null;
      let bestDistance = Infinity;
      for (let start = 0; start < free.length; start++) {
        let sum = 0;
        for (let end = start; end < free.length; end++) {
          sum += free[end].payment.amount;
          if (sum > invoice.total) break;
          if (sum === invoice.total) {
            const distance = Math.max(Math.abs(dayNumber(free[start].payment.date) - day), Math.abs(dayNumber(free[end].payment.date) - day));
            if (distance < bestDistance) {
              best = free.slice(start, end + 1);
              bestDistance = distance;
            }
            break;
          }
        }
      }
      if (!best) continue;
      for (const item of best) {
        used.add(item);
        item.payment = { ...item.payment, forMonth: monthOf(invoice.date) };
      }
    }
  }
}

/**
 * @param today 오늘 한국 날짜 YYYY-MM-DD — 발행 기한(다음 달 10일) 전인 달은 "기한 전"으로
 */
export function buildPurchaseCheck(
  rawInvoices: PurchaseInvoice[],
  rawPayments: BankPayment[],
  rules: PurchaseRules,
  today: string,
): PurchaseCheck {
  const invoices = dedupe(rawInvoices);
  const payments = dedupe(rawPayments);
  const suppliers = listSuppliers(invoices);
  const supplierByBiz = new Map(suppliers.map((s) => [s.bizNo, s]));
  const beforeDeadline = (month: string) => today <= invoiceDeadline(month);

  // 1) 통장 출금마다 업체 정하기
  type Assigned = { payment: MatchedPayment; vendorKey: string; auto: boolean };
  const assigned: Assigned[] = [];
  const unknownPayments: BankPayment[] = [];
  const ignoredPayments: BankPayment[] = [];
  const vendorNames = new Map<string, { name: string; bizNo: string | null }>();
  for (const supplier of suppliers) vendorNames.set(`biz:${supplier.bizNo}`, { name: supplier.name, bizNo: supplier.bizNo });

  const assign = (payment: BankPayment, vendorKey: string, auto: boolean) => {
    const month = monthOf(payment.date);
    const forMonth = rules.shift[vendorKey] ? addMonths(month, -1) : month;
    assigned.push({ payment: { ...payment, forMonth }, vendorKey, auto });
  };

  for (const payment of payments) {
    const key = payeeKey(payment.payee);
    const rule = rules.payees[key];
    if (rule?.kind === "ignore") {
      ignoredPayments.push(payment);
      continue;
    }
    if (rule?.kind === "vendor") {
      const vendorKey = rule.bizNo ? `biz:${rule.bizNo}` : `payee:${key}`;
      if (!vendorNames.has(vendorKey)) {
        vendorNames.set(vendorKey, { name: supplierByBiz.get(rule.bizNo ?? "")?.name || rule.name || payment.payee, bizNo: rule.bizNo });
      }
      assign(payment, vendorKey, false);
      continue;
    }
    const guess = guessSupplier(payment.payee, suppliers);
    if (guess) assign(payment, `biz:${guess.bizNo}`, true);
    else unknownPayments.push(payment);
  }

  combineSplitPayments(assigned, invoices);

  // 2) 달별·업체별로 모으기
  const months = [...new Set([...invoices.map((i) => monthOf(i.date)), ...assigned.map((a) => a.payment.forMonth)])].sort(
    (a, b) => b.localeCompare(a),
  );

  /** key = 달("2026-11")·해("2026")·전체("all") — 출금은 맞춘 달(forMonth), 계산서는 작성 달로 거름 */
  const build = (month: string): VendorCheck[] => {
    const all = month === ALL_MONTHS;
    const inPeriod = (m: string) => all || m === month || (month.length === 4 && m.startsWith(`${month}-`));
    const map = new Map<string, VendorCheck>();
    const get = (vendorKey: string) => {
      let check = map.get(vendorKey);
      if (!check) {
        const info = vendorNames.get(vendorKey) ?? { name: vendorKey, bizNo: null };
        check = {
          key: vendorKey,
          name: info.name,
          bizNo: info.bizNo,
          payees: [],
          shifted: rules.shift[vendorKey] === true,
          paid: 0,
          invoiced: 0,
          payments: [],
          invoices: [],
          status: "ok",
          deadline: null,
        };
        map.set(vendorKey, check);
      }
      return check;
    };
    for (const { payment, vendorKey, auto } of assigned) {
      if (!inPeriod(payment.forMonth)) continue;
      const check = get(vendorKey);
      check.paid += payment.amount;
      check.payments.push(payment);
      if (!check.payees.some((p) => payeeKey(p.payee) === payeeKey(payment.payee))) check.payees.push({ payee: payment.payee, auto });
    }
    for (const invoice of invoices) {
      if (!inPeriod(monthOf(invoice.date))) continue;
      const check = get(`biz:${invoice.bizNo}`);
      check.invoiced += invoice.total;
      check.invoices.push(invoice);
    }
    const list = [...map.values()];
    for (const check of list) {
      if (check.paid > 0 && check.invoiced === 0) {
        check.status = !all && rules.paper[paperKey(month, check.key)] ? "paper" : "missing";
      } else if (check.paid === 0 && check.invoiced !== 0) check.status = "invoiceOnly";
      else check.status = check.paid === check.invoiced ? "ok" : "diff";

      // 계산서가 모자란데 아직 기한 전이면 기다림 — 전체 기간은 "기한 전 달에 보낸 돈"만큼까지 모자라도 괜찮음
      if ((check.status === "missing" || check.status === "diff") && check.invoiced < check.paid) {
        const waitingMonths = [...new Set(check.payments.map((p) => p.forMonth))].filter(beforeDeadline).sort();
        const notDue = check.payments.filter((p) => waitingMonths.includes(p.forMonth)).reduce((sum, p) => sum + p.amount, 0);
        if (waitingMonths.length > 0 && check.paid - check.invoiced <= notDue) {
          check.status = "waiting";
          check.deadline = invoiceDeadline(waitingMonths[waitingMonths.length - 1]);
        }
      }
      check.payments.sort((a, b) => a.date.localeCompare(b.date));
      check.invoices.sort((a, b) => a.date.localeCompare(b.date));
    }
    // 문제 있는 것부터, 같은 상태끼리는 발행 안 된(계산서가 모자란) 곳 먼저, 그다음 차이가 큰 순
    return list.sort(
      (a, b) =>
        STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status) ||
        Number(b.paid > b.invoiced) - Number(a.paid > a.invoiced) ||
        Math.abs(b.paid - b.invoiced) - Math.abs(a.paid - a.invoiced) ||
        Math.max(b.paid, b.invoiced) - Math.max(a.paid, a.invoiced),
    );
  };

  const byMonth: Record<string, VendorCheck[]> = { [ALL_MONTHS]: build(ALL_MONTHS) };
  for (const month of months) byMonth[month] = build(month);
  const years = [...new Set(months.map((m) => m.slice(0, 4)))];
  const byYear: Record<string, VendorCheck[]> = { [ALL_MONTHS]: byMonth[ALL_MONTHS] };
  for (const year of years) byYear[year] = build(year);

  return { months, byMonth, years, byYear, unknown: groupPayees(unknownPayments), ignored: groupPayees(ignoredPayments) };
}

/** 기간 이름 — "2026년" / "2026년 11월" / "전체 기간" */
export function formatPeriod(key: string) {
  if (key === ALL_MONTHS) return "전체 기간";
  return key.length === 4 ? `${key}년` : formatMonth(key);
}

export type UnissuedSummary = {
  /** 발행 안 된 금액 합계 (보낸 돈 > 계산서, 기한 지남) */
  unissued: number;
  unissuedVendors: number;
  /** 아직 기한 전이라 기다리는 금액 */
  waiting: number;
  /** 계산서가 보낸 돈보다 많은 금액 합계 */
  over: number;
  overVendors: number;
};

/** 한 기간(보통 1년) 업체 결과 → 발행 안 된 금액 합계. 종이로 받음은 뺌 */
export function summarizeUnissued(vendors: VendorCheck[]): UnissuedSummary {
  const summary: UnissuedSummary = { unissued: 0, unissuedVendors: 0, waiting: 0, over: 0, overVendors: 0 };
  for (const vendor of vendors) {
    const gap = vendor.paid - vendor.invoiced;
    if (vendor.status === "paper") continue;
    if (gap > 0 && vendor.status === "waiting") summary.waiting += gap;
    else if (gap > 0) {
      summary.unissued += gap;
      summary.unissuedVendors++;
    } else if (gap < 0) {
      summary.over += -gap;
      summary.overVendors++;
    }
  }
  return summary;
}

/** 업체 카드의 달별 표 — 어느 달에 계산서가 빠졌는지 찾기 (출금은 맞춘 달 기준) */
export function monthlyBreakdown(vendor: VendorCheck): { month: string; paid: number; invoiced: number }[] {
  const map = new Map<string, { month: string; paid: number; invoiced: number }>();
  const row = (month: string) => map.get(month) ?? map.set(month, { month, paid: 0, invoiced: 0 }).get(month)!;
  for (const payment of vendor.payments) row(payment.forMonth).paid += payment.amount;
  for (const invoice of vendor.invoices) row(monthOf(invoice.date)).invoiced += invoice.total;
  return [...map.values()].sort((a, b) => a.month.localeCompare(b.month));
}

/**
 * 업체에 보낼 요청 문구 (카톡·문자에 붙여넣기) — 계산서 없음 / 금액 다름일 때만.
 * 우리 가게 상호·사업자번호와 그 달 보낸 날짜·금액을 함께 적음.
 */
export function buildInvoiceRequestText(vendor: VendorCheck, month: string): string | null {
  if (!needsAction(vendor.status)) return null;
  const won = (n: number) => `${n.toLocaleString("ko-KR")}원`;
  const period = month === ALL_MONTHS ? "거래분" : month.length === 4 ? `${month}년 거래분` : `${Number(month.slice(5))}월 거래분`;
  const sent = vendor.payments.map((p) => `${formatShortDate(p.date)} ${won(p.amount)}`).join(", ");
  const head = `안녕하세요, ${businessInfo.tradeName}(사업자등록번호 ${businessInfo.businessNumber})입니다.`;
  if (vendor.status === "missing") {
    return [
      head,
      `${period} 계산서가 홈택스에서 아직 확인되지 않아 발행 부탁드립니다.`,
      `보낸 금액: ${sent} (합계 ${won(vendor.paid)})`,
      "감사합니다.",
    ].join("\n");
  }
  const invoiced = vendor.invoices.map((i) => `${formatShortDate(i.date)} ${won(i.total)}`).join(", ");
  return [
    head,
    `${period} 보낸 금액과 계산서 금액이 달라 확인 부탁드립니다.`,
    `보낸 금액: ${sent || "없음"} (합계 ${won(vendor.paid)})`,
    `계산서: ${invoiced} (합계 ${won(vendor.invoiced)})`,
    vendor.invoiced < vendor.paid
      ? `${won(vendor.paid - vendor.invoiced)}만큼 계산서 추가 발행 부탁드립니다.`
      : "계산서 금액이 더 많은데 맞는지 확인 부탁드립니다.",
    "감사합니다.",
  ].join("\n");
}

/** 매달 이날(한국 날짜) 저녁 텔레그램으로 "지난달 매입 계산서 확인" 알림 — 발행 기한(10일) 다음 날 */
export const PURCHASE_CHECK_REMINDER_DAY = 11;

/** 오늘이 알림 날이면 텔레그램 문구, 아니면 null. today = 한국 날짜 YYYY-MM-DD */
export function buildPurchaseCheckReminder(today: string, pageUrl: string | null): string | null {
  if (Number(today.slice(8, 10)) !== PURCHASE_CHECK_REMINDER_DAY) return null;
  const lastMonth = addMonths(monthOf(today), -1);
  return [
    `📥 ${formatMonth(lastMonth)} 매입 계산서 확인할 때예요`,
    `계산서 발행 기한(${formatShortDate(invoiceDeadline(lastMonth))})이 지났어요.`,
    "① 홈택스 → 전자(세금)계산서 → 목록조회 → 매입 (계산서·세금계산서 둘 다) 엑셀",
    "② 인터넷뱅킹 → 사업자 통장 거래내역 엑셀",
    "③ 관리자 '매입 계산서 확인'에 올리면 빠진 계산서를 알려 줘요.",
    ...(pageUrl ? [pageUrl] : []),
  ].join("\n");
}

/** 저장된 규칙 파일이 이상해도 화면이 깨지지 않게 */
export function sanitizePurchaseRules(value: unknown): PurchaseRules {
  const rules: PurchaseRules = { payees: {}, paper: {}, shift: {} };
  if (!value || typeof value !== "object") return rules;
  const { payees, paper, shift } = value as { payees?: unknown; paper?: unknown; shift?: unknown };
  if (payees && typeof payees === "object") {
    for (const [key, rule] of Object.entries(payees as Record<string, unknown>)) {
      if (!rule || typeof rule !== "object") continue;
      const r = rule as { kind?: unknown; bizNo?: unknown; name?: unknown };
      if (r.kind === "ignore") rules.payees[key] = { kind: "ignore" };
      else if (r.kind === "vendor") {
        const bizNo = typeof r.bizNo === "string" && /^\d{10}$/.test(r.bizNo) ? r.bizNo : null;
        rules.payees[key] = { kind: "vendor", bizNo, name: typeof r.name === "string" ? r.name.slice(0, 100) : "" };
      }
    }
  }
  if (paper && typeof paper === "object") {
    for (const [key, on] of Object.entries(paper as Record<string, unknown>)) if (on === true) rules.paper[key] = true;
  }
  if (shift && typeof shift === "object") {
    for (const [key, on] of Object.entries(shift as Record<string, unknown>)) if (on === true) rules.shift[key] = true;
  }
  return rules;
}
