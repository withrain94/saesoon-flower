import { CheckSquareIcon } from "@/components/ui/icons";
import type { SpecialEvent } from "@/data/events";
import SectionHeading from "@/components/ui/SectionHeading";
import { useT } from "@/hooks/useLocale";
import type { SelectionSummary } from "@/lib/selection";
import type { OrdererContact, ResolvedUnit } from "@/lib/units";
import type { ReceiveMethod } from "@/types/reservation";
import OrdererForm from "./OrdererForm";
import ReservationComplete from "./ReservationComplete";
import { SECTION, sectionScrollMargin } from "./sections";
import type { DeliveryQuoteState, SubmittedReservation, UnitActions } from "./useReservation";

export default function ReserveSection({
  reservation,
  summary,
  units,
  unitActions,
  orderer,
  onOrdererChange,
  ordererPrefilled = false,
  onForgetOrderer,
  receiveMethod,
  onReceiveMethodChange,
  event,
  forEvent,
  graduationTopper,
  date,
  onSubmit,
  tossEnabled,
  tossTestMode = false,
  payableTotal,
  deliveryQuote,
}: {
  /** 결제할 금액 (상품 + 카카오퀵 배송비) */
  payableTotal: number;
  /** 카카오퀵 배송비 칸 (안 보이면 null) */
  deliveryQuote: DeliveryQuoteState | null;
  /** null = 아직 제출 전 */
  reservation: SubmittedReservation | null;
  summary: SelectionSummary;
  units: ResolvedUnit[];
  unitActions: UnitActions;
  orderer: OrdererContact;
  onOrdererChange: (patch: Partial<OrdererContact>) => void;
  /** 지난 예약 정보로 미리 채웠는지 */
  ordererPrefilled?: boolean;
  onForgetOrderer?: () => void;
  receiveMethod: ReceiveMethod;
  onReceiveMethodChange: (value: ReceiveMethod) => void;
  event: SpecialEvent | null;
  forEvent: boolean | null;
  /** 상품 목록에서 졸업토퍼 받기를 체크했는지 */
  graduationTopper: boolean;
  /** 고른 받는 날짜 */
  date: string | null;
  onSubmit: (formData: FormData) => void;
  tossEnabled: boolean;
  /** 토스 심사용 시험 결제 화면인지 (결제 칸에 "시험 결제" 안내) */
  tossTestMode?: boolean;
}) {
  const t = useT();

  return (
    <section id={SECTION.reserve} className={`${sectionScrollMargin} px-5 pb-8 pt-7`}>
      <SectionHeading icon={<CheckSquareIcon />}>{t.reserve.heading}</SectionHeading>

      {reservation ? (
        <ReservationComplete submitted={reservation} summary={summary} units={units} />
      ) : (
        <OrdererForm
          summary={summary}
          units={units}
          unitActions={unitActions}
          orderer={orderer}
          onOrdererChange={onOrdererChange}
          ordererPrefilled={ordererPrefilled}
          onForgetOrderer={onForgetOrderer}
          receiveMethod={receiveMethod}
          onReceiveMethodChange={onReceiveMethodChange}
          event={event}
          forEvent={forEvent}
          graduationTopper={graduationTopper}
          date={date}
          onSubmit={onSubmit}
          tossEnabled={tossEnabled}
          tossTestMode={tossTestMode}
          payableTotal={payableTotal}
          deliveryQuote={deliveryQuote}
        />
      )}
    </section>
  );
}
