import { getAddOnIcon, type ChocolateId } from "@/data/chocolates";
import { getEventOn, type SpecialEvent } from "@/data/events";
import { findBlackboardPreset } from "@/data/reservationOptions";
import { storeOnlyItemNames, type ProductId } from "@/data/products";
import { ko } from "@/i18n/ko";
import {
  describeColor,
  describeDeliveryAddress,
  describeDeliveryTopper,
  describePayment,
  describeReceiveMethod,
} from "@/lib/adminFormat";
import { parseDateKey } from "@/lib/date";
import { formatReceiptNumber } from "@/lib/format";
import { postpaidMark } from "@/lib/postpaid";
import { getSlotHour } from "@/lib/time";
import type { ReservationDelivery, ReservationRequest, ReservationStatus, StoredReservation } from "@/types/reservation";

/**
 * 노션 "날짜별 예약 표" 내용 — 받는 날짜마다 페이지 하나, 상품 1개당 표 한 줄.
 * 노션으로 보내는 일은 server/notion.ts, 여기서는 페이지 이름과 칸 글자만 만든다.
 */

/**
 * 표 머리글 (순서 = 칸 순서). 맨 앞 "제작" = 제작 완료·전달 완료면 ✅, 아니면 ⬜ (2026-12-03 사용자 요청 — 노션 표 칸에는 진짜 체크박스를 넣을 수 없어 표시로),
 * 그 뒤 예약종류(2026-12-02 사용자 요청), 그 뒤는 매장이 쓰던 노션 표 순서.
 * 칸 수가 다른 예전 표는 server/notion.ts가 같은 자리에 새 표로 바꿔 만듦.
 * 순서를 바꾸면 이미 만든 날짜 표는 다음에 올릴 때 server/notion.ts가 머리글 이름을 보고 칸을 옮겨 맞춤
 */
export const NOTION_TABLE_HEADERS = [
  "제작",
  "예약종류",
  "원하시는 색감",
  "금액",
  "날짜/시간대",
  "보내는분 성함",
  "보내는분 연락처",
  "받는분 성함",
  "받는분 연락처",
  "메시지",
  "받는 방법",
  "배송지",
  "토퍼",
  "결제 방법",
  "접수번호",
  "매장 메모",
] as const;

/**
 * 예전 순서로 만든 표의 줄(머리글 포함)을 지금 칸 순서로 옮김 — 머리글 이름이 같은 칸끼리.
 * 칸 이름이 하나라도 다르면(칸이 바뀐 표) null
 */
export function reorderTableRows(header: string[], rows: string[][]): string[][] | null {
  const from = NOTION_TABLE_HEADERS.map((name) => header.indexOf(name));
  if (header.length !== NOTION_TABLE_HEADERS.length || from.some((index) => index < 0)) return null;
  return rows.map((cells) => from.map((index) => cells[index] ?? ""));
}

/**
 * 표 줄 정렬 (2026-12-02 사용자 요청) — 꽃바구니 → 꽃다발(치이카와·초콜릿 꽃다발 포함) → 그 밖(호접난·트리 등).
 * 같은 묶음 안은 금액 비싼 것부터(2026-12-17 사용자 요청), 금액이 같으면 원래 순서(받는 시간 순) 그대로. 머리글은 빼고 넘김
 */
export function sortNotionRows(rows: string[][]): string[][] {
  const rank = (cells: string[]) => {
    const kind = (cells[NOTION_TABLE_HEADERS.indexOf("예약종류")] ?? "").replace(/^\[취소\]\s*/, "").trim();
    if (kind === ko.categories.basket.name) return 0;
    if (kind.endsWith(ko.categories.bouquet.name)) return 1;
    return 2;
  };
  // 금액 칸 "60,000원" · "60,000원 (총 63,000원)" → 앞 금액(상품 하나 금액)
  const price = (cells: string[]) => Number(/[\d,]+/.exec(cells[PRICE_COLUMN] ?? "")?.[0].replace(/,/g, "") ?? 0);
  return rows
    .map((cells, index) => ({ cells, index, rank: rank(cells), price: price(cells) }))
    .sort((a, b) => a.rank - b.rank || b.price - a.price || a.index - b.index)
    .map((row) => row.cells);
}

