"use server";

import { payeeKey, sanitizePurchaseRules, type PayeeRule, type PurchaseRules } from "@/lib/purchaseInvoices";
import { requireAdmin } from "../auth";
import { readPurchaseRules, writePurchaseRules } from "../purchaseRules";

export type PurchaseRulesResult = { error: string; rules?: undefined } | { error: null; rules: PurchaseRules };

const SAVE_ERROR = "저장하지 못했어요. 잠시 후 다시 눌러 주세요.";

async function update(change: (rules: PurchaseRules) => void): Promise<PurchaseRulesResult> {
  try {
    const rules = await readPurchaseRules();
    change(rules);
    const clean = sanitizePurchaseRules(rules);
    await writePurchaseRules(clean);
    return { error: null, rules: clean };
  } catch {
    return { error: SAVE_ERROR };
  }
}

/** 통장 이름 하나를 업체에 짝짓기 / 계산서 필요 없음으로 / 정한 것 지우기(null) */
export async function savePayeeRule(payee: string, rule: PayeeRule | null): Promise<PurchaseRulesResult> {
  await requireAdmin();
  const key = payeeKey(payee).slice(0, 100);
  if (!key) return { error: "잘못된 요청이에요." };
  return update((rules) => {
    if (rule) rules.payees[key] = rule;
    else delete rules.payees[key];
  });
}

/** 다음 달에 결제하는 업체로 정하기 / 풀기 — 보낸 돈을 앞 달 계산서와 맞춤 */
export async function saveVendorShift(vendorKey: string, on: boolean): Promise<PurchaseRulesResult> {
  await requireAdmin();
  if (!vendorKey || vendorKey.length > 120) return { error: "잘못된 요청이에요." };
  return update((rules) => {
    if (on) rules.shift[vendorKey] = true;
    else delete rules.shift[vendorKey];
  });
}

/** 그 해(또는 예전 달 단위) 그 업체를 "종이 계산서로 받음"으로 표시 / 풀기 */
export async function savePaperReceived(month: string, vendorKey: string, on: boolean): Promise<PurchaseRulesResult> {
  await requireAdmin();
  if (!/^\d{4}(-\d{2})?$/.test(month) || !vendorKey || vendorKey.length > 120) return { error: "잘못된 요청이에요." };
  const key = `${month}|${vendorKey}`;
  return update((rules) => {
    if (on) rules.paper[key] = true;
    else delete rules.paper[key];
  });
}
