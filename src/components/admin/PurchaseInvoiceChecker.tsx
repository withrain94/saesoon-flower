"use client";

import { useMemo, useState, useTransition } from "react";
import PurchaseVendorCard from "@/components/admin/PurchaseVendorCard";
import { ko } from "@/i18n/ko";
import {
  ALL_MONTHS,
  buildPurchaseCheck,
  checkStatusLabels,
  formatBizNo,
  formatPeriod,
  summarizeUnissued,
  listSuppliers,
  needsAction,
  parseBankTable,
  parseInvoiceTable,
  type CheckStatus,
  type PayeeRule,
  type PurchaseRules,
  type UnknownPayee,
} from "@/lib/purchaseInvoices";
import { readBankPdf } from "@/components/admin/readPdfTable";
import { readSpreadsheetBytes, parseDelimitedText, UnreadableFileError, type Table } from "@/lib/spreadsheetRead";
import { savePaperReceived, savePayeeRule, saveVendorShift, type PurchaseRulesResult } from "@/server/actions/purchaseInvoices";

type Source = { id: number; name: string; kind: "invoice" | "bank"; table: Table; nameCol?: number };

let nextId = 1;

const price = (n: number) => ko.format.price(n);

const buttonClass =
  "shrink-0 rounded-lg border border-field bg-white px-3 py-1.5 text-[13px] font-semibold text-brand-dark transition hover:border-brand disabled:opacity-50";

/** 표 하나가 홈택스 계산서인지 통장인지 알아봄 */
function classify(name: string, table: Table): Source | string {
  const invoice = parseInvoiceTable(table);
  if (invoice) {
    if (invoice.invoices.length === 0 && invoice.skippedOwn > 0) {
      return `${name}: 매출(우리 가게가 발급한) 계산서 목록이에요. 홈택스에서 "매입"을 골라 다시 내려받아 주세요.`;
    }
    return { id: nextId++, name, kind: "invoice", table };
  }
  if (parseBankTable(table)) return { id: nextId++, name, kind: "bank", table };
  return `${name}: 홈택스 계산서 표도, 통장 거래내역 표도 아닌 것 같아요. 맨 윗줄(작성일자·합계금액 / 거래일시·출금 같은 칸 이름)까지 함께 넣어 주세요.`;
}