/** 이미 올린 줄을 찾을 때 보는 칸 */
export const NOTION_RECEIPT_COLUMN = NOTION_TABLE_HEADERS.indexOf("접수번호");
const ORDERER_PHONE_COLUMN = NOTION_TABLE_HEADERS.indexOf("보내는분 연락처");
const RECIPIENT_PHONE_COLUMN = NOTION_TABLE_HEADERS.indexOf("받는분 연락처");
const KIND_COLUMN = NOTION_TABLE_HEADERS.indexOf("예약종류");
const RECIPIENT_NAME_COLUMN = NOTION_TABLE_HEADERS.indexOf("받는분 성함");
const RECEIVE_COLUMN = NOTION_TABLE_HEADERS.indexOf("받는 방법");
const PRICE_COLUMN = NOTION_TABLE_HEADERS.indexOf("금액");
const MADE_COLUMN = NOTION_TABLE_HEADERS.indexOf("제작");
const SCHEDULE_COLUMN = NOTION_TABLE_HEADERS.indexOf("날짜/시간대");
const ORDERER_NAME_COLUMN = NOTION_TABLE_HEADERS.indexOf("보내는분 성함");
const TOPPER_COLUMN = NOTION_TABLE_HEADERS.indexOf("토퍼");

/** 토퍼를 넣는 상품인데 보내는 분을 안 적었을 때 토퍼 칸 글자 */
export const TOPPER_EMPTY = "(비어 있음)";

/** 이 상태면 노션 표에 올림 (접수되자마자 — 취소만 새로 올리지 않음) */
export const NOTION_SYNC_STATUSES: ReservationStatus[] = ["received", "confirmed", "made", "delivered"];

const CANCELED_MARK = "[취소] ";

/** 특별한 날 페이지 이름 앞부분 — 새 종류를 추가하면 타입 오류로 알려줌 */
const eventPagePrefix: Record<SpecialEvent["kind"], string> = {
  institutePromotion: "인재개발원",
  instituteLongCourse: "인재개발원",
  pepero: "빼빼로데이",
  christmasEve: "크리스마스이브",
  christmas: "크리스마스",
};

/** 표 아래에 연락처 모음(중복 제외)을 붙이는 특별한 날 — 단체 문자 보내기용 */
const contactListEventKinds: SpecialEvent["kind"][] = ["institutePromotion", "instituteLongCourse"];

/** 연락처 모음 한 줄에 넣는 개수 */
export const CONTACT_LIST_CHUNK = 20;

/** 이 날짜 페이지에 연락처 모음을 붙이는지 */
export function hasContactLists(dateKey: string) {
  const event = getEventOn(dateKey);
  return event ? contactListEventKinds.includes(event.kind) : false;
}

/** 연락처 모음 제목 앞부분 — 노션에서 이 글자로 시작하는 제목을 찾아 새로 고침 */
export const CONTACT_LIST_TITLES = {
  orderer: "주문자 연락처",
  recipient: "받는분 연락처",
} as const;

/** 같은 번호 판단용 — 숫자와 + 만 남김 (010-1234-5678 = 01012345678) */
function phoneKey(phone: string) {
  return phone.replace(/[^\d+]/g, "");
}

/** 국내 번호는 010-1234-5678 모양으로, 그 밖(해외 등)은 적힌 그대로 */
function formatPhone(phone: string) {
  const digits = phoneKey(phone);
  if (/^01\d{8,9}$/.test(digits) || /^0[3-9]\d{8,9}$/.test(digits)) {
    return digits.replace(/^(0\d{2})(\d{3,4})(\d{4})$/, "$1-$2-$3");
  }
  if (/^02\d{7,8}$/.test(digits)) return digits.replace(/^(02)(\d{3,4})(\d{4})$/, "$1-$2-$3");
  return phone.trim();
}

