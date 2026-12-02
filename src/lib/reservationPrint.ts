import { formatAdminDate, formatAdminTime } from "@/lib/adminFormat";
import { buildNotionRows, NOTION_TABLE_HEADERS, notionPageTitle } from "@/lib/notionReservation";
import { ko } from "@/i18n/ko";
import type { StoredReservation } from "@/types/reservation";

/**
 * 관리자 "픽업 목록 인쇄" PDF 내용 (2026-11-26 사용자 요청 — 노션 캡처 대신 선명하게 인쇄해 체크,
 * 2026-12-02 사용자 요청 — 픽업 확인용으로: 위 큰 표 = 매장 픽업 예약 1건당 한 줄, 아래 작은 표 = 배송 예약 참고).
 * 칸 글자는 노션 표 줄(buildNotionRows)을 써서 노션과 같은 내용. PDF 모양은 server/documentPdf/ReservationListPdf
 */

const col = (header: (typeof NOTION_TABLE_HEADERS)[number]) => NOTION_TABLE_HEADERS.indexOf(header);

/** 픽업 표 칸 (순서 = 칸 순서, 맨 앞 체크 칸은 PDF가 붙임) */
export const PICKUP_COLUMNS = ["시간", "예약자", "상품", "색감·추가", "메시지", "결제", "접수번호·메모"] as const;

/** 배송 참고 표 칸 */
export const DELIVERY_COLUMNS = ["시간", "상품", "보내는분", "받는분", "배송지", "결제"] as const;

export type PrintRow = {
  cells: string[];
  /** 입금 전 — PDF에서 결제 칸을 눈에 띄게 */
  unpaid: boolean;
  /** 배송 표 — 같은 받는 분 묶음의 첫 줄 (PDF에서 굵은 선) */
  groupStart?: boolean;
  /** 배송 표 — 받는 분 한 분에게 2개 이상 가는 줄 (PDF에서 옅은 바탕) */
  sameRecipient?: boolean;
};

/** 같은 받는 분 판단 — 이름(띄어쓰기 무시) + 연락처 숫자. 이름·연락처가 모두 없으면 묶지 않음 */
function recipientKey(name: string, phone: string) {
  const cleanName = name.startsWith("(") ? "" : name.replace(/\s/g, "");
  const digits = phone.replace(/\D/g, "");
  return cleanName || digits ? `${cleanName}|${digits}` : null;
}

/**
 * 배송 줄을 받는 분별로 모음 (2026-12-02 사용자 요청 — 한 분에게 여러 개 가면 찾기 쉽게).
 * 묶음 순서는 그 분이 처음 나온 순서(시간 순), 여러 개면 받는분 칸에 "같은 분 1/3"
 */
function groupByRecipient(rows: (PrintRow & { key: string | null })[]): PrintRow[] {
  const groups = new Map<string, (PrintRow & { key: string | null })[]>();
  rows.forEach((row, index) => {
    const key = row.key ?? `solo-${index}`;
    groups.set(key, [...(groups.get(key) ?? []), row]);
  });
  const recipientColumn = DELIVERY_COLUMNS.indexOf("받는분");
  return [...groups.values()].flatMap((group) =>
    group.map((row, index) => ({
      unpaid: row.unpaid,
      groupStart: index === 0,
      sameRecipient: group.length > 1,
      cells:
        group.length > 1
          ? row.cells.map((text, column) =>
              column === recipientColumn ? `${text}\n같은 분 ${index + 1}/${group.length}` : text,
            )
          : row.cells,
    })),
  );
}

export type PrintList = {
  title: string;
  summary: string;
  pickups: PrintRow[];
  deliveries: PrintRow[];
};

/** PDF 글꼴(나눔고딕)에 없는 그림글자(🛍️·🍫·📞 등)는 깨져 보여서 뺌 */
const plain = (text: string) =>
  text
    .replace(/[\u{10000}-\u{10FFFF}☀-➿️‍]/gu, "")
    .replace(/ {2,}/g, " ")
    .trim();

