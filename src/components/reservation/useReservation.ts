import { useEffect, useState } from "react";
import { useLocale, useT } from "@/hooks/useLocale";
import { useNow } from "@/hooks/useNow";
import { removeStoredText, useStoredText, writeStoredText } from "@/hooks/useStoredText";
import {
  DRAFT_STORAGE_KEY,
  ORDERER_STORAGE_KEY,
  parseDraft,
  parseOrdererMemory,
  withBookableSchedule,
  type ReservationDraft,
} from "@/lib/reservationDraft";
import { buildReservationRequest } from "@/lib/reservationRequest";
import {
  emptySelection,
  hasChocolate,
  getMinPriceConflict,
  getSalePeriodConflict,
  getSelectionIssue,
  isScheduleBookable,
  summarizeSelection,
  withChocolateQuantity,
  withQuantity,
} from "@/lib/selection";
import { receiveMethods } from "@/data/reservationOptions";
import { hasBookableSlot, isSlotBookable, slotAudienceOf, toNowInTimeZone } from "@/lib/time";
import { submitReservation } from "@/server/actions/reservation";
import { quoteDeliveryFee, type DeliveryQuoteResponse } from "@/server/actions/deliveryQuote";
import { getEventOn } from "@/data/events";
import { deliveryQuoteKey, isPickupTimeAllowed, pickupTimeOptions, quoteAddresses, quoteAddressTotals } from "@/lib/deliveryQuote";
import { fullRecipientAddress, needsDeliveryAddress } from "@/lib/units";
import {
  defaultUnitDetail,
  getOrderUnits,
  isEmptyMessage,
  isEmptyRecipient,
  isEmptyTopper,
  resolveUnits,
  type OrdererContact,
  type ResolvedUnit,
} from "@/lib/units";
import type {
  ReceiveMethod,
  Recipient,
  ReservationRequest,
  Selection,
  Topper,
  UnitDetail,
  UnitMessage,
} from "@/types/reservation";
import { DELIVERY_QUOTE_ID, issueSection, scrollToSection, SECTION } from "./sections";
import { isUserCancel, openTossCheckout, rememberPendingPayment } from "./tossCheckout";

/** 저장이 끝난 예약 — 접수 id + 서버에서 다시 검사·계산한 내용 */
export type SubmittedReservation = {
  id: string;
  request: ReservationRequest;
  /** 계좌이체 입금 기한(ISO) — 지나면 자동 취소 (lib/autoCancel). 대상이 아니면 null */
  paymentDeadline: string | null;
};

/** 온라인 결제 예약이면 결제창이 바로 열림 — 손님이 닫으면 완료 화면의 [결제하기]로 다시 */

/** 상품 1개 칸에서 할 수 있는 동작 */
export type UnitActions = {
  setSameRecipient: (unit: ResolvedUnit, same: boolean) => void;
  /** 받는 분 성함·연락처를 예약자와 같게 */
  setSameAsOrderer: (unit: ResolvedUnit, same: boolean) => void;
  setRecipient: (unit: ResolvedUnit, patch: Partial<Recipient>) => void;
  setTopper: (unit: ResolvedUnit, patch: Partial<Topper>) => void;
  setSameMessage: (unit: ResolvedUnit, same: boolean) => void;
  setMessage: (unit: ResolvedUnit, patch: Partial<UnitMessage>) => void;
  /** 모든 상품의 받는 분·메시지를 한 번에 "앞과 같음"(true) 또는 "따로 입력"(false)으로 */
  setAllSame: (same: boolean) => void;
};

/** 예약 페이지의 모든 상태와 동작을 한 곳에서 관리 */
/** tossReview: 토스 심사용 주소(?toss=test)로 들어와 시험 결제창을 쓰는지 — 서버가 시험 키일 때만 온라인 결제를 켜는 데 씀 */
/** 신청서 카카오퀵 배송비 칸에 넘기는 값 */
export type DeliveryQuoteState = {
  pickupOptions: { time: string; minutesBefore: number }[];
  pickupTime: string | null;
  setPickupTime: (time: string) => void;
  hasAddress: boolean;
  hasSchedule: boolean;
  result: DeliveryQuoteResponse | null;
  stale: boolean;
  quoting: boolean;
  calculate: () => Promise<void>;
  orderTotal: number;
  testMode: boolean;
};

