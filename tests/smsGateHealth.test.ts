import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildSmsGateAlert, findSmsGateProblems, type GatewayMessageSummary } from "@/lib/smsGateHealth";

const now = new Date("2026-12-01T02:00:00Z"); // 한국 11:00
const minutesAgo = (m: number) => new Date(now.getTime() - m * 60000).toISOString();
const pending = (id: string, m: number): GatewayMessageSummary => ({ id, state: "Pending", states: { Pending: minutesAgo(m) }, recipients: [{ state: "Pending" }] });

describe("매장 폰 멈춤 알림 (lib/smsGateHealth)", () => {
  it("대기 15~25분째·45~55분째 문자가 있을 때만 알림 (한 번씩만)", () => {
    for (const [m, alert] of [[5, false], [14, false], [15, true], [24, true], [25, false], [44, false], [50, true], [56, false]] as const) {
      const problems = findSmsGateProblems([pending("a", m)], now);
      assert.equal(problems.stuck.length > 0, alert, `${m}분`);
    }
  });
  it("알림 문구: 대기 수·가장 오래된 시각·폰 마지막 연결·다시 켜는 방법", () => {
    const problems = findSmsGateProblems([pending("a", 20), pending("b", 3)], now);
    const text = buildSmsGateAlert(problems, new Date(minutesAgo(30)))!;
    assert.match(text, /대기 중 문자 2통/);
    assert.match(text, /20분째/);
    assert.match(text, /오전 10:40부터/);
    assert.match(text, /폰 마지막 연결: 12\. 1\. 오전 10:30/);
    assert.match(text, /Stop Service → Start Service/);
  });
  it("45분째면 '곧 버려져요'", () => {
    const text = buildSmsGateAlert(findSmsGateProblems([pending("a", 47)], now), null)!;
    assert.match(text, /곧 버려져요/);
  });
  it("최근 10분 안에 시간 지나 버려진 문자도 알림, 그 전 것·다른 실패는 안 알림", () => {
    const failed = (id: string, m: number, error = "TTL expired"): GatewayMessageSummary => ({
      id, state: "Failed", states: { Pending: minutesAgo(m + 50), Failed: minutesAgo(m) }, recipients: [{ state: "Failed", error }],
    });
    const problems = findSmsGateProblems([failed("a", 2), failed("b", 3), failed("c", 30), failed("d", 1, "번호 오류")], now);
    assert.equal(problems.expired.length, 2);
    assert.match(buildSmsGateAlert(problems, null)!, /문자 2통이 시간이 지나 못 나갔어요/);
  });
  it("문제없으면 알림 없음", () => {
    const sent: GatewayMessageSummary = { id: "s", state: "Sent", states: { Pending: minutesAgo(30), Sent: minutesAgo(29) } };
    assert.equal(buildSmsGateAlert(findSmsGateProblems([sent, pending("x", 2)], now), null), null);
  });
});
