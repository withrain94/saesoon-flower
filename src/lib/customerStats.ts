import { formatAdminItemName } from "@/lib/adminFormat";
import { getInstituteEvent, toKoreanMobile } from "@/lib/autoSms";
import { deliveryFeeOf } from "@/lib/deliveryQuote";
import { getSlotHour, toNowInTimeZone } from "@/lib/time";
import type { StoredReservation } from "@/types/reservation";

/**
 * 관리자 "고객 분석" (2026-11-30 사용자 요청 — 재구매·신규 고객 등 마케팅 분석). 화면은 app/admin/stats.
 * 고객 = 예약자 휴대폰 번호(숫자만). 취소 예약은 뺌. 달은 예약을 접수한 달(한국 시각).
 */

export type BookingSource = "site" | "naver" | "store";

export const bookingSourceLabels: Record<BookingSource, string> = { site: "사이트", naver: "네이버", store: "매장" };

const WEEKDAYS = ["일", "월", "화", "수", "목", "금", "토"];

export function bookingSourceOf(reservation: Pick<StoredReservation, "request" | "adminMemo">): BookingSource {
  if (reservation.request.naver) return "naver";
  if ((reservation.adminMemo ?? "").startsWith("📞 매장 예약")) return "store";
  return "site";
}

/** 같은 사람을 알아보는 열쇠 — 한국 휴대폰은 +8210…, 아니면 숫자만 */
export function customerKey(phone: string) {
  return toKoreanMobile(phone) ?? phone.replace(/\D/g, "");
}

const monthOf = (iso: string) => toNowInTimeZone(new Date(iso)).dateKey.slice(0, 7);

export type CustomerRow = {
  key: string;
  name: string;
  phone: string;
  orders: number;
  total: number;
  firstDate: string;
  lastDate: string;
  sources: BookingSource[];
  /** 가장 최근 예약에서 할인·이벤트 문자 수신에 동의했는지 */
  marketingAgreed: boolean;
};

export type MonthRow = {
  monthKey: string;
  reservations: number;
  revenue: number;
  customers: number;
  /** 이 달에 처음 예약한 고객 */
  newCustomers: number;
  /** 전에 예약한 적 있는 고객 */
  returningCustomers: number;
  /** 전에 예약한 적 있는 고객이 낸 예약 수 (같은 달 안 재주문도 포함) */
  repeatOrders: number;
};

export type CountRow = { label: string; count: number; revenue: number };

export type CustomerStats = {
  reservations: number;
  revenue: number;
  customers: number;
  repeatCustomers: number;
  marketingAgreed: number;
  months: MonthRow[];
  sources: CountRow[];
  kinds: CountRow[];
  products: CountRow[];
  weekdays: CountRow[];
  hours: CountRow[];
  /** 꽃을 받은 분(예약자 본인 아님) 중 나중에 직접 예약한 분 */
  recipients: number;
  recipientsWhoOrdered: number;
  /** 접수 → 받는 날 (일) 중간값 */
  medianLeadDays: number | null;
  /** 두 번 이상 예약한 고객 (주문 횟수·금액 많은 순) */
  repeatList: CustomerRow[];
  firstReservationDate: string | null;
};

function addCount(map: Map<string, CountRow>, label: string, revenue: number) {
  const row = map.get(label) ?? { label, count: 0, revenue: 0 };
  row.count += 1;
  row.revenue += revenue;
  map.set(label, row);
}

const byCount = (map: Map<string, CountRow>) => [...map.values()].sort((a, b) => b.count - a.count || b.revenue - a.revenue);