const joinLines = (...parts: string[]) => parts.map(plain).filter(Boolean).join("\n");

/** 결제 칸 — 입금 여부를 먼저, 결제 방법은 짧게 (현금영수증 번호·이메일 등은 뺌) */
function paymentText(reservation: StoredReservation) {
  const { request, status } = reservation;
  if (request.naver) return "네이버 결제완료";
  const method = ko.payment.methods[request.paymentMethod].label;
  return status === "received" ? `입금 전!\n${method}` : `입금 확인\n${method}`;
}

/** 하루치 예약(취소 제외, 시간 순) → 픽업 표(예약 1건당 한 줄) + 배송 참고 표(상품 1개당 한 줄) */
export function buildPrintList(dateKey: string, reservations: StoredReservation[]): PrintList {
  const pickups: PrintRow[] = [];
  const deliveries: (PrintRow & { key: string | null })[] = [];
  let pickupFlowers = 0;

  for (const reservation of reservations) {
    const { request } = reservation;
    const rows = buildNotionRows(reservation);
    const unpaid = reservation.status === "received" && !request.naver;
    const payment = paymentText(reservation);

    if (request.receiveMethod === "delivery") {
      rows.forEach((cells, index) => {
        deliveries.push({
          unpaid,
          key: recipientKey(cells[col("받는분 성함")], cells[col("받는분 연락처")]),
          cells: [
            formatAdminTime(request.time),
            joinLines(cells[col("예약종류")], ko.format.price(request.deliveries[index].price)),
            plain(cells[col("보내는분 성함")]),
            joinLines(cells[col("받는분 성함")], cells[col("받는분 연락처")]),
            plain(cells[col("배송지")]),
            // 받는 분별로 모으면 예약 첫 줄이 떨어질 수 있어 줄마다 결제 표시
            plain(payment),
          ],
        });
      });
      continue;
    }

    pickupFlowers += request.deliveries.length;
    const products = rows.map((cells, index) => `${cells[col("예약종류")]} ${ko.format.price(request.deliveries[index].price)}`);
    if (rows.length > 1 || (request.chocolates ?? []).length) products.push(`총 ${ko.format.price(request.totalPrice)}`);
    // 메시지는 상품이 여러 개면 "1) …" 번호를 붙여 어느 꽃에 넣을지 보이게
    const messages = rows
      .map((cells, index) => (cells[col("메시지")] ? (rows.length > 1 ? `${index + 1}) ` : "") + cells[col("메시지")] : ""))
      .filter(Boolean);
    pickups.push({
      unpaid,
      cells: [
        formatAdminTime(request.time),
        joinLines(request.ordererName, request.ordererPhone),
        joinLines(...products),
        plain(rows[0]?.[col("원하시는 색감")] ?? ""),
        joinLines(...messages),
        plain(payment),
        joinLines(rows[0]?.[col("접수번호")] ?? "", reservation.adminMemo),
      ],
    });
  }

  const pageTitle = notionPageTitle(dateKey);
  const kind = pageTitle.startsWith("예약 ") ? "" : ` · ${pageTitle.split(" ")[0]}`;
  const deliveryCount = reservations.filter((reservation) => reservation.request.receiveMethod === "delivery").length;
  return {
    title: `새순 픽업 목록 — ${formatAdminDate(dateKey)}${kind}`,
    summary: `픽업 ${pickups.length}건 · 꽃 ${pickupFlowers}개 / 배송 ${deliveryCount}건 (취소 제외)`,
    pickups,
    deliveries: groupByRecipient(deliveries),
  };
}

/** "saesoon-pickups-2026-11-27.pdf" (한글 파일 이름은 브라우저마다 깨질 수 있어 영어로) */
export function printListFileName(dateKey: string) {
  return `saesoon-pickups-${dateKey}.pdf`;
}
