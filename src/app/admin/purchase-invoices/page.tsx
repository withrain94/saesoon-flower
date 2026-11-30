import Link from "next/link";
import AdminHeader from "@/components/admin/AdminHeader";
import PurchaseInvoiceChecker from "@/components/admin/PurchaseInvoiceChecker";
import { emptyPurchaseRules } from "@/lib/purchaseInvoices";
import { toNowInTimeZone } from "@/lib/time";
import { requireAdmin } from "@/server/auth";
import { readPurchaseRules } from "@/server/purchaseRules";

/** 매입 계산서 확인 — 업체에 보낸 돈(통장) ↔ 홈택스 매입 계산서 맞춰 보기 (매장 전용, 2026-11-30 사용자 요청) */
export default async function PurchaseInvoicesPage() {
  const email = await requireAdmin();
  const rules = await readPurchaseRules().catch(() => emptyPurchaseRules);
  // 발행 기한(다음 달 10일) 비교용 오늘 한국 날짜
  const today = toNowInTimeZone(new Date()).dateKey;

  return (
    <>
      <AdminHeader email={email} />
      <main className="mx-auto max-w-3xl px-4 py-4">
        <div className="flex items-center justify-between gap-2">
          <h1 className="text-[18px] font-extrabold text-ink">📥 매입 계산서 확인</h1>
          <Link href="/admin" className="text-[13px] font-semibold text-brand-dark">
            ‹ 예약 목록
          </Link>
        </div>
        <p className="mt-1 text-[12.5px] text-sub">
          업체(꽃 도매·자재 등)에 계좌이체로 보낸 돈과 홈택스에 들어온 매입 계산서를 달마다 맞춰 봐요. 계산서가 빠졌거나 금액이 다른 업체를
          빨간색으로 알려 줘요.
        </p>
        <PurchaseInvoiceChecker initialRules={rules} today={today} />
      </main>
    </>
  );
}