/** 매입 계산서 확인 — 파일·붙여넣기로 자료 넣기 → 달별 업체 결과 (자료는 이 화면에만, 짝지은 규칙만 저장) */
export default function PurchaseInvoiceChecker({ initialRules, today }: { initialRules: PurchaseRules; today: string }) {
  const [sources, setSources] = useState<Source[]>([]);
  const [problems, setProblems] = useState<string[]>([]);
  const [pasteText, setPasteText] = useState("");
  const [rules, setRules] = useState(initialRules);
  const [month, setMonth] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const addTables = (items: { name: string; table: Table }[], errors: string[] = []) => {
    const added: Source[] = [];
    for (const { name, table } of items) {
      const result = classify(name, table);
      if (typeof result === "string") errors.push(result);
      else added.push(result);
    }
    setSources((current) => [...current, ...added]);
    setProblems(errors);
    setMonth(null);
  };

  const onFiles = async (files: FileList | null) => {
    if (!files) return;
    const items: { name: string; table: Table }[] = [];
    const errors: string[] = [];
    for (const file of Array.from(files)) {
      try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        const isPdf = bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46; // "%PDF"
        items.push({ name: file.name, table: isPdf ? await readBankPdf(bytes) : readSpreadsheetBytes(bytes) });
      } catch (error) {
        errors.push(`${file.name}: ${error instanceof UnreadableFileError ? error.message : "파일을 읽지 못했어요."}`);
      }
    }
    addTables(items, errors);
  };

  const onPaste = () => {
    if (!pasteText.trim()) return;
    addTables([{ name: `붙여넣은 표 ${nextId}`, table: parseDelimitedText(pasteText) }]);
    setPasteText("");
  };

  const { invoices, payments, skippedOwn } = useMemo(() => {
    const invoices = [];
    const payments = [];
    let skippedOwn = 0;
    for (const source of sources) {
      if (source.kind === "invoice") {
        const result = parseInvoiceTable(source.table);
        if (result) {
          invoices.push(...result.invoices);
          skippedOwn += result.skippedOwn;
        }
      } else {
        const result = parseBankTable(source.table, source.nameCol);
        if (result) payments.push(...result.payments);
      }
    }
    return { invoices, payments, skippedOwn };
  }, [sources]);

  const check = useMemo(() => buildPurchaseCheck(invoices, payments, rules, today), [invoices, payments, rules, today]);
  const suppliers = useMemo(() => listSuppliers(invoices), [invoices]);
  const hasInvoices = sources.some((s) => s.kind === "invoice");
  const hasBank = sources.some((s) => s.kind === "bank");
  const activeMonth = month && (month === ALL_MONTHS || check.years.includes(month)) ? month : (check.years[0] ?? ALL_MONTHS);
  const vendors = check.byYear[activeMonth] ?? [];
  const summary = summarizeUnissued(vendors);

  const save = (action: () => Promise<PurchaseRulesResult>) =>
    startTransition(async () => {
      const result = await action();
      if (result.error === null) {
        setRules(result.rules);
        setSaveError(null);
      } else setSaveError(result.error);
    });
  const setRule = (payee: string, rule: PayeeRule | null) => save(() => savePayeeRule(payee, rule));
  const setPaper = (vendorKey: string, on: boolean) => save(() => savePaperReceived(activeMonth, vendorKey, on));
  const setShift = (vendorKey: string, on: boolean) => save(() => saveVendorShift(vendorKey, on));

  const counts = vendors.reduce<Partial<Record<CheckStatus, number>>>((acc, v) => ({ ...acc, [v.status]: (acc[v.status] ?? 0) + 1 }), {});

  return (
    <div className="mt-3 space-y-3">
      {/* 1. 자료 넣기 */}
      <section className="rounded-xl bg-white px-3.5 py-3">
        <h2 className="text-[15px] font-bold text-ink">1. 자료 넣기</h2>
        <ol className="mt-1.5 list-decimal space-y-0.5 pl-5 text-[12.5px] text-body">
          <li>
            <b>홈택스</b> → 전자(세금)계산서 → 목록조회 → <b>매입</b> → 기간 고르고 조회 → 엑셀 내려받기.{" "}
            <b>계산서(면세, 꽃)</b>와 <b>세금계산서(과세, 자재 등)</b> 두 가지 다
          </li>
          <li>
            <b>인터넷뱅킹</b> → 사업자 통장 거래내역 → 같은 기간 → 엑셀 내려받기 (농협은 거래내역 <b>PDF</b>도 돼요)
          </li>
          <li>파일을 아래에 한꺼번에 올리세요. 어느 파일이 계산서이고 어느 파일이 통장인지는 알아서 구분해요.</li>
        </ol>
        <label className="mt-2.5 flex cursor-pointer items-center justify-center rounded-xl border-2 border-dashed border-field px-3 py-4 text-[14px] font-semibold text-brand-dark transition hover:border-brand">
          📂 파일 올리기 (여러 개 가능 · .xlsx .xls .csv · 통장 .pdf)
          <input
            type="file"
            multiple
            accept=".xlsx,.xls,.csv,.txt,.html,.pdf"
            className="sr-only"
            onChange={(event) => {
              void onFiles(event.target.files);
              event.target.value = "";
            }}
          />
        </label>
        <details className="mt-2 text-[12.5px] text-body">
          <summary className="cursor-pointer font-semibold text-sub">파일이 안 올라가면: 엑셀에서 복사해 붙여넣기</summary>
          <p className="mt-1 text-sub">엑셀에서 표 전체(맨 윗줄 칸 이름 포함)를 선택해 복사(Ctrl+C) → 아래 칸에 붙여넣기(Ctrl+V)</p>
          <textarea
            value={pasteText}
            onChange={(event) => setPasteText(event.target.value)}
            rows={4}
            className="mt-1 w-full rounded-lg border border-field bg-white px-2 py-1.5 text-[12.5px] text-ink focus:border-brand focus:outline-none"
            placeholder="여기에 붙여넣기"
          />
          <button type="button" onClick={onPaste} className={`${buttonClass} mt-1`}>
            붙여넣은 표 읽기
          </button>
        </details>

        {problems.length > 0 && (
          <ul className="mt-2 space-y-1 text-[12.5px] text-danger">
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        )}

        {sources.length > 0 && (
          <ul className="mt-2.5 space-y-1.5">
            {sources.map((source) => (
              <SourceRow
                key={source.id}
                source={source}
                onRemove={() => setSources((current) => current.filter((s) => s.id !== source.id))}
                onNameCol={(nameCol) =>
                  setSources((current) => current.map((s) => (s.id === source.id ? { ...s, nameCol } : s)))
                }
              />
            ))}
          </ul>
        )}
        {skippedOwn > 0 && (
          <p className="mt-1.5 text-[12px] text-sub">우리 가게가 공급자인 줄(매출) {skippedOwn}개는 뺐어요.</p>
        )}
        {sources.length > 0 && (!hasInvoices || !hasBank) && (
          <p className="mt-2 text-[12.5px] font-semibold text-danger">
            {hasInvoices ? "통장 거래내역도 올려 주세요." : "홈택스 매입 계산서도 올려 주세요."}
          </p>
        )}
        <p className="mt-2 text-[11.5px] text-faint">
          올린 자료는 이 화면에서만 맞춰 보고 어디에도 저장하지 않아요(새로고침하면 사라짐). 저장되는 건 &quot;통장 이름 ↔ 업체&quot; 짝과 종이 계산서 표시뿐이에요.
        </p>
      </section>

      {saveError && <p className="rounded-xl bg-white px-3 py-2 text-[13px] text-danger">{saveError}</p>}

      {/* 2. 누구인지 정하기 */}
      {hasBank && check.unknown.length > 0 && (
        <section className="rounded-xl bg-white px-3.5 py-3 ring-1 ring-brand/50">
          <h2 className="text-[15px] font-bold text-ink">2. 통장 이름 정하기 ({check.unknown.length})</h2>
          <p className="mt-0.5 text-[12.5px] text-sub">
            홈택스 업체와 자동으로 짝짓지 못한 출금이에요. 한 번 정해 두면 다음부터는 자동으로 맞춰요.
          </p>
          <ul className="mt-2 divide-y divide-line">
            {check.unknown.map((payee) => (
              <UnknownPayeeRow key={payee.payee} payee={payee} suppliers={suppliers} disabled={pending} onRule={setRule} />
            ))}
          </ul>
        </section>
      )}

      {/* 3. 결과 */}
      {hasInvoices && hasBank && (
        <section>
          <h2 className="px-1 text-[15px] font-bold text-ink">3. 업체별 결과</h2>
          <nav aria-label="해 선택" className="-mx-4 mt-2 overflow-x-auto px-4">
            <ul className="flex gap-1.5 whitespace-nowrap">
              {[...check.years, ALL_MONTHS].map((key) => {
                const problemCount = (check.byYear[key] ?? []).filter((v) => needsAction(v.status)).length;
                const selected = key === activeMonth;
                return (
                  <li key={key}>
                    <button
                      type="button"
                      onClick={() => setMonth(key)}
                      aria-pressed={selected}
                      className={`inline-flex items-center gap-1 rounded-full border px-3 py-1.5 text-[13px] font-semibold transition ${
                        selected ? "border-brand bg-brand text-white" : "border-field bg-white text-body hover:border-brand"
                      }`}
                    >
                      {formatPeriod(key)}
                      {problemCount > 0 && <span className={selected ? "text-white/80" : "text-danger"}>확인 {problemCount}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
          <div className={`mt-2 rounded-xl bg-white px-3.5 py-3 ring-1 ${summary.unissued > 0 ? "ring-danger/50" : "ring-line"}`}>
            <p className="text-[13px] text-sub">{formatPeriod(activeMonth)} 발행 안 된 금액 (보낸 돈 − 계산서, 업체별 1년 합계)</p>
            <p className={`text-[22px] font-bold ${summary.unissued > 0 ? "text-danger" : "text-ink"}`}>
              {price(summary.unissued)}
              {summary.unissuedVendors > 0 && <span className="ml-1.5 text-[14px] font-semibold">업체 {summary.unissuedVendors}곳</span>}
            </p>
            {summary.waiting > 0 && (
              <p className="text-[12.5px] text-body">⏳ 아직 발행 기한 전: {price(summary.waiting)} (기한 지나면 위 금액에 더해져요)</p>
            )}
            {summary.over > 0 && (
              <p className="text-[12.5px] text-body">
                ❔ 계산서가 보낸 돈보다 많은 곳 {summary.overVendors}곳 · {price(summary.over)} (카드·현금으로 냈거나 다른 해에 보낸 돈)
              </p>
            )}
            <p className="mt-1 text-[12px] text-sub">
              {(Object.keys(checkStatusLabels) as CheckStatus[])
                .filter((status) => counts[status])
                .map((status) => `${checkStatusLabels[status]} ${counts[status]}곳`)
                .join(" · ") || "이 기간에는 맞춰 볼 업체가 없어요."}
            </p>
          </div>
          <p className="mt-1 px-1 text-[12px] text-sub">
            달마다 맞출 필요 없이 1년 합계만 봐요. 어느 달에 빠졌는지는 업체 카드의 &quot;달별&quot;에서 볼 수 있어요.
            {activeMonth === ALL_MONTHS && " (전체 기간 = 올린 자료 전부)"}
          </p>
          <ul className="mt-2 space-y-2">
            {vendors.map((vendor) => (
              <PurchaseVendorCard
                key={vendor.key}
                vendor={vendor}
                month={activeMonth}
                rules={rules}
                disabled={pending}
                onRule={setRule}
                onPaper={setPaper}
                onShift={setShift}
              />
            ))}
          </ul>
        </section>
      )}

      {check.ignored.length > 0 && (
        <details className="rounded-xl bg-white px-3.5 py-3 text-[13px]">
          <summary className="cursor-pointer font-semibold text-sub">계산서 필요 없음으로 정한 출금 ({check.ignored.length})</summary>
          <ul className="mt-2 divide-y divide-line">
            {check.ignored.map((payee) => (
              <li key={payee.payee} className="flex items-center justify-between gap-2 py-1.5">
                <span className="text-body">
                  {payee.payee} · {payee.payments.length}번 · {price(payee.total)}
                </span>
                <button type="button" disabled={pending} onClick={() => setRule(payee.payee, null)} className={buttonClass}>
                  되돌리기
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

function SourceRow({ source, onRemove, onNameCol }: { source: Source; onRemove: () => void; onNameCol: (col: number) => void }) {
  const bank = source.kind === "bank" ? parseBankTable(source.table, source.nameCol) : null;
  const invoice = source.kind === "invoice" ? parseInvoiceTable(source.table) : null;
  const dates = (bank?.payments ?? invoice?.invoices ?? []).map((item) => item.date).sort();
  const period = dates.length > 0 ? `${dates[0]} ~ ${dates[dates.length - 1]}` : "기간 없음";
  return (
    <li className="rounded-lg bg-soft px-2.5 py-2 text-[12.5px]">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate text-body">
          {source.kind === "invoice" ? "🧾 계산서" : "🏦 통장"} · <span className="text-ink">{source.name}</span>
        </span>
        <button type="button" onClick={onRemove} className="shrink-0 text-[12px] font-semibold text-sub hover:text-danger">
          빼기 ✕
        </button>
      </div>
      <p className="mt-0.5 text-sub">
        {invoice && `계산서 ${invoice.invoices.length}장 · 업체 ${new Set(invoice.invoices.map((i) => i.bizNo)).size}곳 · `}
        {bank && `출금 ${bank.payments.length}건 · `}
        {period}
      </p>
      {bank && bank.layout.header.length > 0 && (
        <label className="mt-1 flex flex-wrap items-center gap-1.5 text-sub">
          받는 분 이름 칸:
          <select
            value={source.nameCol ?? -1}
            onChange={(event) => onNameCol(Number(event.target.value))}
            className="rounded border border-field bg-white px-1.5 py-0.5 text-[12.5px] text-ink"
          >
            <option value={-1}>자동 ({bank.layout.nameCols.map((i) => bank.layout.header[i]).join(" → ") || "없음"})</option>
            {bank.layout.header.map((cell, i) =>
              cell ? (
                <option key={i} value={i}>
                  {cell}
                </option>
              ) : null,
            )}
          </select>
        </label>
      )}
    </li>
  );
}

function UnknownPayeeRow({
  payee,
  suppliers,
  disabled,
  onRule,
}: {
  payee: UnknownPayee;
  suppliers: ReturnType<typeof listSuppliers>;
  disabled: boolean;
  onRule: (payee: string, rule: PayeeRule) => void;
}) {
  return (
    <li className="py-2">
      <p className="text-[13.5px] text-ink">
        <b>{payee.payee}</b> <span className="text-sub">· {payee.payments.length}번 · {price(payee.total)}</span>
      </p>
      <p className="text-[12px] text-sub">{payee.payments.map((p) => `${p.date.slice(5).replace("-", "/")} ${price(p.amount)}`).join(", ")}</p>
      <select
        defaultValue=""
        disabled={disabled}
        onChange={(event) => {
          const value = event.target.value;
          if (value === "ignore") onRule(payee.payee, { kind: "ignore" });
          else if (value === "vendor") onRule(payee.payee, { kind: "vendor", bizNo: null, name: payee.payee });
          else if (value) {
            const supplier = suppliers.find((s) => s.bizNo === value);
            onRule(payee.payee, { kind: "vendor", bizNo: value, name: supplier?.name ?? payee.payee });
          }
        }}
        className="mt-1 w-full rounded-lg border border-field bg-white px-2 py-1.5 text-[13px] text-ink"
      >
        <option value="">이 출금은 누구에게 보낸 건가요?</option>
        {suppliers.length > 0 && (
          <optgroup label="홈택스에 계산서가 있는 업체">
            {suppliers.map((supplier) => (
              <option key={supplier.bizNo} value={supplier.bizNo}>
                {supplier.name}
                {supplier.ceoName ? ` (${supplier.ceoName})` : ""} · {formatBizNo(supplier.bizNo)}
              </option>
            ))}
          </optgroup>
        )}
        <optgroup label="그 밖에">
          <option value="vendor">계산서를 받아야 하는 업체인데 홈택스에 없음</option>
          <option value="ignore">계산서 필요 없음 (월세·급여·카드값·세금·개인 이체 등)</option>
        </optgroup>
      </select>
    </li>
  );
}