/** 중복 뺀 번호를 CONTACT_LIST_CHUNK개씩 묶음 (처음 나온 순서 유지) */
function uniqueChunks(phones: string[]) {
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const phone of phones) {
    const key = phoneKey(phone);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(formatPhone(phone));
  }
  const chunks: string[] = [];
  for (let index = 0; index < unique.length; index += CONTACT_LIST_CHUNK) {
    chunks.push(unique.slice(index, index + CONTACT_LIST_CHUNK).join(","));
  }
  return { count: unique.length, chunks };
}

/**
 * 노션 표 줄(머리글 제외) → 주문자·받는분 연락처 모음. 취소된 줄은 뺌.
 * 결과: 제목 한 줄 + 20개씩 이어 쓴 줄들
 */
export function buildContactLists(tableRows: string[][]) {
  const active = tableRows.filter((cells) => !cells[KIND_COLUMN]?.startsWith(CANCELED_MARK.trim()));
  const orderer = uniqueChunks(active.map((cells) => cells[ORDERER_PHONE_COLUMN] ?? ""));
  const recipient = uniqueChunks(active.map((cells) => cells[RECIPIENT_PHONE_COLUMN] ?? ""));
  return [
    { title: `${CONTACT_LIST_TITLES.orderer} (중복 제외 ${orderer.count}개)`, lines: orderer.chunks },
    { title: `${CONTACT_LIST_TITLES.recipient} (중복 제외 ${recipient.count}개)`, lines: recipient.chunks },
  ];
}

/** 이름표 목록 제목 앞부분 — 노션에서 이 글자로 시작하는 제목을 찾아 새로 고침 */
export const NAME_TAG_TITLE = "받는분 이름표";

/** 이름표 한 덩어리(노션 인용 블록 하나)에 넣는 이름 수 — 글자 수 제한 때문에 나눔 */
export const NAME_TAG_CHUNK = 60;

/**
 * 노션 표 줄(머리글 제외) → 받는분 이름표 목록 (2026-11-26 사용자 요청 — 제작이 끝나면 이름표를 프린트해 붙임).
 * 상품 1개당 이름 1줄(같은 분이 여러 개면 그만큼), 표 순서 그대로. 취소·매장 픽업은 뺌, 이름이 없으면 "(성함 미입력)"
 */
export function buildNameTags(tableRows: string[][], kind?: NameTagKind) {
  const targets = tableRows
    .filter((cells) => !cells[KIND_COLUMN]?.startsWith(CANCELED_MARK.trim()))
    .filter((cells) => !kind || nameTagKinds[kind].match((cells[KIND_COLUMN] ?? "").trim()))
    .filter((cells) => cells[RECEIVE_COLUMN] !== ko.receive.methods.pickup.label);
  // 제작 완료(제작 칸 ✅)된 꽃은 이름표가 필요 없어 뺌 (2026-12-03 사용자 요청)
  const madeCount = targets.filter(isMadeRow).length;
  const names = targets
    .filter((cells) => !isMadeRow(cells))
    .map((cells) => {
      const name = (cells[RECIPIENT_NAME_COLUMN] ?? "").trim();
      return !name || name.startsWith("(") ? "(성함 미입력)" : name;
    });
  const lines: string[] = [];
  for (let index = 0; index < names.length; index += NAME_TAG_CHUNK) {
    lines.push(names.slice(index, index + NAME_TAG_CHUNK).join("\n"));
  }
  const title = kind ? nameTagKinds[kind].title : NAME_TAG_TITLE;
  return { title: `${title} (${names.length}장 · 상품 1개당 1장${madeDoneText(madeCount)})`, lines };
}

/** 제작 전 이름표 제목 앞부분 — 다른 이름표 제목과 겹치지 않는 글자로 시작 */
export const NOT_MADE_NAME_TAG_TITLE = "제작 전 이름표";

