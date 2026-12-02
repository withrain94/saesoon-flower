import "server-only";

import {
  buildContactLists,
  buildMakeChecklist,
  buildNameTags,
  buildTopperList,
  buildNotionRows,
  CONTACT_LIST_TITLES,
  hasContactLists,
  MAKE_CHECK_TITLE,
  makeCheckKey,
  NAME_TAG_TITLE,
  nameTagKinds,
  NOTION_RECEIPT_COLUMN,
  NOTION_SYNC_STATUSES,
  NOTION_TABLE_HEADERS,
  notionPageTitle,
  reorderTableRows,
  sortNotionRows,
  TOPPER_LIST_TITLE,
  UNPAID_LIST_TITLE,
  buildUnpaidList,
  isUnpaidRow,
  topperListTitles,
} from "@/lib/notionReservation";
import { formatReceiptNumber } from "@/lib/format";
import type { StoredReservation } from "@/types/reservation";
import { getNotionEnv } from "./env";
import { getReservation } from "./reservations";

/**
 * 노션 날짜별 예약 표 올리기.
 * 설정: NOTION_TOKEN(노션 연결 비밀 토큰), NOTION_PARENT_PAGE_ID(날짜별 페이지를 만들 노션 페이지 주소 또는 id).
 * 부모 페이지는 노션에서 이 연결(integration)에 공유해 둬야 함.
 */

const NOTION_API = "https://api.notion.com/v1";
const NOTION_VERSION = "2022-06-28";
const TIMEOUT_MS = 10_000;
/** 노션 글자 칸 하나의 최대 길이 */
const MAX_TEXT = 2000;

type NotionBlock = {
  id: string;
  type: string;
  child_page?: { title: string };
  table?: { table_width: number };
  table_row?: { cells: { plain_text: string }[][] };
  heading_3?: { rich_text: { plain_text: string }[] };
  paragraph?: { rich_text: { plain_text: string }[] };
  quote?: { rich_text: { plain_text: string }[] };
  to_do?: { rich_text: { plain_text: string }[]; checked: boolean };
};

class NotionError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(`Notion ${status} ${code}`);
    this.status = status;
    this.code = code;
  }
}

