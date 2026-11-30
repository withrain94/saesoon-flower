import type { ReservationStatus } from "@/types/reservation";

/**
 * 네이버 스마트플레이스 "예약자 관리" 엑셀 ↔ 사이트에 넣은 네이버 예약 맞춰 보기 (2026-11-30 사용자 요청 — 빠짐·중복 막기).
 * 엑셀은 예약자 이름·전화번호가 가려져 있어서 **네이버 예약번호**로만 맞춘다.
 * 엑셀 한 줄 = 예약 하나의 옵션 하나(쇼핑백 등은 줄이 따로) → 예약번호로 묶음.
 * 칸 이름(2026-11-30 받은 파일 기준): 예약번호 · 상태 · 예약자 · 이용일시("26. 12. 4.(금) 오전 8:00") · 가격분류 및 옵션 · 실결제금액 · 예약취소일시
 */

export type NaverExcelBooking = {
  bookingNumber: string;
  /** 네이버 상태 그대로 (확정·취소·이용완료 …) */
  status: string;
  canceled: boolean;
  /** 엑셀에 나온 가려진 이름 (예: 김*수) */
  maskedName: string;
  /** 한국 날짜 YYYY-MM-DD, 못 읽으면 "" */
  date: string;
  /** HH:MM, 못 읽으면 "" */
  time: string;
  /** 이용일시 글자 그대로 (화면에 보여줄 때) */
  whenText: string;
  options: string[];
  paidAmount: number;
};

export type SiteNaverReservation = {
  id: string;
  bookingNumber: string;
  status: ReservationStatus;
  date: string;
  time: string;
  ordererName: string;
};

export type NaverExcelCheck = {
  /** 엑셀 예약 수 (예약번호 기준) */
  excelCount: number;
  /** 엑셀 이용일 범위 */
  range: { from: string; to: string } | null;
  /** ❗ 네이버엔 있는데(취소 아님) 사이트엔 없음 */
  missing: NaverExcelBooking[];
  /** ⚠️ 같은 예약번호가 사이트에 두 번 이상 */
  duplicated: { booking: NaverExcelBooking | null; bookingNumber: string; site: SiteNaverReservation[] }[];
  /** 🔄 네이버에선 취소인데 사이트엔 아직 진행 중 */
  canceledOnNaver: { booking: NaverExcelBooking; site: SiteNaverReservation }[];
  /** 🕐 날짜·시간이 다름 (네이버에서 바꿨을 수 있음) */
  changed: { booking: NaverExcelBooking; site: SiteNaverReservation }[];
  /** ❔ 엑셀 이용일 범위 안의 사이트 네이버 예약인데 엑셀에 없음 */
  siteOnly: SiteNaverReservation[];
  /** ✅ 맞음 (네이버 취소 + 사이트 취소, 또는 네이버 진행 + 사이트 진행·날짜 같음) */
  matchedCount: number;
  /** 네이버에서 취소 + 사이트에도 없음 (넣을 필요 없음) */
  canceledNotEntered: number;
};

const digits = (value: string) => value.replace(/\D/g, "");

