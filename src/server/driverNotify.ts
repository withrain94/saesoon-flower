import "server-only";

import { bookingSiteUrl } from "@/data/shop";
import { buildDriverJob, buildDriverRequestSms, courierAnswer } from "@/lib/driverJobs";
import { toSmsPhoneNumber } from "@/lib/ordererSms";
import { readDriverSettings } from "./driverAccess";
import { getReservation, updateReservation } from "./reservations";
import { sendSms } from "./sms";

/**
 * 기사님께 새 배송 요청 문자 (2026-12-29 사용자 요청) — 매장 폰(SMS Gate)으로, 가격·손님 연락처 없이.
 * 보내면 courier.notifiedAt 기록. 못 보내면 이유를 돌려줌 (관리자 화면에 [문자 다시 보내기])
 */
export async function notifyDriverOfRequest(id: string): Promise<string | null> {
  const reservation = await getReservation(id);
  const courier = reservation?.request.courier;
  if (!reservation || !courier || courierAnswer(courier) !== "waiting") return "보낼 요청이 없어요.";
  const settings = await readDriverSettings().catch(() => null);
  const phone = settings ? toSmsPhoneNumber(settings.phone) : null;
  if (!phone) return "기사님 번호가 없어요. '기사님 배송 정산' 화면에서 번호를 저장해 주세요.";

  const text = buildDriverRequestSms(buildDriverJob(reservation), `${bookingSiteUrl}/driver`);
  const result = await sendSms({ phoneNumber: phone, text, waitForResult: false });
  if (result.state === "notConfigured") return "문자 보내기(SMS Gate) 설정이 없어요.";
  if (result.state === "failed") return result.error;

  // 문자를 보내는 동안 다른 저장이 끼어들 수 있어 다시 읽고 시각만 더함
  const latest = await getReservation(id);
  if (latest?.request.courier) {
    await updateReservation(id, {
      request: { ...latest.request, courier: { ...latest.request.courier, notifiedAt: new Date().toISOString() } },
    });
  }
  return null;
}
