import { describe, it, expect } from "vitest";
import {
  kstHour,
  checkAdAllowed,
  decorateAd,
  estimateCost,
  isOlderThanTwoYears,
  TWO_YEARS_MS,
} from "./smsPolicy.js";

describe("smsPolicy", () => {
  it("kstHour calculations using UTC dates", () => {
    // 2026-10-11 11:59:00 UTC = 20:59:00 KST
    const date2059 = new Date("2026-10-11T11:59:00Z");
    expect(kstHour(date2059)).toBe(20);

    // 2026-10-11 12:00:00 UTC = 21:00:00 KST
    const date2100 = new Date("2026-10-11T12:00:00Z");
    expect(kstHour(date2100)).toBe(21);

    // 2026-10-10 22:59:00 UTC = 2026-10-11 07:59:00 KST
    const date0759 = new Date("2026-10-10T22:59:00Z");
    expect(kstHour(date0759)).toBe(7);

    // 2026-10-10 23:00:00 UTC = 2026-10-11 08:00:00 KST
    const date0800 = new Date("2026-10-10T23:00:00Z");
    expect(kstHour(date0800)).toBe(8);
  });

  it("checkAdAllowed - night hours (21:00 ~ 07:59 KST)", () => {
    const lead = { marketingConsentAt: new Date("2026-10-01T00:00:00Z") };

    // KST 20:59 -> allowed
    const date2059 = new Date("2026-10-11T11:59:00Z");
    expect(checkAdAllowed(lead, date2059)).toEqual({ ok: true });

    // KST 21:00 -> night
    const date2100 = new Date("2026-10-11T12:00:00Z");
    expect(checkAdAllowed(lead, date2100)).toEqual({
      ok: false,
      reason: "night",
    });

    // KST 07:59 -> night
    const date0759 = new Date("2026-10-10T22:59:00Z");
    expect(checkAdAllowed(lead, date0759)).toEqual({
      ok: false,
      reason: "night",
    });

    // KST 08:00 -> allowed
    const date0800 = new Date("2026-10-10T23:00:00Z");
    expect(checkAdAllowed(lead, date0800)).toEqual({ ok: true });
  });

  it("checkAdAllowed - consent status (no consent, opt-out, consent expired)", () => {
    const now = new Date("2026-10-11T02:00:00Z"); // KST 11:00

    expect(checkAdAllowed({}, now)).toEqual({
      ok: false,
      reason: "no_consent",
    });

    expect(
      checkAdAllowed(
        {
          marketingConsentAt: new Date("2026-01-01"),
          marketingOptOutAt: new Date("2026-05-01"),
        },
        now
      )
    ).toEqual({ ok: false, reason: "opted_out" });

    expect(
      checkAdAllowed(
        {
          marketingConsentAt: new Date("2024-10-10T00:00:00Z"),
        },
        now
      )
    ).toEqual({ ok: false, reason: "consent_expired" });
  });

  it("checkAdAllowed - exact TWO_YEARS_MS boundary", () => {
    const now = new Date("2026-10-11T02:00:00Z");
    const exactConsentDate = new Date(now.getTime() - TWO_YEARS_MS);

    expect(isOlderThanTwoYears(exactConsentDate, now)).toBe(true);
    expect(
      checkAdAllowed({ marketingConsentAt: exactConsentDate }, now)
    ).toEqual({ ok: false, reason: "consent_expired" });

    const freshConsentDate = new Date(now.getTime() - TWO_YEARS_MS + 1000);
    expect(isOlderThanTwoYears(freshConsentDate, now)).toBe(false);
    expect(
      checkAdAllowed({ marketingConsentAt: freshConsentDate }, now)
    ).toEqual({ ok: true });
  });

  it("decorateAd - formatting and missing optOutNumber error", () => {
    const decorated = decorateAd("코웨이 렌탈 소식", {
      company: "더좋은컴퍼니",
      optOutNumber: "080-123-4567",
    });
    expect(decorated).toContain("(광고)[더좋은컴퍼니]");
    expect(decorated).toContain("코웨이 렌탈 소식");
    expect(decorated).toContain("무료수신거부 080-123-4567");

    expect(() =>
      decorateAd("본문", { company: "더좋은", optOutNumber: "" })
    ).toThrow("광고 발송을 위한 무료수신거부 번호가 설정되지 않았습니다.");
  });

  it("estimateCost - SMS (<=90 bytes) vs LMS (>90 bytes)", () => {
    const chars45 = "가".repeat(45);
    expect(estimateCost(chars45)).toEqual({ type: "SMS", won: 18 });

    const chars46 = "가".repeat(46);
    expect(estimateCost(chars46)).toEqual({ type: "LMS", won: 45 });

    expect(estimateCost(chars45, "aligo")).toEqual({ type: "SMS", won: 8.4 });
    expect(estimateCost(chars46, "aligo")).toEqual({ type: "LMS", won: 25.9 });
  });
});