/** "26. 12. 4.(금) 오전 8:00" → { date: "2026-12-04", time: "08:00" } */
export function parseNaverWhen(text: string): { date: string; time: string } {
  const match = /(\d{2,4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?[^0-9오]*(?:(오전|오후)\s*)?(\d{1,2}):(\d{2})/.exec(text);
  if (!match) return { date: "", time: "" };
  const [, y, m, d, ampm, hh, mm] = match;
  const year = y.length === 2 ? 2000 + Number(y) : Number(y);
  let hour = Number(hh) % 12;
  if (ampm === "오후") hour += 12;
  if (!ampm) hour = Number(hh);
  const pad = (n: number) => String(n).padStart(2, "0");
  return { date: `${year}-${pad(Number(m))}-${pad(Number(d))}`, time: `${pad(hour)}:${mm}` };
}

/** 엑셀 줄(칸 이름 → 값)들 → 예약번호별로 묶은 네이버 예약 */
export function groupNaverExcelRows(rows: Record<string, string>[]): NaverExcelBooking[] {
  const byNumber = new Map<string, NaverExcelBooking>();
  for (const row of rows) {
    const bookingNumber = digits(row["예약번호"] ?? "");
    if (!bookingNumber) continue;
    const status = (row["상태"] ?? "").trim();
    const canceled = status.includes("취소") || Boolean((row["예약취소일시"] ?? "").trim());
    const option = (row["가격분류 및 옵션"] ?? "").trim();
    const paid = Number(digits(row["실결제금액"] ?? "")) || 0;
    const existing = byNumber.get(bookingNumber);
    if (existing) {
      if (option && !existing.options.includes(option)) existing.options.push(option);
      // 실결제금액이 줄마다 같은 합계로 나오는 파일·옵션별로 나오는 파일 둘 다 있을 수 있어 큰 값을 씀
      existing.paidAmount = Math.max(existing.paidAmount, paid);
      existing.canceled ||= canceled;
      continue;
    }
    const whenText = (row["이용일시"] ?? "").trim();
    byNumber.set(bookingNumber, {
      bookingNumber,
      status,
      canceled,
      maskedName: (row["예약자"] ?? "").trim(),
      ...parseNaverWhen(whenText),
      whenText,
      options: option ? [option] : [],
      paidAmount: paid,
    });
  }
  return [...byNumber.values()];
}

/** 엑셀 예약 ↔ 사이트 네이버 예약 비교 */
export function compareNaverExcel(excel: NaverExcelBooking[], site: SiteNaverReservation[]): NaverExcelCheck {
  const siteByNumber = new Map<string, SiteNaverReservation[]>();
  for (const reservation of site) {
    const list = siteByNumber.get(reservation.bookingNumber) ?? [];
    list.push(reservation);
    siteByNumber.set(reservation.bookingNumber, list);
  }
  const excelByNumber = new Map(excel.map((booking) => [booking.bookingNumber, booking]));

  const result: NaverExcelCheck = {
    excelCount: excel.length,
    range: null,
    missing: [],
    duplicated: [],
    canceledOnNaver: [],
    changed: [],
    siteOnly: [],
    matchedCount: 0,
    canceledNotEntered: 0,
  };

  const dates = excel.map((booking) => booking.date).filter(Boolean).sort();
  if (dates.length) result.range = { from: dates[0], to: dates[dates.length - 1] };

  for (const booking of excel) {
    const found = siteByNumber.get(booking.bookingNumber) ?? [];
    if (found.length === 0) {
      if (booking.canceled) result.canceledNotEntered++;
      else result.missing.push(booking);
      continue;
    }
    if (found.length > 1) {
      result.duplicated.push({ booking, bookingNumber: booking.bookingNumber, site: found });
      continue;
    }
    const [reservation] = found;
    const siteActive = reservation.status !== "canceled";
    if (booking.canceled && siteActive) {
      result.canceledOnNaver.push({ booking, site: reservation });
    } else if (!booking.canceled && siteActive && booking.date && (booking.date !== reservation.date || booking.time !== reservation.time)) {
      result.changed.push({ booking, site: reservation });
    } else {
      result.matchedCount++;
    }
  }

  // 엑셀에 없는 예약번호가 사이트에 두 번 들어간 것도 중복으로
  for (const [bookingNumber, list] of siteByNumber) {
    if (list.length > 1 && !excelByNumber.has(bookingNumber)) result.duplicated.push({ booking: null, bookingNumber, site: list });
  }

  if (result.range) {
    const { from, to } = result.range;
    result.siteOnly = site.filter(
      (reservation) =>
        !excelByNumber.has(reservation.bookingNumber) &&
        reservation.status !== "canceled" &&
        reservation.date >= from &&
        reservation.date <= to &&
        (siteByNumber.get(reservation.bookingNumber)?.length ?? 0) === 1,
    );
  }

  const byWhen = <T extends { date: string; time: string }>(a: T, b: T) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`);
  result.missing.sort(byWhen);
  result.siteOnly.sort(byWhen);
  return result;
}