export function buildCustomerStats(all: StoredReservation[]): CustomerStats {
  const reservations = all
    .filter((reservation) => reservation.status !== "canceled")
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt));

  const customers = new Map<string, CustomerRow>();
  const months = new Map<string, MonthRow & { seen: Set<string> }>();
  const sources = new Map<string, CountRow>();
  const kinds = new Map<string, CountRow>();
  const products = new Map<string, CountRow>();
  const weekdays = new Map<string, CountRow>(WEEKDAYS.map((day) => [day, { label: day, count: 0, revenue: 0 }]));
  const hours = new Map<string, CountRow>();
  const firstOrderAt = new Map<string, string>();
  const leads: number[] = [];

  for (const reservation of reservations) {
    const { request } = reservation;
    const key = customerKey(request.ordererPhone);
    // 카카오퀵 배송비는 매출이 아니라서 뺌 (2026-12-30 사용자 요청 A안)
    const price = request.totalPrice - deliveryFeeOf(request);
    const source = bookingSourceOf(reservation);

    // 고객
    const customer = customers.get(key);
    if (customer) {
      customer.orders += 1;
      customer.total += price;
      customer.name = request.ordererName;
      customer.phone = request.ordererPhone;
      if (request.date < customer.firstDate) customer.firstDate = request.date;
      if (request.date > customer.lastDate) customer.lastDate = request.date;
      if (!customer.sources.includes(source)) customer.sources.push(source);
      customer.marketingAgreed = request.marketingAgreed === true;
    } else {
      customers.set(key, {
        key,
        name: request.ordererName,
        phone: request.ordererPhone,
        orders: 1,
        total: price,
        firstDate: request.date,
        lastDate: request.date,
        sources: [source],
        marketingAgreed: request.marketingAgreed === true,
      });
      firstOrderAt.set(key, reservation.createdAt);
    }

    // 달별 신규·재구매
    const monthKey = monthOf(reservation.createdAt);
    const month = months.get(monthKey) ?? {
      monthKey,
      reservations: 0,
      revenue: 0,
      customers: 0,
      newCustomers: 0,
      returningCustomers: 0,
      repeatOrders: 0,
      seen: new Set<string>(),
    };
    month.reservations += 1;
    month.revenue += price;
    // 이 예약 전에 같은 고객 예약이 있었으면 재주문 (같은 달 안이어도)
    if (customer) month.repeatOrders += 1;
    if (!month.seen.has(key)) {
      month.seen.add(key);
      month.customers += 1;
      if (monthOf(firstOrderAt.get(key)!) === monthKey) month.newCustomers += 1;
      else month.returningCustomers += 1;
    }
    months.set(monthKey, month);

    addCount(sources, bookingSourceLabels[source], price);
    addCount(kinds, getInstituteEvent(request) ? "인재개발원 행사 꽃" : request.receiveMethod === "delivery" ? "일반 배송" : "픽업", price);
    for (const item of request.items) {
      for (let count = 0; count < item.quantity; count += 1) addCount(products, formatAdminItemName(item), item.price);
    }
    const weekday = WEEKDAYS[new Date(`${request.date}T12:00:00+09:00`).getUTCDay()];
    addCount(weekdays, weekday, price);
    addCount(hours, `${getSlotHour(request.time)}시`, price);

    const at = new Date(`${request.date}T${request.time}:00+09:00`).getTime();
    leads.push((at - new Date(reservation.createdAt).getTime()) / 86_400_000);
  }

  // 꽃을 받은 분 → 나중에 직접 예약
  const recipients = new Map<string, string>();
  for (const reservation of reservations) {
    const ordererKey = customerKey(reservation.request.ordererPhone);
    for (const delivery of reservation.request.deliveries) {
      const phone = delivery.recipientPhone.trim() ? toKoreanMobile(delivery.recipientPhone) : null;
      if (!phone || phone === ordererKey) continue;
      const first = recipients.get(phone);
      if (!first || reservation.createdAt < first) recipients.set(phone, reservation.createdAt);
    }
  }
  let recipientsWhoOrdered = 0;
  for (const [phone, receivedAt] of recipients) {
    const ordered = reservations.some(
      (reservation) => customerKey(reservation.request.ordererPhone) === phone && reservation.createdAt > receivedAt,
    );
    if (ordered) recipientsWhoOrdered += 1;
  }

  leads.sort((a, b) => a - b);
  const customerList = [...customers.values()];
  const hourOrder = (row: CountRow) => Number.parseInt(row.label, 10);

  return {
    reservations: reservations.length,
    revenue: reservations.reduce((sum, reservation) => sum + reservation.request.totalPrice - deliveryFeeOf(reservation.request), 0),
    customers: customerList.length,
    repeatCustomers: customerList.filter((customer) => customer.orders >= 2).length,
    marketingAgreed: customerList.filter((customer) => customer.marketingAgreed).length,
    months: [...months.values()]
      .map((month): MonthRow => ({
        monthKey: month.monthKey,
        reservations: month.reservations,
        revenue: month.revenue,
        customers: month.customers,
        newCustomers: month.newCustomers,
        returningCustomers: month.returningCustomers,
        repeatOrders: month.repeatOrders,
      }))
      .sort((a, b) => b.monthKey.localeCompare(a.monthKey)),
    sources: byCount(sources),
    kinds: byCount(kinds),
    products: byCount(products),
    weekdays: [...weekdays.values()],
    hours: [...hours.values()].sort((a, b) => hourOrder(a) - hourOrder(b)),
    recipients: recipients.size,
    recipientsWhoOrdered,
    medianLeadDays: leads.length > 0 ? leads[Math.floor(leads.length / 2)] : null,
    repeatList: customerList
      .filter((customer) => customer.orders >= 2)
      .sort((a, b) => b.orders - a.orders || b.total - a.total),
    firstReservationDate: reservations[0] ? toNowInTimeZone(new Date(reservations[0].createdAt)).dateKey : null,
  };
}
