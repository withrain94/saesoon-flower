"use client";

import { useState } from "react";
import { ko } from "@/i18n/ko";
import {
  ALL_MONTHS,
  buildInvoiceRequestText,
  checkStatusHints,
  checkStatusLabels,
  formatBizNo,
  formatMonth,
  formatShortDate,
  monthlyBreakdown,
  monthOf,
  needsAction,
  payeeKey,
  type PayeeRule,
  type PurchaseRules,
  type VendorCheck,
} from "@/lib/purchaseInvoices";

const price = (n: number) => ko.format.price(n);
const shortDate = (date: string) => date.slice(5).replace("-", "/");

const smallButton =
  "rounded-md border border-field bg-white px-2 py-0.5 text-[12px] font-semibold text-brand-dark transition hover:border-brand disabled:opacity-50";

/** 매입 계산서 확인 — 업체 한 곳의 1년(또는 전체 기간) 결과 + 달별 표 */
export default function PurchaseVendorCard({
  vendor,
  month,
  rules,
  disabled,
  onRule,
  onPaper,
  onShift,
}: {
  vendor: VendorCheck;
  month: string;
  rules: PurchaseRules;
  disabled: boolean;
  onRule: (payee: string, rule: PayeeRule | null) => void;
  onPaper: (vendorKey: string, on: boolean) => void;
  onShift: (vendorKey: string, on: boolean) => void;
}) {
  const problem = needsAction(vendor.status);
  const gap = vendor.paid - vendor.invoiced;
  const requestText = buildInvoiceRequestText(vendor, month);
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    if (!requestText) return;
    try {
      await navigator.clipboard.writeText(requestText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  return (
    <li className={`rounded-xl bg-white px-3.5 py-3 ring-1 ${problem ? "ring-danger/50" : "ring-line"}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[14px] font-bold text-ink">
          {vendor.name}
          {vendor.bizNo && <span className="ml-1 text-[12px] font-semibold text-sub">{formatBizNo(vendor.bizNo)}</span>}
        </p>
        <span className={`text-[13px] font-bold ${problem ? "text-danger" : "text-body"}`}>{checkStatusLabels[vendor.status]}</span>
      </div>
      <dl className="mt-1.5 grid grid-cols-[6.5rem_1fr] gap-y-0.5 text-[13px]">
        <dt className="text-sub">보낸 돈 (통장)</dt>
        <dd className="font-semibold text-ink">{price(vendor.paid)}</dd>
        <dt className="text-sub">계산서 합계</dt>
        <dd className="font-semibold text-ink">{price(vendor.invoiced)}</dd>
        {vendor.status === "waiting" && vendor.deadline && (
          <>
            <dt className="text-sub">발행 기한</dt>
            <dd className="font-semibold text-body">{formatShortDate(vendor.deadline)}까지</dd>
          </>
        )}
        {problem && gap > 0 && (
          <>
            <dt className="text-sub">발행 안 된 금액</dt>
            <dd className="font-bold text-danger">{price(gap)}</dd>
          </>
        )}
        {vendor.status === "diff" && gap < 0 && (
          <>
            <dt className="text-sub">차이</dt>
            <dd className="font-bold text-danger">계산서가 {price(-gap)} 많아요</dd>
          </>
        )}
      </dl>
      <p className="mt-1 text-[12px] text-sub">{checkStatusHints[vendor.status]}</p>

      {month !== ALL_MONTHS &&
        (vendor.status === "missing" || vendor.status === "paper" || (vendor.status === "waiting" && vendor.invoiced === 0)) && (
        <label className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-body">
          <input
            type="checkbox"
            checked={vendor.status === "paper"}
            disabled={disabled}
            onChange={(event) => onPaper(vendor.key, event.target.checked)}
          />
          {month.length === 4 ? `${month}년` : "이 달"} 계산서는 종이로 받았어요
        </label>
      )}

      {vendor.payees.length > 0 && (
        <ul className="mt-1.5 flex flex-wrap gap-1.5 text-[12px]">
          {vendor.payees.map(({ payee, auto }) => {
            const saved = rules.payees[payeeKey(payee)];
            return (
              <li key={payee} className="flex items-center gap-1 rounded-md bg-soft px-1.5 py-0.5 text-body">
                🏦 {payee}
                {auto && !saved ? (
                  <>
                    <span className="text-sub">(자동 짝)</span>
                    {vendor.bizNo && (
                      <button
                        type="button"
                        disabled={disabled}
                        onClick={() => onRule(payee, { kind: "vendor", bizNo: vendor.bizNo, name: vendor.name })}
                        className={smallButton}
                      >
                        맞아요
                      </button>
                    )}
                    <button type="button" disabled={disabled} onClick={() => onRule(payee, { kind: "ignore" })} className={smallButton}>
                      이 업체 아님(계산서 필요 없음)
                    </button>
                  </>
                ) : (
                  saved && (
                    <button type="button" disabled={disabled} onClick={() => onRule(payee, null)} className={smallButton}>
                      짝 풀기
                    </button>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}

      {requestText && (
        <div className="mt-2 rounded-lg bg-soft px-2.5 py-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12.5px] font-semibold text-body">업체에 보낼 요청 문구</p>
            <button type="button" onClick={() => void copy()} className={smallButton}>
              {copied ? "복사했어요 ✓" : "📋 복사"}
            </button>
          </div>
          <p className="mt-1 whitespace-pre-line text-[12px] text-sub">{requestText}</p>
        </div>
      )}

      {vendor.payments.length > 0 && (
        <label className="mt-1.5 flex items-center gap-1.5 text-[12.5px] text-body">
          <input type="checkbox" checked={vendor.shifted} disabled={disabled} onChange={(event) => onShift(vendor.key, event.target.checked)} />
          이 업체는 다음 달에 결제해요 (보낸 돈을 앞 달 계산서와 맞춤)
        </label>
      )}

      <details className="mt-1.5 text-[12.5px]">
        <summary className="cursor-pointer font-semibold text-sub">
          자세히 — 달별 · 출금 {vendor.payments.length}건 · 계산서 {vendor.invoices.length}장
        </summary>
        <table className="mt-1 w-full text-left text-[12.5px]">
          <thead className="text-sub">
            <tr>
              <th className="py-0.5 font-semibold">달</th>
              <th className="py-0.5 text-right font-semibold">보낸 돈</th>
              <th className="py-0.5 text-right font-semibold">계산서</th>
              <th className="py-0.5 text-right font-semibold">차이</th>
            </tr>
          </thead>
          <tbody>
            {monthlyBreakdown(vendor).map((row) => {
              const diff = row.paid - row.invoiced;
              return (
                <tr key={row.month} className="border-t border-line">
                  <td className="py-0.5 text-body">{formatMonth(row.month)}</td>
                  <td className="py-0.5 text-right text-body">{row.paid ? price(row.paid) : "-"}</td>
                  <td className="py-0.5 text-right text-body">{row.invoiced ? price(row.invoiced) : "-"}</td>
                  <td className={`py-0.5 text-right ${diff > 0 ? "font-semibold text-danger" : "text-sub"}`}>
                    {diff === 0 ? "✓" : diff > 0 ? `${price(diff)} 부족` : `${price(-diff)} 많음`}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <p className="mt-0.5 text-[11.5px] text-faint">달마다 차이가 있어도 1년 합계가 맞으면 괜찮아요.</p>
        <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
          <ul className="space-y-0.5">
            <li className="font-semibold text-body">🏦 통장 출금</li>
            {vendor.payments.length === 0 && <li className="text-faint">없음</li>}
            {vendor.payments.map((payment) => (
              <li key={payment.id} className="text-body">
                {shortDate(payment.date)} · {price(payment.amount)} <span className="text-sub">({payment.payee})</span>
                {payment.forMonth !== monthOf(payment.date) && (
                  <span className="text-sub"> · {Number(payment.forMonth.slice(5))}월 계산서와 맞춤</span>
                )}
              </li>
            ))}
          </ul>
          <ul className="space-y-0.5">
            <li className="font-semibold text-body">🧾 계산서</li>
            {vendor.invoices.length === 0 && <li className="text-faint">없음</li>}
            {vendor.invoices.map((invoice) => (
              <li key={invoice.id} className="text-body">
                {shortDate(invoice.date)} · {price(invoice.total)}
                {invoice.item && <span className="text-sub"> ({invoice.item})</span>}
              </li>
            ))}
          </ul>
        </div>
      </details>
    </li>
  );
}
