import { buildNtsCashReceiptRows, cashReceiptMonthOf, parseCashReceiptBasis } from "@/lib/cashReceipts";
import { requireAdmin } from "@/server/auth";
import { buildNtsCashReceiptXlsx } from "@/server/cashReceiptXlsx";
import { listCashReceiptReservations } from "@/server/reservations";

/**
 * 현금영수증 국세청 일괄발급 엑셀 내려받기 — 현금영수증 화면에서 고른 기준(접수일/예약일)·달의 발급 대기 예약만.
 * 로그인한 관리자만 (아니면 로그인 화면으로)
 */
export async function GET(request: Request) {
  await requireAdmin();

  const params = new URL(request.url).searchParams;
  const basis = parseCashReceiptBasis(params.get("basis"));
  const month = params.get("month") ?? "";
  if (!/^\d{4}-\d{2}$/.test(month)) return new Response("달을 골라 주세요", { status: 400 });

  const reservations = (await listCashReceiptReservations()).filter(
    (reservation) => cashReceiptMonthOf(reservation, basis) === month,
  );
  const file = await buildNtsCashReceiptXlsx(buildNtsCashReceiptRows(reservations));
  // 한글 파일 이름은 브라우저마다 깨질 수 있어 영어로
  const fileName = `saesoon-cash-receipts-${month}-${basis === "date" ? "by-date" : "by-received"}.xlsx`;

  return new Response(file as BodyInit, {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${fileName}"`,
      "Cache-Control": "no-store",
    },
  });
}
