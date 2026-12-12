/**
 * 매장 폰(SMS Gate)이 멈췄는지 살피는 규칙 (2026-12-01 사용자 요청 — 폰이 "새 문자" 알림을 놓치면
 * 문자가 대기 중으로 쌓였다가 1시간 뒤 버려짐). 자동 문자 실행(10분마다)에서 최근 문자 목록을 보고 판단.
 * 상태를 따로 저장하지 않으려고 "대기 15분째·45분째"처럼 10분 폭 구간에 걸린 실행에서만 알림 → 한 번씩만 감.
 */

/** SMS Gate가 돌려주는 문자 한 통 (필요한 칸만) */
export type GatewayMessageSummary = {
  id: string;
  state: string;
  /** 상태별 바뀐 시각 — { Pending: "2026-12-01T05:00:55+03:00", Failed: … } */
  states?: Partial<Record<string, string>>;
  recipients?: { state?: string; error?: string | null }[];
};

const MINUTE = 60 * 1000;
/** 자동 문자 실행 간격 — 알림 구간의 폭 */
export const SMS_HEALTH_RUN_MINUTES = 10;
/** 대기 몇 분째에 알릴지 — 15분(멈춘 것 같음), 45분(곧 버려짐, 1시간 뒤 버려짐) */
export const STUCK_ALERT_MINUTES = [15, 45];

export type SmsGateProblems = {
  /** 이번 실행에서 알릴 대기 중 문자 (가장 오래된 것부터) */
  stuck: { id: string; pendingSince: Date; minutes: number }[];
  /** 지금도 대기 중인 문자 수 (알림 문구용) */
  pendingCount: number;
  /** 최근 실행 사이에 시간이 지나 버려진 문자 */
  expired: { id: string; pendingSince: Date | null }[];
};

function stateOf(message: GatewayMessageSummary) {
  return message.recipients?.[0]?.state ?? message.state;
}

function at(value: string | undefined) {
  if (!value) return null;
  const time = new Date(value);
  return Number.isNaN(time.getTime()) ? null : time;
}

export function findSmsGateProblems(messages: GatewayMessageSummary[], now: Date): SmsGateProblems {
  const pending = messages
    .filter((message) => stateOf(message) === "Pending")
    .map((message) => ({ id: message.id, pendingSince: at(message.states?.Pending) }))
    .filter((item): item is { id: string; pendingSince: Date } => item.pendingSince !== null)
    .map((item) => ({ ...item, minutes: (now.getTime() - item.pendingSince.getTime()) / MINUTE }))
    .sort((a, b) => a.pendingSince.getTime() - b.pendingSince.getTime());

  const stuck = pending.filter((item) =>
    STUCK_ALERT_MINUTES.some((mark) => item.minutes >= mark && item.minutes < mark + SMS_HEALTH_RUN_MINUTES),
  );

  const expired = messages
    .filter((message) => {
      if (stateOf(message) !== "Failed") return false;
      const error = message.recipients?.[0]?.error ?? "";
      if (!/ttl/i.test(error)) return false;
      const failedAt = at(message.states?.Failed);
      if (!failedAt) return false;
      const age = now.getTime() - failedAt.getTime();
      return age >= 0 && age < SMS_HEALTH_RUN_MINUTES * MINUTE;
    })
    .map((message) => ({ id: message.id, pendingSince: at(message.states?.Pending) }));

  return { stuck, pendingCount: pending.length, expired };
}

const kstTime = new Intl.DateTimeFormat("ko-KR", {
  timeZone: "Asia/Seoul",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

/** 텔레그램 알림 문구 — 알릴 게 없으면 null */
export function buildSmsGateAlert(problems: SmsGateProblems, lastSeen: Date | null): string | null {
  const lines: string[] = [];
  if (problems.stuck.length > 0) {
    const oldest = problems.stuck[0];
    const soon = oldest.minutes >= STUCK_ALERT_MINUTES[1];
    lines.push(
      soon ? "🚨 매장 폰이 아직도 문자를 안 보내고 있어요 (곧 버려져요)" : "⚠️ 매장 폰(SMS Gate)이 문자를 안 보내고 있어요",
      `대기 중 문자 ${problems.pendingCount}통 — 가장 오래된 것 ${kstTime.format(oldest.pendingSince)}부터 (${Math.floor(oldest.minutes)}분째)`,
    );
    if (lastSeen) lines.push(`폰 마지막 연결: ${kstTime.format(lastSeen)}`);
    lines.push(
      "👉 매장 폰에서 SMS Gate 앱 열기 → Stop Service → Start Service",
      "(문자는 요청하고 1시간이 지나면 버려져요)",
    );
  }
  if (problems.expired.length > 0) {
    if (lines.length > 0) lines.push("");
    const since = problems.expired
      .map((item) => item.pendingSince)
      .filter((time): time is Date => time !== null)
      .sort((a, b) => a.getTime() - b.getTime())[0];
    lines.push(
      `❌ 폰이 멈춘 동안 문자 ${problems.expired.length}통이 시간이 지나 못 나갔어요${since ? ` (${kstTime.format(since)}부터 대기하던 문자)` : ""}`,
      "자동 문자는 보낼 시간이 남았으면 10분 안에 한 번 자동으로 다시 보내요 (결과는 텔레그램으로). 직접 보낸 문자는 다시 보내 주세요.",
    );
  }
  return lines.length > 0 ? lines.join("\n") : null;
}

/**
 * 자동 문자 기록(auto_sms_log)의 error 칸에 적는 SMS Gate 문자 번호 — "msg:<id>" (다시 보낸 문자는 "msg:<id>;retry").
 * 폰에서 실패(시간 초과 등)한 문자를 다음 실행에서 알아차려 한 번만 다시 보내려고 (2026-12-06 사용자 요청). SQL 없이 쓰려고 error 칸을 씀
 */
export function sentMarker(messageId: string | undefined, retried: boolean): string | null {
  if (!messageId) return null;
  return `msg:${messageId}${retried ? ";retry" : ""}`;
}

export function parseSentMarker(text: string | null | undefined): { messageId: string; retried: boolean } | null {
  // 문자 번호에는 영문 소문자 s도 들어감 — 예전엔 [^;s]로 잘못 써서 s가 든 번호를 못 읽었음 (2026-12-13 고침)
  const match = /^msg:([^;\s]+)(;retry)?$/.exec(text ?? "");
  return match ? { messageId: match[1], retried: Boolean(match[2]) } : null;
}

/** SMS Gate 문자 한 통이 폰에서 실패했는지 — 실패면 이유, 아니면 null (보냄·대기 중) */
export function gatewayFailure(message: GatewayMessageSummary): string | null {
  const recipient = message.recipients?.[0];
  const state = recipient?.state ?? message.state;
  if (state !== "Failed" && state !== "Cancelled") return null;
  const error = recipient?.error ?? "";
  return /ttl/i.test(error) ? "폰이 멈춰 시간 안에 못 보냄" : error || "폰에서 보내지 못함";
}