async function notionFetch<T>(token: string, path: string, method = "GET", body?: unknown): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    const response = await fetch(`${NOTION_API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Notion-Version": NOTION_VERSION,
        "Content-Type": "application/json",
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    // 요청이 몰리면 노션이 잠깐 기다리라고 함 — 한 번만 다시 시도
    if (response.status === 429 && attempt === 0) {
      const wait = Number(response.headers.get("Retry-After") ?? "1");
      await new Promise((resolve) => setTimeout(resolve, Math.min(wait, 5) * 1000));
      continue;
    }
    if (!response.ok) {
      const error = (await response.json().catch(() => null)) as { code?: string } | null;
      throw new NotionError(response.status, error?.code ?? "unknown");
    }
    return (await response.json()) as T;
  }
}

async function listChildren(token: string, blockId: string): Promise<NotionBlock[]> {
  const blocks: NotionBlock[] = [];
  let cursor: string | null = null;
  do {
    const query: string = cursor ? `&start_cursor=${cursor}` : "";
    const page: { results: NotionBlock[]; next_cursor: string | null } = await notionFetch(
      token,
      `/blocks/${blockId}/children?page_size=100${query}`,
    );
    blocks.push(...page.results);
    cursor = page.next_cursor;
  } while (cursor);
  return blocks;
}

/** 입금 전 줄은 칸 전체를 빨간 바탕 + 굵게 (2026-12-02 사용자 요청 — 노션에서 한눈에 보이게). 입금 확인되면 다시 쓸 때 원래대로 */
function tableRow(cells: readonly string[]) {
  const unpaid = isUnpaidRow(cells);
  return {
    object: "block",
    type: "table_row",
    table_row: {
      cells: cells.map((text) =>
        text
          ? [
              {
                type: "text",
                text: { content: text.slice(0, MAX_TEXT) },
                ...(unpaid ? { annotations: { bold: true, color: "red_background" } } : {}),
              },
            ]
          : [],
      ),
    },
  };
}

function tableBlock(rows: string[][]) {
  return {
    object: "block",
    type: "table",
    table: {
      table_width: NOTION_TABLE_HEADERS.length,
      has_column_header: true,
      has_row_header: false,
      children: [tableRow(NOTION_TABLE_HEADERS), ...rows.map(tableRow)],
    },
  };
}

export type NotionSyncResult =
  | { kind: "not-configured" }
  | { kind: "skipped" }
  | { kind: "added" | "updated"; title: string }
  | { kind: "failed"; reason: string };

/** 노션 블록 글자 (여러 조각을 이어 붙임) */
function blockText(block: NotionBlock) {
  const content =
    block.type === "heading_3" ? block.heading_3 : block.type === "paragraph" ? block.paragraph : block.type === "quote" ? block.quote : block.type === "to_do" ? block.to_do : undefined;
  return content?.rich_text.map((text) => text.plain_text).join("") ?? "";
}

function cellTexts(block: NotionBlock) {
  return block.table_row?.cells.map((cell) => cell.map((text) => text.plain_text).join("")) ?? [];
}

const CONTACT_LINE = /^(\(없음\)|[\d+\-\s,]+)$/;

const textContent = (text: string) => [{ type: "text", text: { content: text.slice(0, MAX_TEXT) } }];

/**
 * 표 아래 연락처 모음(주문자·받는분, 중복 제외 20개씩)을 표 내용에 맞게 새로 씀.
 * 이전에 만든 모음(제목이 CONTACT_LIST_TITLES로 시작하는 소제목 + 바로 뒤 문단들)만 지우고 표 바로 아래에 다시 넣음 —
 * 사장님이 페이지에 따로 적은 내용은 건드리지 않음
 */
async function refreshContactLists(token: string, pageId: string) {
  const blocks = await listChildren(token, pageId);
  const table = blocks.find((block) => block.type === "table");
  if (!table) return;

  const titles = Object.values(CONTACT_LIST_TITLES);
  const oldBlocks: NotionBlock[] = [];
  let inList = false;
  for (const block of blocks) {
    if (block.type === "heading_3") inList = titles.some((title) => blockText(block).startsWith(title));
    // 모음 줄은 번호·쉼표뿐("(없음)" 포함) — 다른 글이 나오면 거기서 모음이 끝난 것
    else if (block.type !== "paragraph" || !CONTACT_LINE.test(blockText(block))) inList = false;
    if (inList) oldBlocks.push(block);
  }
  for (const block of oldBlocks) await notionFetch(token, `/blocks/${block.id}`, "DELETE");

  const rows = (await listChildren(token, table.id)).filter((block) => block.type === "table_row").slice(1).map(cellTexts);
  const children = buildContactLists(rows).flatMap(({ title, lines }) => [
    { object: "block", type: "heading_3", heading_3: { rich_text: textContent(title) } },
    ...(lines.length ? lines : ["(없음)"]).map((line) => ({
      object: "block",
      type: "paragraph",
      paragraph: { rich_text: textContent(line) },
    })),
  ]);
  await notionFetch(token, `/blocks/${pageId}/children`, "PATCH", { children, after: table.id });
}

/**
 * 표 바로 아래 받는분 이름표 목록(상품 1개당 이름 1줄)을 표 내용에 맞게 새로 씀 — 모든 날짜 페이지 (2026-11-26 사용자 요청).
 * 이전에 만든 목록(제목이 NAME_TAG_TITLE로 시작하는 소제목 + 바로 뒤 인용 블록들)만 지우고 다시 넣음
 */
async function refreshNameTags(token: string, pageId: string) {
  await refreshQuoteList(token, pageId, NAME_TAG_TITLE, (rows) => buildNameTags(rows));
}

/** 꽃다발·꽃바구니 이름표를 따로 (2026-12-02 사용자 요청) — 전체 이름표 위에 꽃다발, 그 위에 꽃바구니 */
async function refreshKindNameTags(token: string, pageId: string) {
  for (const kind of ["bouquet", "basket"] as const) {
    await refreshQuoteList(token, pageId, nameTagKinds[kind].title, (rows) => buildNameTags(rows, kind));
  }
}

/** 표 바로 아래 토퍼 문구 모음 — 인재개발원 날짜 페이지 (2026-12-01 사용자 요청) */
async function refreshTopperList(token: string, pageId: string) {
  // 2026-12-02 사용자 요청: 꽃바구니·꽃다발 토퍼를 따로 — 예전 합친 모음은 지우기만
  await refreshQuoteList(token, pageId, TOPPER_LIST_TITLE, null);
  // 나중에 넣은 것이 표 바로 아래 → 표 아래 순서: 꽃바구니 토퍼 → 꽃다발 토퍼
  for (const kind of ["bouquet", "basket"] as const) {
    await refreshQuoteList(token, pageId, topperListTitles[kind], (rows) => buildTopperList(rows, kind));
  }
}

/** 소제목 + 인용 블록 목록을 표 내용에 맞게 새로 씀 — 제목이 titlePrefix로 시작하는 이전 목록만 지움 */
async function refreshQuoteList(
  token: string,
  pageId: string,
  titlePrefix: string,
  /** null이면 예전 목록을 지우기만 함 */
  build: ((rows: string[][]) => { title: string; lines: string[] }) | null,
) {
  const blocks = await listChildren(token, pageId);
  const table = blocks.find((block) => block.type === "table");
  if (!table) return;

  const oldBlocks: NotionBlock[] = [];
  let inList = false;
  for (const block of blocks) {
    if (block.type === "heading_3") inList = blockText(block).startsWith(titlePrefix);
    else if (block.type !== "quote") inList = false;
    if (inList) oldBlocks.push(block);
  }
  for (const block of oldBlocks) await notionFetch(token, `/blocks/${block.id}`, "DELETE");
  if (!build) return;

  const rows = (await listChildren(token, table.id)).filter((block) => block.type === "table_row").slice(1).map(cellTexts);
  const { title, lines } = build(rows);
  const children = [
    { object: "block", type: "heading_3", heading_3: { rich_text: textContent(title) } },
    ...(lines.length ? lines : ["(없음)"]).map((line) => ({ object: "block", type: "quote", quote: { rich_text: textContent(line) } })),
  ];
  await notionFetch(token, `/blocks/${pageId}/children`, "PATCH", { children, after: table.id });
}

/** 노션은 한 번에 블록 100개까지 — 나눠서 차례로 이어 붙임 */
async function appendAfter(token: string, pageId: string, afterId: string, children: unknown[]) {
  let after = afterId;
  for (let index = 0; index < children.length; index += 90) {
    const result = await notionFetch<{ results: { id: string }[] }>(token, `/blocks/${pageId}/children`, "PATCH", {
      children: children.slice(index, index + 90),
      after,
    });
    after = result.results.at(-1)?.id ?? after;
  }
}

/**
 * 표 아래 제작 체크 목록(누르면 체크되는 줄, 상품 1개당 한 줄)을 표 내용에 맞게 새로 씀 — 모든 날짜 페이지.
 * 이전 목록(제목이 MAKE_CHECK_TITLE로 시작하는 소제목 + 바로 뒤 체크 줄들)을 지우기 전에 체크한 줄을 기억해 두고 이어감
 */
async function refreshMakeChecklist(token: string, pageId: string) {
  const blocks = await listChildren(token, pageId);
  const table = blocks.find((block) => block.type === "table");
  if (!table) return;

  const oldBlocks: NotionBlock[] = [];
  const checked = new Set<string>();
  let inList = false;
  for (const block of blocks) {
    if (block.type === "heading_3") inList = blockText(block).startsWith(MAKE_CHECK_TITLE);
    else if (block.type !== "to_do") inList = false;
    if (!inList) continue;
    oldBlocks.push(block);
    const key = block.type === "to_do" ? makeCheckKey(blockText(block)) : null;
    if (key && block.to_do?.checked) checked.add(key);
  }
  for (const block of oldBlocks) await notionFetch(token, `/blocks/${block.id}`, "DELETE");

  const rows = (await listChildren(token, table.id)).filter((block) => block.type === "table_row").slice(1).map(cellTexts);
  const { title, items } = buildMakeChecklist(rows);
  const doneCount = items.filter((item) => checked.has(item.key)).length;
  await appendAfter(token, pageId, table.id, [
    { object: "block", type: "heading_3", heading_3: { rich_text: textContent(`${title.replace(/\)$/, "")} · 완료 ${doneCount})`) } },
    ...items.map((item) => ({
      object: "block",
      type: "to_do",
      to_do: { rich_text: textContent(item.text), checked: checked.has(item.key) },
    })),
  ]);
}

/**
 * 예약 한 건을 노션 표에 맞춤 — 여러 번 불러도 줄이 겹치지 않음 (접수번호 칸으로 찾음).
 * - 접수 이후 상태: 받는 날짜 페이지(없으면 만듦)의 표에 줄 추가, 이미 있으면 내용 갱신
 * - 취소: 이미 올라간 줄을 표에서 지움 (2026-12-02, 예전엔 [취소] 표시)
 * - 인재개발원 날짜 페이지는 표가 바뀔 때마다 표 아래 연락처 모음도 새로 씀
 * 실패해도 예외를 던지지 않음 — 노션 문제로 관리자 상태 저장이 막히면 안 되므로
 */
export async function syncReservationToNotion(reservation: StoredReservation): Promise<NotionSyncResult> {
  const env = getNotionEnv();
  if (!env) return { kind: "not-configured" };

  const { token } = env;
  try {
    const result = await syncRows(env, reservation);
    if (result.kind === "failed") return result;
    const { kind, pageId } = result;
    const title = notionPageTitle(reservation.request.date);
    if (kind === "skipped" || !pageId) return { kind: "skipped" };
    await refreshPageLists(token, pageId, reservation.request.date);
    return { kind, title };
  } catch (error) {
    // 고객 정보는 남기지 않고 오류 종류만
    const reason = error instanceof NotionError ? `${error.status} ${error.code}` : error instanceof Error ? error.name : "unknown";
    console.error("[notion] 올리기 실패", reason);
    return { kind: "failed", reason };
  }
}

/**
 * 표 줄을 꽃바구니 → 꽃다발 → 그 밖 순으로 (2026-12-02 사용자 요청, 규칙은 lib의 sortNotionRows).
 * 노션은 줄을 옮길 수 없어서 자리가 바뀐 줄의 내용만 다시 씀. 표 아래 이름표·제작 체크도 이 순서를 따름
 */
async function sortTable(token: string, pageId: string) {
  const table = (await listChildren(token, pageId)).find((block) => block.type === "table");
  if (!table) return;
  const rows = (await listChildren(token, table.id)).filter((block) => block.type === "table_row").slice(1);
  const current = rows.map(cellTexts);
  const sorted = sortNotionRows(current);
  for (const [index, block] of rows.entries()) {
    if (JSON.stringify(current[index]) === JSON.stringify(sorted[index])) continue;
    await notionFetch(token, `/blocks/${block.id}`, "PATCH", { table_row: tableRow(sorted[index]).table_row });
  }
}

/** 표 아래 목록들을 표 내용에 맞게 새로 씀 */
async function refreshPageLists(token: string, pageId: string, dateKey: string) {
  await sortTable(token, pageId);
  if (hasContactLists(dateKey)) await refreshContactLists(token, pageId);
  // 표 바로 아래 순서: (토퍼 문구) → 이름표 → 제작 체크 → 연락처 모음 (나중에 넣은 것이 표 바로 아래에 옴)
  await refreshMakeChecklist(token, pageId);
  await refreshNameTags(token, pageId);
  await refreshKindNameTags(token, pageId);
  // 토퍼 문구 모음은 맨 마지막에 넣어 표 바로 아래에 옴
  if (hasContactLists(dateKey)) await refreshTopperList(token, pageId);
  // 입금 전 주문 모음은 가장 마지막 = 표 바로 아래 맨 위 (2026-12-02 사용자 요청)
  await refreshQuoteList(token, pageId, UNPAID_LIST_TITLE, buildUnpaidList);
}

/**
 * 관리자가 받는 날짜를 바꿨을 때 — 예전 날짜 페이지 표에서 이 예약 줄을 지우고 표 아래 목록을 다시 씀 (2026-12-02).
 * 새 날짜 표에 올리는 건 syncReservationToNotion. 예외를 던지지 않음 (실패하면 false)
 */
export async function removeReservationFromNotionDate(reservationId: string, oldDateKey: string): Promise<boolean> {
  const env = getNotionEnv();
  if (!env) return true;
  const { token, parentPageId } = env;
  try {
    const title = notionPageTitle(oldDateKey);
    const dayPage = (await listChildren(token, parentPageId)).find(
      (block) => block.type === "child_page" && block.child_page?.title === title,
    );
    if (!dayPage) return true;
    const table = (await listChildren(token, dayPage.id)).find((block) => block.type === "table");
    if (!table) return true;
    const receipt = formatReceiptNumber(reservationId);
    const rows = (await listChildren(token, table.id)).filter((block) => block.type === "table_row");
    const header = rows[0] ? cellTexts(rows[0]) : [];
    const column = header.indexOf(NOTION_TABLE_HEADERS[NOTION_RECEIPT_COLUMN]);
    const mine = rows.slice(1).filter((block) => cellTexts(block)[column] === receipt);
    if (column < 0 || mine.length === 0) return true;
    for (const block of mine) await notionFetch(token, `/blocks/${block.id}`, "DELETE");
    await refreshPageLists(token, dayPage.id, oldDateKey);
    return true;
  } catch (error) {
    const reason = error instanceof NotionError ? `${error.status} ${error.code}` : error instanceof Error ? error.name : "unknown";
    console.error("[notion] 예전 날짜 줄 지우기 실패", reason);
    return false;
  }
}

/**
 * 손님 신청·취소 뒤 `after()`에서 부름 — 저장된 예약을 다시 읽어 노션 표에 맞춤.
 * 예외를 던지지 않음 (실패하면 관리자 상세 "노션에 다시 올리기"로 다시 올림)
 */
export async function syncReservationToNotionById(id: string): Promise<void> {
  try {
    const reservation = await getReservation(id);
    if (reservation) await syncReservationToNotion(reservation);
  } catch (error) {
    console.error("[notion] 예약 불러오기 실패", error instanceof Error ? error.name : "unknown");
  }
}

/**
 * 예전 칸 순서로 만든 표면 모든 줄(머리글 포함)을 지금 순서로 다시 씀. 이미 지금 순서면 아무것도 안 함.
 * 칸 이름이 달라 옮길 수 없으면 false
 */
async function reorderOldTable(token: string, tableRows: NotionBlock[]) {
  const header = tableRows[0] ? cellTexts(tableRows[0]) : [];
  if (header.every((name, index) => name === NOTION_TABLE_HEADERS[index])) return true;
  const reordered = reorderTableRows(header, tableRows.map(cellTexts));
  if (!reordered) return false;
  for (const [index, block] of tableRows.entries()) {
    await notionFetch(token, `/blocks/${block.id}`, "PATCH", { table_row: tableRow(reordered[index]).table_row });
  }
  return true;
}

/** 표 줄 추가·갱신 — 바뀐 날짜 페이지 id를 돌려줌 */
async function syncRows(
  { token, parentPageId }: { token: string; parentPageId: string },
  reservation: StoredReservation,
): Promise<{ kind: "added" | "updated" | "skipped"; pageId?: string } | { kind: "failed"; reason: string }> {
  const shouldList = NOTION_SYNC_STATUSES.includes(reservation.status);
  const title = notionPageTitle(reservation.request.date);
  const rows = buildNotionRows(reservation);

  const dayPage = (await listChildren(token, parentPageId)).find(
    (block) => block.type === "child_page" && block.child_page?.title === title,
  );
  if (!dayPage) {
    if (!shouldList) return { kind: "skipped" };
    const page: { id: string } = await notionFetch(token, "/pages", "POST", {
      parent: { page_id: parentPageId },
      properties: { title: { title: [{ type: "text", text: { content: title } }] } },
      children: [tableBlock(rows)],
    });
    return { kind: "added", pageId: page.id };
  }

  const table = (await listChildren(token, dayPage.id)).find((block) => block.type === "table");
  if (!table) {
    if (!shouldList) return { kind: "skipped" };
    await notionFetch(token, `/blocks/${dayPage.id}/children`, "PATCH", { children: [tableBlock(rows)] });
    return { kind: "added", pageId: dayPage.id };
  }

  // 예전에 만들어진 표는 칸 수가 다를 수 있음 — 그대로 넣으면 칸이 밀리므로 올리지 않고 알려준다
  const width = table.table?.table_width;
  if (typeof width === "number" && width !== NOTION_TABLE_HEADERS.length) {
    return {
      kind: "failed",
      reason: `노션 "${title}" 페이지의 표 칸이 ${width}개라서 올릴 수 없어요 (지금은 ${NOTION_TABLE_HEADERS.length}개). 그 표를 지우면 새 표로 다시 만들어요.`,
    };
  }

  const tableRows = (await listChildren(token, table.id)).filter((block) => block.type === "table_row");
  // 칸 순서를 바꾼 뒤(예약종류 맨 앞 — 2026-12-02) 예전 순서 표면 모든 줄을 머리글 이름대로 옮겨 다시 씀 (한 번만)
  if (!(await reorderOldTable(token, tableRows))) {
    return { kind: "failed", reason: `노션 "${title}" 페이지 표의 칸 이름이 달라서 올릴 수 없어요. 그 표를 지우면 새 표로 다시 만들어요.` };
  }

  const receipt = formatReceiptNumber(reservation.id);
  const existing = (await listChildren(token, table.id)).filter(
    (block) => block.type === "table_row" && cellTexts(block)[NOTION_RECEIPT_COLUMN] === receipt,
  );
  if (existing.length === 0) {
    if (!shouldList) return { kind: "skipped" };
    await notionFetch(token, `/blocks/${table.id}/children`, "PATCH", { children: rows.map(tableRow) });
    return { kind: "added", pageId: dayPage.id };
  }

  // 취소된 예약은 표에서 줄을 지움 (2026-12-02 사용자 요청 — 예전엔 [취소] 표시로 남겼음). 표 아래 목록은 부르는 쪽이 다시 씀
  if (!shouldList) {
    for (const block of existing) await notionFetch(token, `/blocks/${block.id}`, "DELETE");
    return { kind: "updated", pageId: dayPage.id };
  }

  // 이미 올라간 줄은 순서대로 내용 갱신, 모자라면 뒤에 추가
  for (const [index, block] of existing.entries()) {
    if (!rows[index]) break;
    await notionFetch(token, `/blocks/${block.id}`, "PATCH", { table_row: tableRow(rows[index]).table_row });
  }
  if (rows.length > existing.length) {
    await notionFetch(token, `/blocks/${table.id}/children`, "PATCH", {
      children: rows.slice(existing.length).map(tableRow),
    });
  }
  // 줄이 줄었으면 남는 줄은 지움 (예: 예전엔 초콜릿·쇼핑백이 따로 한 줄이었음)
  for (const block of existing.slice(rows.length)) await notionFetch(token, `/blocks/${block.id}`, "DELETE");
  return { kind: "updated", pageId: dayPage.id };
}
