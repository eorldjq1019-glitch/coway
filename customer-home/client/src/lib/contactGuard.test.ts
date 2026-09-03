import { describe, expect, it } from "vitest";
import { canMakePhoneCall, ContactPreference } from "./contactGuard";

describe("M25: 연락 선호 가드 및 시간창 검증 (contactGuard.test.ts)", () => {
  const noCallPref: ContactPreference = {
    mode: "no-call",
    channels: ["sms", "portal"],
    window: {
      days: ["mon", "tue", "wed", "thu", "fri"],
      from: "09:00",
      to: "18:00",
    },
  };

  const windowCallPref: ContactPreference = {
    mode: "call",
    channels: ["phone", "sms"],
    window: {
      days: ["mon", "wed", "fri"],
      from: "12:00",
      to: "14:00",
    },
  };

  it("1. no-call 모드: 고객이 전화 거부 시 일반 상담원의 통화는 엄격 차단된다", () => {
    const res = canMakePhoneCall(noCallPref);
    expect(res.allowed).toBe(false);
    expect(res.reason).toContain("전화 금지");
  });

  it("2. 팀장 강제 해제: no-call 모드라도 팀장 권한(isManagerOverride)이면 통화가 허용된다", () => {
    const res = canMakePhoneCall(noCallPref, { isManagerOverride: true });
    expect(res.allowed).toBe(true);
    expect(res.reason).toContain("팀장 권한 강제 허용");
  });

  it("3. 시간창(window): 희망 시간대(12~14시) 내부이면 허용, 외부이면 차단된다", () => {
    // 2026-09-07(월요일) 13:00 -> 시간창 내부
    const inTime = new Date("2026-09-07T13:00:00+09:00");
    const resIn = canMakePhoneCall(windowCallPref, { now: inTime });
    expect(resIn.allowed).toBe(true);

    // 2026-09-07(월요일) 15:30 -> 시간창 외부
    const outTime = new Date("2026-09-07T15:30:00+09:00");
    const resOut = canMakePhoneCall(windowCallPref, { now: outTime });
    expect(resOut.allowed).toBe(false);
    expect(resOut.reason).toContain("연락 시간 아님");
  });

  it("4. 희망 요일(days): 지정 요일(월/수/금)이 아니면 차단된다", () => {
    // 2026-09-08(화요일) 13:00 -> 화요일은 미지정
    const tueTime = new Date("2026-09-08T13:00:00+09:00");
    const resTue = canMakePhoneCall(windowCallPref, { now: tueTime });
    expect(resTue.allowed).toBe(false);
    expect(resTue.reason).toContain("연락 요일 아님");
  });
});
