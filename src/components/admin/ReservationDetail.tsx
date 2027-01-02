import type { ReactNode } from "react";
import { getAddOnIcon, type ChocolateId } from "@/data/chocolates";
import { ko } from "@/i18n/ko";
import {
  describeColor,
  describeDeliveryAddress,
  describeDeliveryTopper,
  describeDeliveryMessage,
  describeDeliveryName,
  describeDeliveryRecipient,
  describeForEvent,
  describeOrchidDelivery,
  describeReceiveMethod,
  formatAdminDate,
  formatAdminDateTime,
  formatAdminItemName,
  describePayment,
  formatAdminTime,
  localeNames,
  summarizeItems,
} from "@/lib/adminFormat";
import { paymentRequestSmsText } from "@/lib/autoSms";
import { formatReceiptNumber } from "@/lib/format";
import { notionPageTitle } from "@/lib/notionReservation";
import type { CompletionPhoto } from "@/server/completionPhotos";
import type { StoredReservation } from "@/types/reservation";
import AdminDocuments from "./AdminDocuments";
import CancelRequestCard from "./CancelRequestCard";
import CompletionPanel from "./CompletionPanel";
import type { DriverReadySmsStatus } from "@/lib/driverJobs";
import type { DriverOption } from "@/lib/drivers";
import CourierPanel from "./CourierPanel";
import DeliveryFeePanel from "./DeliveryFeePanel";
import AdminMemoForm from "./AdminMemoForm";
import NotionSyncButton from "./NotionSyncButton";
import OrdererSmsSender from "./OrdererSmsSender";
import PostpaidPanel from "./PostpaidPanel";
import CashReceiptIssuedCheckbox from "./CashReceiptIssuedCheckbox";
import RefundCompletedCheckbox from "./RefundCompletedCheckbox";
import ReminderToggle from "./ReminderToggle";
import ReservationInfoEditor from "./ReservationInfoEditor";
import ReservationProductEditor from "./ReservationProductEditor";
import StatusBadge from "./StatusBadge";
import StatusChanger from "./StatusChanger";
import TossPaymentPanel from "./TossPaymentPanel";