/**
 * 아직 제작 완료가 안 된 꽃(표 맨 앞 "제작" 칸이 ⬜)의 받는분 이름만 (2026-12-03 사용자 요청 — 이름만).
 * 나머지 규칙(취소·매장 픽업 빼기, 상품 1개당 1줄)은 전체 이름표와 같음
 */
/** 제작 칸이 ✅인 줄 (제작 완료·전달 완료) */
function isMadeRow(cells: string[]) {
  return (cells[MADE_COLUMN] ?? "").trim() === MADE_MARK;
}

function madeDoneText(count: number) {
  return count ? ` · 제작 완료 ${count}개는 뺌` : "";
}

export function buildNotMadeNameTags(tableRows: string[][]) {
  const { lines, title } = buildNameTags(tableRows.filter((cells) => cells[MADE_COLUMN] === NOT_MADE_MARK));
  return { title: title.replace(NAME_TAG_TITLE, NOT_MADE_NAME_TAG_TITLE), lines };
}

/**
 * 종류별 이름표 목록 (2026-12-02 사용자 요청 — 꽃다발·꽃바구니를 따로 프린트). 전체 "받는분 이름표"는 그대로 두고 하나씩 더.
 * 제목이 NAME_TAG_TITLE("받는분 이름표")로 시작하면 전체 목록을 새로 쓸 때 같이 지워지므로 다른 글자로 시작함.
 * 꽃다발 = 예약종류가 "꽃다발"로 끝남(치이카와·초콜릿 꽃다발 포함), 꽃바구니 = "꽃바구니". 호접난·트리 등은 전체 목록에만
 */
export type NameTagKind = "bouquet" | "basket";
export const nameTagKinds: Record<NameTagKind, { title: string; match: (kind: string) => boolean }> = {
  bouquet: { title: "꽃다발 이름표", match: (kind) => kind.endsWith(ko.categories.bouquet.name) },
  basket: { title: "꽃바구니 이름표", match: (kind) => kind === ko.categories.basket.name },
};

/** 토퍼 문구 모음 제목 앞부분 — 노션에서 이 글자로 시작하는 제목을 찾아 새로 고침 */
export const TOPPER_LIST_TITLE = "토퍼 문구";

/** 입금 전 표시 — 결제 방법 칸 앞 (2026-12-02 사용자 요청으로 🔴를 붙이고 줄 전체를 빨간 바탕으로, server/notion tableRow) */
export const UNPAID_MARK = "🔴[입금 전] ";
const PAYMENT_COLUMN = NOTION_TABLE_HEADERS.indexOf("결제 방법");

/** 입금 전 줄인가 (예전 표시 "[입금 전]"도) */
export function isUnpaidRow(cells: readonly string[]) {
  const payment = (cells[PAYMENT_COLUMN] ?? "").trim();
  return payment.startsWith(UNPAID_MARK.trim()) || payment.startsWith("[입금 전]");
}

/** 입금 전 주문 모음 제목 앞부분 — 표 바로 아래 맨 위 */
export const UNPAID_LIST_TITLE = "🔴 입금 전 주문";

/**
 * 노션 표 줄(머리글 제외) → 입금 전 주문 모음 (2026-12-02 사용자 요청 — 입금 확인 안 된 주문을 잘 보이게).
 * 예약 1건당 한 줄 "접수번호 · 예약자 연락처 · 상품 · 금액", 상품 여러 개인 예약은 한 줄로 묶음
 */
