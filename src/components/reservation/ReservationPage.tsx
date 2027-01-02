"use client";

import { useState } from "react";
import SectionDivider from "@/components/ui/SectionDivider";
import { getEventOn, type SpecialEvent } from "@/data/events";
import { productCategories } from "@/data/products";
import { asksForEventOn, isSlotBookable, slotAudienceOf } from "@/lib/time";
import type { ProductCategoryId } from "@/types/reservation";
import BookingSteps from "./BookingSteps";
import CategoryEntry from "./CategoryEntry";
import ChocolateField from "./ChocolateField";
import ChocolatePrompt from "./ChocolatePrompt";
import DateTimeSection from "./DateTimeSection";
import DraftResumeCard from "./DraftResumeCard";
import NaverBookingBanner from "./NaverBookingBanner";
import ProductSection from "./ProductSection";
import ReserveSection from "./ReserveSection";
import { scrollToSection, SECTION } from "./sections";
import SectionTabs from "./SectionTabs";
import SpecialEventBanner from "./SpecialEventBanner";
import SubmitBar from "./SubmitBar";
import { useReservation } from "./useReservation";
import { useQuickReviewParam } from "./useQuickReviewParam";
import { useTossReviewParam } from "./useTossReviewParam";

/**
 * tossMode: 토스페이먼츠 키 종류 (app/page.tsx가 서버 환경변수로 정함) — live = 모든 손님에게 온라인 결제,
 * test(시험 키, 토스 심사 중) = 심사용 주소(?toss=test)로 들어온 화면에서만 켬. 일반 손님은 예전 결제 방식 그대로
 */