/** 관리자 예약 상세 — 신청서에 적힌 내용 전부 + 상태·메모 변경 */
export default function ReservationDetail({
  reservation,
  completionPhotos,
  maxCompletionPhotos,
  driverPhotos = [],
  drivers = [],
  driverReadySms = null,
  smsConfigured,
  suggestedInvoiceEmail = null,
}: {
  reservation: StoredReservation;
  /** 완성 사진 (못 읽었으면 빈 목록) */
  completionPhotos: CompletionPhoto[];
  maxCompletionPhotos: number;
  /** 기사님이 올린 배송 완료 사진 (2026-12-29) */
  driverPhotos?: CompletionPhoto[];
  /** 부탁할 수 있는 기사님 (2027-01-01) */
  drivers?: DriverOption[];
  driverReadySms?: DriverReadySmsStatus | null;
  /** 자동 문자 발송(SMS Gate) 설정이 있는지 */
  smsConfigured: boolean;
  /** 기업 후불 계산서 이메일 미리 채울 값 (같은 사업자번호 예전 예약) */
  suggestedInvoiceEmail?: string | null;
}) {
  const { id, request, status, adminMemo, createdAt } = reservation;
  const payment = ko.payment;
  const color = describeColor(request);
  const orchidDelivery = describeOrchidDelivery(request);
  const forEvent = describeForEvent(request);
  const chocolates = request.chocolates ?? [];

  return (
    <div className="space-y-3">
      {/* 긴 화면에서 원하는 칸으로 바로 — 스크롤해도 머리글 아래에 붙어 있음 */}
      <nav aria-label="상세 바로가기" className="sticky top-[86px] z-[5] -mx-4 overflow-x-auto bg-background px-4 py-1.5 lg:top-[52px] print:hidden">
        <ul className="flex w-max gap-1.5">
          {detailSections.map((section) => (
            <li key={section.id}>
              <a
                href={`#${section.id}`}
                className="block whitespace-nowrap rounded-lg border border-field bg-white px-2.5 py-1 text-[13px] font-semibold text-body transition hover:border-brand hover:text-brand-dark"
              >
                {section.label}
              </a>
            </li>
          ))}
        </ul>
      </nav>

      <section id="detail-status" className={`${sectionMargin} rounded-2xl bg-white p-4 print:hidden`}>
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-[13px] font-semibold text-brand-dark">받는 날짜·시간</p>
            <p className="mt-0.5 text-[22px] font-extrabold leading-tight text-ink">
              {formatAdminDate(request.date)} {formatAdminTime(request.time)}
            </p>
          </div>
          <StatusBadge status={status} />
        </div>
        {/* 누구의 무슨 꽃인지 — 아래 칸까지 안 내려가도 보이게 */}
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-soft px-3 py-2.5">
          <div className="min-w-0">
            <p className="text-[15px] font-bold text-ink">
              {request.ordererName}
              <span className="ml-1.5 text-[13px] font-semibold text-brand-dark">
                {request.receiveMethod === "delivery" ? "🚚 배송" : "🏪 픽업"}
              </span>
            </p>
            <p className="mt-0.5 text-[13.5px] text-body">
              {summarizeItems(request)} · <b className="text-ink">{ko.format.price(request.totalPrice)}</b>
            </p>
          </div>
          <a
            href={`tel:${request.ordererPhone}`}
            className="shrink-0 rounded-lg border border-brand bg-white px-3 py-2 text-[13.5px] font-bold text-brand-dark transition hover:bg-brand-tint"
          >
            📞 전화
          </a>
        </div>
        <p className="mt-2 text-[12px] text-sub">
          접수번호 {formatReceiptNumber(id)} · 접수 {formatAdminDateTime(createdAt)}
        </p>
        <div className="mt-3 border-t border-line pt-3">
          <StatusChanger
            id={id}
            status={status}
            onlinePayment={
              reservation.payment?.status === "DONE"
                ? "paid"
                : reservation.payment?.status === "WAITING_FOR_DEPOSIT"
                  ? "waiting"
                  : null
            }
          />
        </div>
        {status === "received" && !request.naver && !request.postpaid && (
          <div className="mt-3 border-t border-line pt-3">
            <OrdererSmsSender
              id={id}
              request={request}
              photos={[]}
              configured={smsConfigured}
              kind="payment"
              defaultText={paymentRequestSmsText(reservation, new Date())}
            />
          </div>
        )}
        {status !== "canceled" && (
          <div className="mt-3 border-t border-line pt-3">
            <ReminderToggle id={id} sentAt={reservation.reminderSentAt} />
          </div>
        )}
        {/* 취소 뒤 환불을 마쳤는지 (2026-12-02 사용자 요청) */}
        {status === "canceled" && (
          <div className="mt-3 border-t border-line pt-3">
            <RefundCompletedCheckbox id={id} completedAt={reservation.refundCompletedAt ?? null} />
          </div>
        )}
      </section>

      <CancelRequestCard reservation={reservation} />

      <section id="detail-photos" className={`${sectionMargin} rounded-2xl bg-white p-4 print:hidden`}>
        <h2 className="mb-2 text-[15px] font-extrabold text-ink">완성 사진·안내 문자</h2>
        <CompletionPanel
          id={id}
          request={request}
          initialPhotos={completionPhotos}
          maxPhotos={maxCompletionPhotos}
          smsConfigured={smsConfigured}
          status={status}
        />
      </section>

      <Card id="detail-orderer" title="예약자">
        <Rows>
          <Row label="성함">{request.ordererName}</Row>
          <Row label="연락처">
            <a href={`tel:${request.ordererPhone}`} className="font-semibold text-brand-dark underline">
              {request.ordererPhone}
            </a>
          </Row>
          {request.locale && request.locale !== "ko" && (
            <Row label="신청 언어">
              <span className="font-semibold text-danger">{localeNames[request.locale]}</span> (외국어로 신청)
            </Row>
          )}
        </Rows>
      </Card>

      <Card id="detail-items" title="상품">
        <ul className="divide-y divide-line">
          {request.items.map((item) => (
            <li key={item.productId} className="flex justify-between gap-3 py-2 text-[14px]">
              <span className="text-ink">
                {formatAdminItemName(item)} × {item.quantity}
              </span>
              <span className="text-body">{ko.format.price(item.price * item.quantity)}</span>
            </li>
          ))}
        </ul>
        {chocolates.length > 0 && (
          <ul className="divide-y divide-line border-t border-line">
            {chocolates.map((chocolate) => (
              <li key={chocolate.chocolateId} className="flex justify-between gap-3 py-2 text-[14px]">
                <span className="text-ink">
                  {getAddOnIcon(chocolate.chocolateId)} {ko.chocolate.items[chocolate.chocolateId as ChocolateId]?.name ?? chocolate.chocolateId} ×{" "}
                  {chocolate.quantity}
                </span>
                <span className="text-body">{ko.format.price(chocolate.price * chocolate.quantity)}</span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-1 flex justify-between border-t-2 border-ink pt-2 text-[15px] font-extrabold text-ink">
          <span>합계 {request.totalQuantity}개{chocolates.length > 0 ? " + 초콜릿·쇼핑백·인형" : ""}</span>
          <span>{ko.format.price(request.totalPrice)}</span>
        </p>
        <Rows className="mt-3">
          {forEvent && <Row label="행사 꽃">{forEvent}</Row>}
          <Row label={ko.receive.title}>
            <span className={request.receiveMethod === "delivery" ? "font-bold text-brand-dark" : ""}>
              {describeReceiveMethod(request)}
            </span>
          </Row>
          {color && <Row label={ko.color.label}>{color}</Row>}
          {orchidDelivery && <Row label={ko.orchidDelivery.title}>{orchidDelivery}</Row>}
        </Rows>
        {/* 배송비 확인 + 매장 픽업으로 바꾸기 (2026-12-29 사용자 요청) — 배송 예약만 (픽업으로 바꾼 뒤엔 결과 안내만) */}
        <div className="mt-3 empty:hidden print:hidden">
          <DeliveryFeePanel id={id} status={status} request={request} />
        </div>
        {/* 기사님께 부탁 + 카카오퀵 비용 (2026-12-29 사용자 요청) — 배송 예약만 */}
        <div className="mt-3 empty:hidden print:hidden">
          <CourierPanel id={id} request={request} status={status} driverPhotos={driverPhotos} drivers={drivers} readySms={driverReadySms} />
        </div>
        {/* 상품·금액 고치기 (2026-12-02 사용자 요청) */}
        <div className="mt-3 print:hidden">
          <ReservationProductEditor id={id} request={request} />
        </div>
      </Card>

      <Card id="detail-deliveries" title="받는 분·메시지">
        <ul className="space-y-2">
          {request.deliveries.map((delivery) => {
            const topper = describeDeliveryTopper(delivery);
            const address = describeDeliveryAddress(request, delivery);
            return (
              <li key={`${delivery.productId}-${delivery.unitNo}`} className="rounded-xl bg-soft px-3 py-2.5">
                <p className="text-[13px] font-bold text-strong">{describeDeliveryName(request, delivery)}</p>
                <Rows className="mt-1">
                  <Row label="받는 분">{describeDeliveryRecipient(request, delivery)}</Row>
                  {address && <Row label="배송지">{address}</Row>}
                  <Row label="메시지">{describeDeliveryMessage(delivery)}</Row>
                  {topper && <Row label={delivery.topperCourse ? "토퍼" : "토퍼(보내는 분)"}>{topper}</Row>}
                </Rows>
              </li>
            );
          })}
        </ul>
        {/* 예약자·받는 분·토퍼 고치기 (2026-12-02 사용자 요청) */}
        <div className="mt-3 print:hidden">
          {/* 상품을 바꾸면 받는 분 카드 수·순서가 달라지므로 예약 내용이 바뀔 때마다 새로 그림 */}
          <ReservationInfoEditor key={request.deliveries.map((delivery) => `${delivery.productId}-${delivery.unitNo}`).join(",")} id={id} request={request} />
        </div>
      </Card>

      <Card id="detail-payment" title="결제">
        <Rows>
          <Row label="결제 방법">
            <span className="font-semibold">{describePayment(request)}</span>
          </Row>
          {request.tossPayment && (
            <Row label="온라인 결제">
              <TossPaymentPanel reservation={reservation} />
            </Row>
          )}
          {request.paymentMethod === "bank" && !request.tossPayment && request.cashReceiptType !== "taxInvoice" && (
            <Row label={payment.cashReceiptTitle}>
              {payment.cashReceiptOptions[request.cashReceiptType]}
              {request.cashReceiptNumber && ` · ${request.cashReceiptNumber}`}
            </Row>
          )}
          {/* 손님이 신청서에서 요청한 세금계산서 (2026-12-04 사용자 요청) */}
          {request.cashReceiptType === "taxInvoice" && (
            <>
              <Row label="세금계산서">
                <span className="font-semibold">요청</span>
              </Row>
              <Row label="상호(기관명)">{request.taxInvoiceCompany}</Row>
              <Row label="사업자·고유번호">{request.cashReceiptNumber}</Row>
              <Row label="받을 이메일">{request.taxInvoiceEmail}</Row>
            </>
          )}
          {request.paymentMethod === "bank" && request.cashReceiptType !== "none" && (
            <Row label={request.cashReceiptType === "taxInvoice" ? "발행" : "발급"}>
              <CashReceiptIssuedCheckbox id={id} issuedAt={reservation.cashReceiptIssuedAt} />
            </Row>
          )}
          {request.paymentMethod === "card" && !request.tossPayment && !request.naver && (
            <Row label="결제하실 분">
              {request.cardPayer === "other" ? request.cardPayerContact : ko.complete.cardPayerSame}
            </Row>
          )}
          {request.paymentMethod === "paypal" && (
            <>
              <Row label="PayPal 이메일">{request.paypalEmail}</Row>
              <Row label="PayPal 금액">{ko.format.price(request.paypalAmount)} (수수료 포함)</Row>
            </>
          )}
        </Rows>
        {/* 기업 후불 — 선입금 없이 진행 + 세금계산서 (2026-12-04 사용자 요청), 네이버·토스 결제 예약은 안 씀 */}
        {!request.naver && !request.tossPayment && (
          <div className="mt-3 border-t border-line pt-3 print:hidden">
            <PostpaidPanel id={id} status={status} request={request} suggestedEmail={suggestedInvoiceEmail} />
          </div>
        )}
      </Card>

      {request.documents.length > 0 && (
        <Card title="견적서·거래명세표 요청">
          <Rows className="mb-3 print:hidden">
            <Row label="상호·기관명">{request.documentCompany}</Row>
            <Row label="사업자등록번호">{request.documentBusinessNumber || "-"}</Row>
          </Rows>
          <AdminDocuments id={id} request={request} />
        </Card>
      )}

      <Card id="detail-memo" title="매장 메모">
        <AdminMemoForm id={id} memo={adminMemo} />
      </Card>

      <Card title="노션 날짜별 표">
        <NotionSyncButton id={id} pageTitle={notionPageTitle(request.date)} />
      </Card>

      <p className="px-1 pb-6 text-[12px] text-sub print:hidden">
        개인정보 수집·이용 동의{" "}
        {request.privacyAgreed ? `· ${formatAdminDateTime(request.submittedAt)}` : "기록 없음"}
        {" · "}할인·이벤트 문자 수신 {request.marketingAgreed ? "동의" : "동의 안 함"}
      </p>
    </div>
  );
}

/** 머리글 + 바로가기 줄 높이만큼 스크롤 여백 */
const sectionMargin = "scroll-mt-[134px] lg:scroll-mt-[100px]";

/** 위쪽 바로가기 (id는 아래 칸들과 같아야 함) */
const detailSections = [
  { id: "detail-status", label: "상태" },
  { id: "detail-photos", label: "사진·문자" },
  { id: "detail-orderer", label: "예약자" },
  { id: "detail-items", label: "상품·배송" },
  { id: "detail-deliveries", label: "받는 분" },
  { id: "detail-payment", label: "결제" },
  { id: "detail-memo", label: "메모" },
];

function Card({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className={`${sectionMargin} rounded-2xl bg-white p-4`}>
      <h2 className="mb-2 text-[15px] font-extrabold text-ink print:hidden">{title}</h2>
      {children}
    </section>
  );
}

function Rows({ className = "", children }: { className?: string; children: ReactNode }) {
  return <dl className={`space-y-1 text-[14px] ${className}`}>{children}</dl>;
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.5rem_1fr] gap-2">
      <dt className="text-sub">{label}</dt>
      <dd className="min-w-0 break-words text-ink">{children}</dd>
    </div>
  );
}