export function buildUnpaidList(tableRows: string[][]) {
  const byReceipt = new Map<string, string[][]>();
  for (const cells of tableRows.filter(isUnpaidRow)) {
    const receipt = (cells[NOTION_RECEIPT_COLUMN] ?? "").trim();
    byReceipt.set(receipt, [...(byReceipt.get(receipt) ?? []), cells]);
  }
  const lines = [...byReceipt.entries()].map(([receipt, rows]) => {
    const first = rows[0];
    const kinds = rows.map((cells) => (cells[KIND_COLUMN] ?? "").trim()).join(", ");
    const price = /총 ([\d,]+원)/.exec(first[PRICE_COLUMN] ?? "")?.[1] ?? (first[PRICE_COLUMN] ?? "").trim();
    return `${receipt} · ${(first[ORDERER_NAME_COLUMN] ?? "").trim()} ${(first[ORDERER_PHONE_COLUMN] ?? "").trim()} · ${kinds} · ${price}`;
  });
  return {
    title: `${UNPAID_LIST_TITLE} (${lines.length}건)${lines.length ? " — 입금 확인되면 관리자에서 상태를 바꿔 주세요" : ""}`,
    // 노션 글 한 덩어리 2000자 제한 — 20건씩 나눔
    lines: Array.from({ length: Math.ceil(lines.length / 20) }, (_, index) => lines.slice(index * 20, index * 20 + 20).join("\n")),
  };
}

/**
 * 종류별 토퍼 문구 모음 (2026-12-02 사용자 요청 — 꽃바구니 토퍼·꽃다발 토퍼를 따로). 합친 "토퍼 문구" 모음은 지우고 이 둘로 씀.
 * 제목이 TOPPER_LIST_TITLE로 시작하지 않아야 예전 합친 모음을 지울 때 같이 안 지워짐
 */
export const topperListTitles: Record<NameTagKind, string> = {
  bouquet: "꽃다발 토퍼 문구",
  basket: "꽃바구니 토퍼 문구",
};

/**
 * 노션 표 줄(머리글 제외) → 토퍼 문구 모음 (2026-12-01 사용자 요청 — 토퍼에 들어갈 보내는 분을 따로 나열).
 * 상품 1개당 한 줄 "문구"만(받는 분 이름·접수번호는 2026-12-02 사용자 요청으로 뺌), 표 순서 그대로. 취소·토퍼 없는 상품(행사 꽃 "아니요" 등)은 뺌,
 * 보내는 분을 안 적었으면 "(비어 있음)"
 */
export function buildTopperList(tableRows: string[][], kind?: NameTagKind) {
  let rows = tableRows
    .filter((cells) => !cells[KIND_COLUMN]?.startsWith(CANCELED_MARK.trim()))
    .filter((cells) => !kind || nameTagKinds[kind].match((cells[KIND_COLUMN] ?? "").trim()))
    .filter((cells) => (cells[TOPPER_COLUMN] ?? "").trim() !== "");
  // 제작 완료된 꽃의 토퍼는 이미 붙였으니 뺌 (2026-12-03 사용자 요청)
  const madeCount = rows.filter(isMadeRow).length;
  rows = rows.filter((cells) => !isMadeRow(cells));
  const emptyCount = rows.filter((cells) => cells[TOPPER_COLUMN].trim() === TOPPER_EMPTY).length;
  // 받는 분 이름·접수번호는 안 적음 (2026-12-02 사용자 요청) — 토퍼에 들어갈 문구만
  const texts = rows.map((cells) => cells[TOPPER_COLUMN].trim());
  const lines: string[] = [];
  for (let index = 0; index < texts.length; index += NAME_TAG_CHUNK) {
    lines.push(texts.slice(index, index + NAME_TAG_CHUNK).join("\n"));
  }
  const empty = (emptyCount ? ` · 비어 있음 ${emptyCount}개` : "") + madeDoneText(madeCount);
  const title = kind ? topperListTitles[kind] : TOPPER_LIST_TITLE;
  return { title: `${title} (${texts.length}개${empty})`, lines };
}

/** 제작 체크 목록 제목 앞부분 */
export const MAKE_CHECK_TITLE = "제작 체크";

/** 제작 체크 한 줄 끝의 표시 — "(A1B2C3D4-2)" = 접수번호 + 그 예약의 몇 번째 상품. 다시 쓸 때 체크한 줄을 찾는 열쇠 */
export function makeCheckKey(text: string) {
  return /\(([0-9A-Z]{8}-\d+)\)\s*$/.exec(text)?.[1] ?? null;
}

