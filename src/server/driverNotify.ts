import "server-only";

import { bookingSiteUrl } from "@/data/shop";
import { buildDriverJob, buildDriverRequestSms, courierAnswer } from "@/lib/driverJobs";
import { toSmsPhoneNumber } from "@/lib/ordererSms";
import { readDriverSettings } from "./driverAccess";
import { getReservation, updateReservation } from "./reservations";
import { sendSms } from "./sms";

/**
 * 기사님께 새 배송 요청 문자 (2026-12-29 사용자 요청) — 매장 폰(SMS Gate)으로, 가격·손님 연락처 없이.
 * 매장 폰이 실제 발송한 것으로 확인됐을 때만 courier.smsSentAt을 기록.
 */
export async function notifyDriverOfRequest(id: string): Promise<string | null> {
  const reservation = await getReservation(id);
  const courier = reservation?.request.courier;
  if (!reservation || !courier || courierAnswer(courier) !== "waiting") return "보낼 요청이 없어요.";
  const settings = await readDriverSettings().catch(() => null);
  const phone = settings ? toSmsPhoneNumber(settings.phone) : null;
  if (!phone) return "기사님 번호가 없어요. '기사님 배송 정산' 화면에서 번호를 저장해 주세요.";

  const text = buildDriverRequestSms(buildDriverJob(reservation), `${bookingSiteUrl}/driver`);
  // 오래 대기하다가 뒤늦게 중복 요청이 가지 않도록 기사님 요청은 2분 뒤 만료.
  const result = await sendSms({ phoneNumber: phone, text, ttlSeconds: 120 });
  if (result.state === "notConfigured") return "문자 보내기(SMS Gate) 설정이 없어요.";
  if (result.state === "failed") return result.error;
  if (result.state === "pending") {
    return "문자 요청은 접수됐지만 매장 폰 발송은 아직 확인되지 않았어요. 바로 다시 보내지 말고 2분 뒤 매장 폰 문자함과 SMS Gate 앱을 확인해 주세요.";
  }

  // 문자를 보내는 동안 다른 저장이 끼어들 수 있어 다시 읽고 시각만 더함
  try {
    const latest = await getReservation(id);
    if (latest?.request.courier?.requestedAt === courier.requestedAt) {
      await updateReservation(id, {
        request: { ...latest.request, courier: { ...latest.request.courier, smsSentAt: new Date().toISOString() } },
      });
    }
  } catch {
    return "매장 폰에서 발송은 됐지만 기록을 저장하지 못했어요. 중복 발송하지 마세요.";
  }
  return null;
}