/** 카카오퀵 배송비 (2026-12-29) — active: 신청서에 배송비 칸을 보일지, review: 시험 서버(?quick=test) 화면인지 */
export type QuickQuoteMode = { active: boolean; review: boolean };

export function useReservation(tossReview = false, quick: QuickQuoteMode = { active: false, review: false }) {
  const now = useNow();
  const locale = useLocale();
  const t = useT();
  const [selection, setSelection] = useState<Selection>(emptySelection);
  /** 상품 1개 단위(OrderUnit.key)별 받는 분·메시지 */
  const [unitDetails, setUnitDetails] = useState<Record<string, UnitDetail>>({});
  /** 예약자 성함·연락처 — 받는 분 "예약자와 같음"에 바로 반영되도록 상태로 둠 */
  const [ordererState, setOrdererState] = useState<OrdererContact>({ name: "", phone: "" });
  /** 손님이 예약자 칸을 직접 고쳤거나 작성하던 예약을 불러왔으면 true — 그 전엔 지난 예약 정보로 미리 채움 */
  const [ordererTouched, setOrdererTouched] = useState(false);
  /** 지난 예약 때 적은 성함·연락처 (이 휴대폰에만 저장, 2026-12-23 천안 새순 사이트 장점) */
  const savedOrderer = parseOrdererMemory(useStoredText(ORDERER_STORAGE_KEY));
  const orderer = ordererTouched ? ordererState : (savedOrderer ?? ordererState);
  /** 작성하던 예약 이어서 하기 — 이어서 하기·새로 시작을 고르거나 새로 담기 시작하면 true (더 안 물어봄) */
  const [draftDecided, setDraftDecided] = useState(false);
  const storedDraft = useStoredText(DRAFT_STORAGE_KEY);
  /** 받는 방법 — 매장 픽업 / 배송 */
  const [receiveMethod, setReceiveMethod] = useState<ReceiveMethod>(receiveMethods[0]);
  /** 특별한 날 고른 경우 "승진식 꽃인가요?" 답 (null = 아직 안 고름) — true일 때만 토퍼 칸 */
  const [forEvent, setForEvent] = useState<boolean | null>(null);
  /** 졸업토퍼 받기 체크 (2026-12-15 사용자 요청) — 졸업 기간 날짜 + 토퍼 꽂는 꽃이 있으면 신청서에 학교 칸 */
  const [graduationTopper, setGraduationTopper] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  /** 저장 완료된 예약 한 건 (null = 아직 제출 전) */
  const [reservation, setReservation] = useState<SubmittedReservation | null>(null);
  /** 저장 중이면 true — 버튼을 막아 두 번 저장되지 않게 */
  const [submitting, setSubmitting] = useState(false);
  /** 저장 실패 안내 (고객 언어) */
  const [submitError, setSubmitError] = useState<string | null>(null);
  /**
   * 초콜릿을 하나도 안 담고 예약하기를 누르면 한 번만 물어보는 창 (담긴 신청서 내용을 들고 있음).
   * null = 안 떠 있음 (2026-10-12 사용자 요청)
   */
  const [chocolatePrompt, setChocolatePrompt] = useState<FormData | null>(null);
  /** 이미 한 번 물어봤으면 다시 묻지 않음 */
  const [chocolateAsked, setChocolateAsked] = useState(false);
  /** 카카오퀵 픽업 시간 (손님이 고른 값 — 못 고르는 값이 되면 기본값 1시간 전으로) */
  const [pickupChoice, setPickupChoice] = useState<string | null>(null);
  /** 마지막 배송비 계산 결과 + 그때의 주소·시간·금액 (key가 지금과 다르면 다시 계산해야 함) */
  const [quoteState, setQuoteState] = useState<{ key: string; result: DeliveryQuoteResponse } | null>(null);
  const [quoting, setQuoting] = useState(false);

  // 토퍼 칸은 특별한 날 + "승진식 꽃이에요"를 골랐을 때만
  const units = resolveUnits(getOrderUnits(selection), unitDetails, forEvent ? selection.date : null, orderer);

  // 카카오퀵 배송비 칸 — 배송 + 행사 꽃(매장이 직접 전달) 아님 + 꽃다발·꽃바구니 등 배송지 상품이 있을 때
  const summary = summarizeSelection(selection, t);
  const eventFlower =
    forEvent === true && selection.date !== null && (getEventOn(selection.date)?.topperCategories.length ?? 0) > 0;
  const addressUnits = units.filter((target) => needsDeliveryAddress(receiveMethod, target.unit.product.category));
  const quoteShown = quick.active && receiveMethod === "delivery" && !eventFlower && addressUnits.length > 0;
  const quoteDeliveries = addressUnits.map((target) => ({
    category: target.unit.product.category,
    recipientAddress: fullRecipientAddress(target.recipient),
    price: target.unit.product.price,
  }));
  const quoteAddressList = quoteAddresses(quoteDeliveries);
  // 배송지마다 꽃 금액 — 10만원 무료배송·새순 부담은 배송지 한 곳 기준 (2027-01-01 사용자 요청)
  const quoteTotals = quoteAddressTotals(quoteDeliveries, summary.totalPrice);
  const pickupOptions =
    selection.date !== null && selection.time !== null && now !== null
      ? pickupTimeOptions(selection.time).filter((option) =>
          isPickupTimeAllowed(selection.date!, selection.time!, option.time, now),
        )
      : [];
  const pickupTime = pickupOptions.some((option) => option.time === pickupChoice)
    ? pickupChoice
    : (pickupOptions[0]?.time ?? null);
  const quoteKey = deliveryQuoteKey({
    addresses: quoteAddressList.map((address, index) => `${address}#${quoteTotals[index]}`),
    date: selection.date,
    time: selection.time,
    pickupTime,
    orderTotal: summary.totalPrice,
  });
  const currentQuote = quoteState?.key === quoteKey ? quoteState.result : null;
  const quoteReady = quoteShown && quoteAddressList.length > 0 && pickupTime !== null;

  async function calculateDeliveryFee() {
    if (!quoteReady || quoting || selection.date === null || selection.time === null || pickupTime === null) return;
    const key = quoteKey;
    setQuoting(true);
    try {
      const result = await quoteDeliveryFee({
        date: selection.date,
        time: selection.time,
        pickupTime,
        addresses: quoteAddressList,
        orderTotal: summary.totalPrice,
        addressTotals: quoteTotals,
        quickReview: quick.review,
      });
      setQuoteState({ key, result });
    } catch {
      setQuoteState({ key, result: { ok: false, reason: "failed" } });
    } finally {
      setQuoting(false);
    }
  }

  function setOrderer(patch: Partial<OrdererContact>) {
    if (ordererTouched) {
      setOrdererState((current) => ({ ...current, ...patch }));
    } else {
      setOrdererState({ ...orderer, ...patch });
      setOrdererTouched(true);
    }
  }

  /** 미리 채운 지난 예약 정보 지우기 (다른 사람 이름으로 예약할 때) */
  function forgetSavedOrderer() {
    removeStoredText(ORDERER_STORAGE_KEY);
    setOrdererState({ name: "", phone: "" });
    setOrdererTouched(true);
  }

  const isSelectionEmpty =
    Object.keys(selection.quantities).length === 0 && Object.keys(selection.chocolates).length === 0;
  /** 첫 화면 "작성하던 예약이 있어요" — 아직 아무것도 안 담았을 때만 */
  const draftOffer = !draftDecided && isSelectionEmpty && now !== null ? parseDraft(storedDraft, now) : null;

  function resumeDraft(draft: ReservationDraft) {
    setDraftDecided(true);
    setSelection(now ? withBookableSchedule(draft, now) : { ...draft.selection, date: null, time: null });
    setUnitDetails(draft.unitDetails);
    setOrdererState(draft.orderer.name || draft.orderer.phone ? draft.orderer : orderer);
    setOrdererTouched(true);
    setReceiveMethod(draft.receiveMethod);
    setForEvent(draft.forEvent);
    setGraduationTopper(draft.graduationTopper);
  }

  function discardDraft() {
    setDraftDecided(true);
    removeStoredText(DRAFT_STORAGE_KEY);
  }

  // 담은 꽃이 있으면 작성 중인 내용을 이 휴대폰에 저장 — 창을 닫았다가 다시 와도 이어서 (예약이 끝나면 지움)
  useEffect(() => {
    if (reservation !== null || Object.keys(selection.quantities).length === 0) return;
    const draft: ReservationDraft = {
      v: 1,
      savedOn: toNowInTimeZone(new Date()).dateKey,
      selection,
      unitDetails,
      orderer: ordererTouched ? ordererState : { name: "", phone: "" },
      receiveMethod,
      forEvent,
      graduationTopper,
    };
    writeStoredText(DRAFT_STORAGE_KEY, JSON.stringify(draft), { notify: false });
  }, [reservation, selection, unitDetails, ordererTouched, ordererState, receiveMethod, forEvent, graduationTopper]);

  function setQuantity(productId: string, quantity: number) {
    setDraftDecided(true);
    setSelection((current) => ({
      ...current,
      quantities: withQuantity(current.quantities, productId, quantity),
    }));
  }

  /** 초콜릿 수량 — 꽃과 달리 받는 분·메시지 칸을 만들지 않음 */
  function setChocolateQuantity(chocolateId: string, quantity: number) {
    setDraftDecided(true);
    setSelection((current) => ({
      ...current,
      chocolates: withChocolateQuantity(current.chocolates, chocolateId, quantity),
    }));
  }

  function setSchedule(patch: Pick<Selection, "date" | "time">) {
    setSelection((current) => ({ ...current, ...patch }));
  }

  /** "같음"을 풀 때 쓸 값: 직접 적어둔 값이 있으면 그대로, 없으면 지금 보이던(앞 상품) 값 */
  function separateValues(target: ResolvedUnit, detail: UnitDetail): Pick<UnitDetail, "recipient" | "topper" | "message"> {
    return {
      recipient: isEmptyRecipient(detail.recipient) ? target.recipient : detail.recipient,
      topper: isEmptyTopper(detail.topper) ? target.topper : detail.topper,
      message: isEmptyMessage(detail.message, target.unit.product) ? target.message : detail.message,
    };
  }

  /** 최신 상태를 기준으로 한 칸의 입력값을 바꿈 (빠르게 입력해도 값이 섞이지 않게) */
  function updateUnit({ unit }: ResolvedUnit, change: (detail: UnitDetail) => Partial<UnitDetail>) {
    setUnitDetails((current) => {
      const detail = current[unit.key] ?? defaultUnitDetail(unit.product);
      return { ...current, [unit.key]: { ...detail, ...change(detail) } };
    });
  }

  const unitActions: UnitActions = {
    setSameRecipient: (target, same) =>
      updateUnit(target, (detail) => {
        if (same) return { sameRecipient: true };
        const { recipient, topper } = separateValues(target, detail);
        return { sameRecipient: false, recipient, topper };
      }),
    setSameAsOrderer: (target, same) => updateUnit(target, () => ({ sameAsOrderer: same })),
    setRecipient: (target, patch) =>
      updateUnit(target, (detail) => ({ recipient: { ...detail.recipient, ...patch } })),
    setTopper: (target, patch) => updateUnit(target, (detail) => ({ topper: { ...detail.topper, ...patch } })),
    setSameMessage: (target, same) =>
      updateUnit(target, (detail) =>
        same
          ? { sameMessage: true }
          : { sameMessage: false, message: separateValues(target, detail).message },
      ),
    setMessage: (target, patch) =>
      updateUnit(target, (detail) => ({ message: { ...detail.message, ...patch } })),
    setAllSame: (same) =>
      setUnitDetails((current) => {
        const next = { ...current };
        for (const target of units) {
          const detail = next[target.unit.key] ?? defaultUnitDetail(target.unit.product);
          next[target.unit.key] = same
            ? { ...detail, sameRecipient: true, sameMessage: true }
            : { ...detail, sameRecipient: false, sameMessage: false, ...separateValues(target, detail) };
        }
        return next;
      }),
  };

  /** 상품·날짜·시간에 빠진 게 있으면 그 칸으로 보내고 true */
  function stopForSelectionIssue(submitNow: ReturnType<typeof toNowInTimeZone>) {
    const issue = getSelectionIssue(selection, submitNow, forEvent);
    if (!issue) return false;
    if (selection.date && !isScheduleBookable(selection, submitNow, forEvent)) {
      const dateStillOpen = hasBookableSlot(selection.date, submitNow, "any");
      setSchedule({ date: dateStillOpen ? selection.date : null, time: null });
    }
    setShowErrors(true);
    scrollToSection(issueSection[issue]);
    return true;
  }

  /**
   * [예약하기]를 누른 순간, 브라우저의 신청서 검사(성함 칸 "입력란을 작성하세요")보다 먼저
   * 상품·날짜·시간을 확인 — 날짜를 안 골랐는데 맨 아래 성함 칸으로 가 버리던 문제 (2026-12-23)
   * true면 신청서 제출을 멈춤
   */
  function checkSelectionFirst() {
    if (submitting) return false;
    setSubmitError(null);
    return stopForSelectionIssue(toNowInTimeZone(new Date()));
  }

  /** 신청서 기본 검증(필수 입력·형식) 통과 후 호출 → 서버에서 다시 검사하고 저장 */
  async function submit(formData: FormData) {
    if (submitting) return;
    setSubmitError(null);

    // 제출 순간의 시각으로 다시 확인 (페이지를 오래 열어둔 경우 대비)
    const submittedAt = new Date();
    const submitNow = toNowInTimeZone(submittedAt);
    if (stopForSelectionIssue(submitNow)) return;

    // 초콜릿을 하나도 안 담았으면 한 번만 물어보고 멈춤 ("이대로 예약"을 누르면 다시 이 함수로 돌아옴)
    if (!chocolateAsked && !hasChocolate(selection)) {
      setChocolateAsked(true);
      setChocolatePrompt(formData);
      return;
    }

    // 카카오퀵 배송비를 계산하지 않았으면 배송비 칸으로 (계산 실패는 그대로 진행 — 매장이 문자로 안내)
    if (quoteReady && currentQuote === null) {
      setSubmitError(t.deliveryQuote.needQuote);
      document.getElementById(DELIVERY_QUOTE_ID)?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }

    const request = buildReservationRequest(selection, units, formData, submittedAt, locale);
    setSubmitting(true);
    try {
      const result = await submitReservation({
        ...request,
        ...(tossReview ? { tossReview: true } : {}),
        ...(quick.review ? { quickReview: true } : {}),
        ...(quoteReady
          ? { deliveryPickupTime: pickupTime, deliveryFeeShown: currentQuote?.ok ? currentQuote.quote.fee : null }
          : {}),
      });
      if (!result.ok) {
        setSubmitError(result.message);
        return;
      }
      setReservation({ id: result.id, request: result.request, paymentDeadline: result.paymentDeadline });
      // 예약 끝 — 작성하던 내용은 지우고, 다음 예약 때 성함·연락처를 미리 채우도록 기억
      removeStoredText(DRAFT_STORAGE_KEY);
      writeStoredText(
        ORDERER_STORAGE_KEY,
        JSON.stringify({ name: result.request.ordererName, phone: result.request.ordererPhone }),
        { notify: false },
      );
      scrollToSection(SECTION.reserve);
      if (result.toss) {
        rememberPendingPayment({ reservationId: result.id, phone: result.request.ordererPhone });
        try {
          await openTossCheckout(result.toss);
        } catch (error) {
          // 손님이 결제창을 닫은 경우는 조용히 — 완료 화면에 [결제하기] 버튼이 있음
          if (!isUserCancel(error)) console.error("[toss] 결제창을 열지 못했어요", error);
        }
      }
    } catch {
      // 인터넷 끊김 등 서버에 닿지 못한 경우
      setSubmitError(t.submit.failed);
    } finally {
      setSubmitting(false);
    }
  }

  /** 물어보는 창에서 "예약하기" — 그 사이 담은 초콜릿까지 넣어 저장 */
  function submitFromChocolatePrompt() {
    const formData = chocolatePrompt;
    setChocolatePrompt(null);
    if (formData) void submit(formData);
  }

  const issue = getSelectionIssue(selection, now, forEvent);

  /** "행사 꽃인가요?" 답을 바꾸면 그 답으로 못 고르는 시간은 풀어 줌 (예: 일반 오후 3시 → 행사 꽃은 아침 8시만) */
  function changeForEvent(value: boolean) {
    setForEvent(value);
    const { date, time } = selection;
    if (date !== null && time !== null && now !== null && !isSlotBookable(time, date, now, slotAudienceOf(value))) {
      setSchedule({ date, time: null });
    }
  }

  return {
    now,
    selection,
    setQuantity,
    setSchedule,
    units,
    unitActions,
    orderer,
    setOrderer,
    receiveMethod,
    setReceiveMethod,
    chocolateQuantities: selection.chocolates,
    setChocolateQuantity,
    /** 초콜릿을 안 담고 예약하기를 눌렀을 때 뜨는 창 */
    chocolatePromptOpen: chocolatePrompt !== null,
    closeChocolatePrompt: () => setChocolatePrompt(null),
    submitFromChocolatePrompt,
    forEvent,
    setForEvent: changeForEvent,
    graduationTopper,
    setGraduationTopper,
    /** 담은 상품이 고른 날짜에 안 될 때 안내(졸업시즌 최소 금액·기간 한정 상품) — 제출 전에도 바로 보여줌 */
    priceConflict: getMinPriceConflict(selection, t) ?? getSalePeriodConflict(selection, t),
    /** 제출을 시도한 뒤에만 보여줄 미선택 항목 */
    visibleIssue: showErrors ? issue : null,
    summary,
    /** 카카오퀵 배송비 칸 (안 보이면 null) */
    deliveryQuote: quoteShown
      ? ({
          pickupOptions,
          pickupTime,
          setPickupTime: setPickupChoice,
          hasAddress: quoteAddressList.length > 0,
          hasSchedule: selection.date !== null && selection.time !== null,
          result: currentQuote,
          stale: quoteState !== null && currentQuote === null,
          quoting,
          calculate: calculateDeliveryFee,
          orderTotal: summary.totalPrice,
          testMode: quick.review,
        } satisfies DeliveryQuoteState)
      : null,
    /** 결제 금액에 더해질 배송비 (계산된 경우만) */
    deliveryFee: quoteShown && currentQuote?.ok ? currentQuote.quote.fee : 0,
    reservation,
    submitting,
    submitError,
    submit,
    checkSelectionFirst,
    /** 지난 예약 정보로 미리 채운 상태인지 (예약자 칸 아래 안내 + 지우기) */
    ordererPrefilled: !ordererTouched && savedOrderer !== null,
    forgetSavedOrderer,
    draftOffer,
    resumeDraft,
    discardDraft,
  };
}