/**
 * 노션 표 줄(머리글 제외) → 제작 체크 목록 (2026-11-26 사용자 요청 — 노션에서 만든 꽃을 눌러 체크).
 * 상품 1개당 한 줄, 취소는 뺌. 줄 끝 (접수번호-순번)으로 다시 쓸 때도 체크를 이어감
 */
export function buildMakeChecklist(tableRows: string[][]) {
  const counts = new Map<string, number>();
  const items = tableRows
    .filter((cells) => !cells[KIND_COLUMN]?.startsWith(CANCELED_MARK.trim()))
    .map((cells) => {
      const receipt = (cells[NOTION_RECEIPT_COLUMN] ?? "").trim();
      const unitNo = (counts.get(receipt) ?? 0) + 1;
      counts.set(receipt, unitNo);
      const time = /\)\s*(\S+\s*\S+)/.exec(cells[SCHEDULE_COLUMN] ?? "")?.[1] ?? "";
      const recipient = (cells[RECIPIENT_NAME_COLUMN] ?? "").trim() || "(성함 미입력)";
      const text = [
        [time, cells[KIND_COLUMN], cells[PRICE_COLUMN]].filter(Boolean).join(" "),
        `받는분 ${recipient}`,
        `보내는분 ${(cells[ORDERER_NAME_COLUMN] ?? "").trim()}`,
      ].join(" · ");
      const key = `${receipt}-${unitNo}`;
      return { key, text: `${text} (${key})` };
    });
  return { title: `${MAKE_CHECK_TITLE} (${items.length}개)`, items };
}

/** 토퍼를 넣는 상품인지 — 특별한 날 + 행사 꽃 "예" + 토퍼 넣는 종류 */
function needsTopper(request: ReservationRequest, delivery: ReservationDelivery) {
  const event = getEventOn(request.date);
  return Boolean(event && request.forEvent && event.topperCategories.includes(delivery.category));
}

/** "2026-10-30" → "인재개발원 26/10/30" (특별한 날) / "예약 26/10/15" */
export function notionPageTitle(dateKey: string) {
  const [year, month, day] = dateKey.split("-");
  const event = getEventOn(dateKey);
  return `${event ? eventPagePrefix[event.kind] : "예약"} ${year.slice(2)}/${month}/${day}`;
}

/**
 * "2026. 10. 30.(금) 오전 9:00 인재개발원" — 인재개발원 행사 날이라도 행사 꽃이 아니면(일반 배송·픽업) "일반 예약"
 * (2026-12-17 사용자 요청: 행사 날 일반 배송이 인재개발원 꽃으로 보여 헷갈림)
 */
function formatSchedule(request: ReservationRequest) {
  const date = parseDateKey(request.date);
  const event = getEventOn(request.date);
  const text = `${date.getFullYear()}. ${date.getMonth() + 1}. ${date.getDate()}.(${ko.format.weekdays[date.getDay()]}) ${ko.format.time(getSlotHour(request.time))}`;
  if (!event) return text;
  if (event.topperCategories.length > 0 && !request.forEvent) return `${text} ${NOT_EVENT_LABEL}`;
  return `${text} ${eventPagePrefix[event.kind]}`;
}

/** 인재개발원 행사 날의 일반 예약 표시 */
export const NOT_EVENT_LABEL = "일반 예약(행사 꽃 아님)";

/** 메시지 칸 — 꽃다발 메모지는 문구만, 리본·블랙보드는 앞에 방식 표시 */
function formatMessage(delivery: ReservationDelivery) {
  switch (delivery.messageType) {
    case "none":
      return "";
    case "memo":
      return delivery.memo;
    case "ribbon":
      return `리본: ${delivery.ribbonLeft || "-"} / ${delivery.ribbonRight || "-"}`;
    case "blackboard": {
      const preset = findBlackboardPreset(delivery.category, delivery.blackboardPreset);
      return `블랙보드: ${preset && !preset.text ? ko.blackboardPresets[preset.id] : delivery.blackboard}`;
    }
  }
}

