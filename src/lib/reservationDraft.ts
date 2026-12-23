import { chocolates } from "@/data/chocolates";
import { allProducts } from "@/data/products";
import { receiveMethods } from "@/data/reservationOptions";
import { addDaysToKey } from "@/lib/date";
import { hasBookableSlot, isSlotBookable, slotAudienceOf, type Now } from "@/lib/time";
import type { ReceiveMethod, Selection, UnitDetail } from "@/types/reservation";

/**
 * 작성하던 예약 이어서 하기 · 지난 예약 정보로 미리 채우기 (2026-12-23 — 천안 새순 예약 사이트에서 가져온 장점).
 * 손님 휴대폰(브라우저) 안에만 저장 — 서버로 보내지 않음. 순수 함수만 두고, 저장·읽기는 useReservation이 함
 */

export const DRAFT_STORAGE_KEY = "saesoon-reservation-draft";
export const ORDERER_STORAGE_KEY = "saesoon-last-orderer";
/** 작성하던 예약은 3일 지나면 버림 (날짜·가격이 바뀌었을 수 있어서) */
export const DRAFT_MAX_AGE_DAYS = 3;

export type OrdererMemory = { name: string; phone: string };

export type ReservationDraft = {
  v: 1;
  /** 저장한 날 (한국 날짜 YYYY-MM-DD) */
  savedOn: string;
  selection: Selection;
  unitDetails: Record<string, UnitDetail>;
  orderer: OrdererMemory;
  receiveMethod: ReceiveMethod;
  forEvent: boolean | null;
  graduationTopper: boolean;
};

const productIds = new Set(allProducts.map((product) => product.id as string));
const chocolateIds = new Set(chocolates.map((chocolate) => chocolate.id as string));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** 지금 팔지 않는 상품·없어진 상품은 빼고, 수량은 1 이상 정수만 */
function cleanQuantities(value: unknown, known: Set<string>) {
  const result: Record<string, number> = {};
  if (!isRecord(value)) return result;
  for (const [id, quantity] of Object.entries(value)) {
    if (known.has(id) && typeof quantity === "number" && Number.isInteger(quantity) && quantity > 0) {
      result[id] = quantity;
    }
  }
  return result;
}

function cleanText(value: unknown, max = 100) {
  return typeof value === "string" ? value.slice(0, max) : "";
}

/** 저장해 둔 글 → 작성하던 예약 (망가졌거나 오래됐거나 담은 꽃이 없으면 null) */
export function parseDraft(raw: string | null, now: Now): ReservationDraft | null {
  if (!raw) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data) || data.v !== 1 || typeof data.savedOn !== "string") return null;
  if (data.savedOn < addDaysToKey(now.dateKey, -DRAFT_MAX_AGE_DAYS) || data.savedOn > now.dateKey) return null;

  const selection = isRecord(data.selection) ? data.selection : {};
  const quantities = cleanQuantities(selection.quantities, productIds);
  if (Object.keys(quantities).length === 0) return null;

  const orderer = isRecord(data.orderer) ? data.orderer : {};
  const receiveMethod = receiveMethods.includes(data.receiveMethod as ReceiveMethod)
    ? (data.receiveMethod as ReceiveMethod)
    : receiveMethods[0];

  return {
    v: 1,
    savedOn: data.savedOn,
    selection: {
      quantities,
      chocolates: cleanQuantities(selection.chocolates, chocolateIds),
      date: typeof selection.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(selection.date) ? selection.date : null,
      time: typeof selection.time === "string" && /^\d{2}:\d{2}$/.test(selection.time) ? selection.time : null,
    },
    // 받는 분·메시지 칸은 모양이 맞는 것만 (상품 칸 key가 없어진 것은 화면에서 그냥 안 쓰임)
    unitDetails: isRecord(data.unitDetails)
      ? (Object.fromEntries(
          Object.entries(data.unitDetails).filter(
            ([, detail]) => isRecord(detail) && isRecord(detail.recipient) && isRecord(detail.message) && isRecord(detail.topper),
          ),
        ) as Record<string, UnitDetail>)
      : {},
    orderer: { name: cleanText(orderer.name, 40), phone: cleanText(orderer.phone, 30) },
    receiveMethod,
    forEvent: typeof data.forEvent === "boolean" ? data.forEvent : null,
    graduationTopper: data.graduationTopper === true,
  };
}

/** 이어서 할 때 — 지금은 못 고르는 날짜·시간은 비움 (다시 고르게) */
export function withBookableSchedule(draft: ReservationDraft, now: Now): Selection {
  const { date, time } = draft.selection;
  if (date === null || !hasBookableSlot(date, now, "any")) return { ...draft.selection, date: null, time: null };
  if (time !== null && !isSlotBookable(time, date, now, slotAudienceOf(draft.forEvent))) {
    return { ...draft.selection, time: null };
  }
  return draft.selection;
}

/** 지난 예약 때 적은 예약자 성함·연락처 */
export function parseOrdererMemory(raw: string | null): OrdererMemory | null {
  if (!raw) return null;
  try {
    const data: unknown = JSON.parse(raw);
    if (!isRecord(data)) return null;
    const name = cleanText(data.name, 40).trim();
    const phone = cleanText(data.phone, 30).trim();
    return name && phone ? { name, phone } : null;
  } catch {
    return null;
  }
}