export default function ReservationPage({
  tossMode,
  quickMode = "off",
}: {
  tossMode: "off" | "test" | "live";
  /** 카카오퀵 배송비 — off: 키 없음 / test: 시험 서버(?quick=test 주소에서만 칸이 보임) / live: 모든 손님 (app/page.tsx가 정함) */
  quickMode?: "off" | "test" | "live";
}) {
  const tossReview = useTossReviewParam() && tossMode === "test";
  const quickReview = useQuickReviewParam() && quickMode === "test";
  const tossEnabled = tossMode === "live" || tossReview;
  const {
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
    chocolateQuantities,
    setChocolateQuantity,
    chocolatePromptOpen,
    closeChocolatePrompt,
    submitFromChocolatePrompt,
    forEvent,
    setForEvent,
    graduationTopper,
    setGraduationTopper,
    priceConflict,
    visibleIssue,
    summary,
    reservation,
    submitting,
    submitError,
    submit,
    checkSelectionFirst,
    ordererPrefilled,
    forgetSavedOrderer,
    draftOffer,
    resumeDraft,
    discardDraft,
    deliveryQuote,
    deliveryFee,
  } = useReservation(tossReview, { active: quickMode === "live" || quickReview, review: quickReview });
  // 결제할 금액 = 상품 + 계산한 배송비 / 예약이 끝나면 서버가 저장한 금액
  const payableSummary = reservation
    ? { ...summary, totalPrice: reservation.request.totalPrice }
    : deliveryFee > 0
      ? { ...summary, totalPrice: summary.totalPrice + deliveryFee }
      : summary;
  const [categoryId, setCategoryId] = useState<ProductCategoryId>(productCategories[0].id);

  /** 첫 화면 입구 카드 → 해당 종류 목록으로 이동 */
  function openCategory(id: ProductCategoryId) {
    setCategoryId(id);
    scrollToSection(SECTION.items);
  }

  /** 특별한 날 배너 → 그 날짜를 미리 고르고 고른 상품(기본: 추천 상품) 목록으로 이동 */
  function bookEvent(event: SpecialEvent, category: ProductCategoryId = event.recommendedCategory) {
    const keepTime =
      selection.time !== null &&
      now !== null &&
      isSlotBookable(selection.time, event.date, now, asksForEventOn(event.date) ? slotAudienceOf(forEvent) : "event");
    setSchedule({ date: event.date, time: keepTime ? selection.time : null });
    openCategory(category);
  }

  /** 특별한 날 배너 → "다른 날짜로 예약하기" — 행사 날로 정해 둔 날짜는 풀고 상품 고르기로 */
  function bookOtherDate() {
    if (selection.date !== null && getEventOn(selection.date)?.topperCategories.length) {
      setSchedule({ date: null, time: null });
    }
    scrollToSection(SECTION.items);
  }

  return (
    <>
      {reservation === null && draftOffer && (
        <DraftResumeCard
          draft={draftOffer}
          onResume={() => {
            resumeDraft(draftOffer);
            scrollToSection(SECTION.reserve);
          }}
          onDiscard={discardDraft}
        />
      )}
      <SpecialEventBanner now={now} onBook={bookEvent} onOtherDate={bookOtherDate} />
      {reservation === null && <BookingSteps />}
      <CategoryEntry countByCategory={summary.countByCategory} onSelect={openCategory} now={now} />
      <NaverBookingBanner />
      <SectionTabs
        done={{
          [SECTION.items]: summary.totalQuantity > 0,
          [SECTION.dateTime]: selection.date !== null && selection.time !== null,
          [SECTION.reserve]: reservation !== null,
        }}
      />
      <ProductSection
        categoryId={categoryId}
        onCategoryChange={setCategoryId}
        quantities={selection.quantities}
        countByCategory={summary.countByCategory}
        onQuantityChange={setQuantity}
        addOnQuantities={chocolateQuantities}
        onAddOnChange={setChocolateQuantity}
        showError={visibleIssue === "items"}
        date={selection.date}
        now={now}
        priceConflict={reservation === null ? priceConflict : null}
        graduationTopper={graduationTopper}
        onGraduationTopperChange={setGraduationTopper}
      />
      {/* 초콜릿 추가 — 꽃을 고른 바로 아래 (2026-10-12 사용자 요청: 신청서 안쪽은 너무 아래라 잘 안 보임) */}
      {reservation === null && (
        <div className="px-5 pb-7 pt-1">
          <div className="rounded-2xl border border-brand bg-brand-tint px-4 py-4">
            <ChocolateField quantities={chocolateQuantities} onChange={setChocolateQuantity} withDolls />
          </div>
        </div>
      )}
      <SectionDivider />
      <DateTimeSection
        now={now}
        date={selection.date}
        time={selection.time}
        onChange={setSchedule}
        issue={visibleIssue === "date" || visibleIssue === "forEvent" || visibleIssue === "time" ? visibleIssue : null}
        priceConflict={reservation === null ? priceConflict : null}
        forEvent={forEvent}
        onForEventChange={setForEvent}
      />
      <SectionDivider />
      <ReserveSection
        reservation={reservation}
        summary={reservation ? payableSummary : summary}
        payableTotal={payableSummary.totalPrice}
        deliveryQuote={deliveryQuote}
        units={units}
        unitActions={unitActions}
        orderer={orderer}
        onOrdererChange={setOrderer}
        ordererPrefilled={ordererPrefilled}
        onForgetOrderer={forgetSavedOrderer}
        receiveMethod={receiveMethod}
        onReceiveMethodChange={setReceiveMethod}
        event={selection.date ? (getEventOn(selection.date) ?? null) : null}
        forEvent={forEvent}
        graduationTopper={graduationTopper}
        date={selection.date}
        onSubmit={submit}
        tossEnabled={tossEnabled}
        tossTestMode={tossReview}
      />
      {reservation === null && <SubmitBar summary={payableSummary} submitting={submitting} error={submitError} onBeforeSubmit={checkSelectionFirst} />}
      <ChocolatePrompt
        open={chocolatePromptOpen}
        summary={summary}
        quantities={chocolateQuantities}
        onChange={setChocolateQuantity}
        onSubmit={submitFromChocolatePrompt}
        onClose={closeChocolatePrompt}
      />
    </>
  );
}