/** 표 맨 앞 "제작" 칸 표시 */
export const MADE_MARK = "✅";
export const NOT_MADE_MARK = "⬜";

/** 예약 한 건 → 표 줄들 (상품 1개당 한 줄, 칸 순서는 NOTION_TABLE_HEADERS) */
export function buildNotionRows({ id, status, adminMemo, request }: StoredReservation): string[][] {
  const color = describeColor(request) ?? "";
  const schedule = formatSchedule(request);
  const payment = describePayment(request);
  const receiveMethod = describeReceiveMethod(request);
  const receipt = formatReceiptNumber(id);
  const canceled = status === "canceled" ? CANCELED_MARK : "";
  // 입금 여부 — 표 칸 수를 바꾸면 이미 만든 날짜 표에 못 올리므로 결제 방법 칸 앞에 붙임 (취소는 예약종류에 [취소])
  // 기업 후불은 입금 전이어도 진행 — 미수 금액 표시 (2026-12-04 사용자 요청)
  const postpaid = postpaidMark(request);
  const paidMark =
    status === "canceled" ? "" : postpaid ? `${postpaid} ` : status === "received" ? UNPAID_MARK : "[입금 확인] ";

  // 함께 담은 옵션(초콜릿·인형·쇼핑백)은 따로 줄을 만들지 않고 첫 줄 색감 칸에 함께 (2026-11-27 사용자 요청) — 옵션 금액은 안 적고 총액만
  const addOns = (request.chocolates ?? [])
    .map((chocolate) => {
      const name = ko.chocolate.items[chocolate.chocolateId as ChocolateId]?.name ?? chocolate.chocolateId;
      return `${getAddOnIcon(chocolate.chocolateId)} ${name} ×${chocolate.quantity}`;
    })
    .join(", ");
  // 총액은 첫 줄 금액 칸에 한 번만 — 줄이 하나뿐이고 옵션도 없으면 상품 금액과 같아 생략
  const showTotal = request.deliveries.length > 1 || addOns !== "";

  const rows = request.deliveries.map((delivery, index) => {
    const ownColor = delivery.category === "orchid" ? "" : color;
    const row: Record<(typeof NOTION_TABLE_HEADERS)[number], string> = {
      제작: status === "canceled" ? "" : status === "made" || status === "delivered" ? MADE_MARK : NOT_MADE_MARK,
      "원하시는 색감": index === 0 && addOns ? [ownColor, `추가: ${addOns}`].filter(Boolean).join(" · ") : ownColor,
      금액:
        index === 0 && showTotal
          ? `${ko.format.price(delivery.price)} (총 ${ko.format.price(request.totalPrice)})`
          : ko.format.price(delivery.price),
      "날짜/시간대": schedule,
      "보내는분 성함": request.ordererName,
      "보내는분 연락처": request.ordererPhone,
      "받는분 성함": delivery.recipientName || (request.receiveMethod === "delivery" ? "(성함 미입력)" : "(예약자 픽업)"),
      "받는분 연락처": delivery.recipientPhone,
      메시지: formatMessage(delivery),
      // 치이카와 꽃다발은 캐릭터마다 금액이 같아 상품 이름("하치와레 꽃다발")으로
      예약종류: `${canceled}${ko.products[delivery.productId as ProductId]?.name ?? storeOnlyItemNames[delivery.productId] ?? ko.categories[delivery.category].name}`,
      "받는 방법": receiveMethod,
      // 꽃다발·꽃바구니는 적은 주소, 호접난은 배송 식당
      배송지: describeDeliveryAddress(request, delivery) ?? "",
      // 수료식이면 "수료 과정 … · 보내는 분 …" (표 칸 수는 그대로)
      토퍼: describeDeliveryTopper(delivery) ?? (needsTopper(request, delivery) ? TOPPER_EMPTY : ""),
      "결제 방법": `${paidMark}${payment}`,
      접수번호: receipt,
      "매장 메모": adminMemo,
    };
    return NOTION_TABLE_HEADERS.map((header) => row[header]);
  });

  return rows;
}
