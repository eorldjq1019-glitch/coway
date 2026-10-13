import { describe, it, expect } from "vitest";
import {
  maskEmail,
  summarizeSecurity,
  UNMASK_THRESHOLD_24H,
} from "./securityAlerts.js";

describe("shared/securityAlerts", () => {
  it("masks email correctly", () => {
    expect(maskEmail("abcdef@x.com")).toBe("ab***@x.com");
    expect(maskEmail(null)).toBe("(알 수 없음)");
  });

  it("counts unmask_phone actions and flags over threshold", () => {
    const logs = Array.from({ length: 31 }, () => ({
      actorId: "emp-1",
      actorEmail: "abcdef@x.com",
      action: "consultation.unmask_phone",
      createdAt: new Date("2026-10-13T10:00:00+09:00"),
    }));

    const summary = summarizeSecurity(logs, 2000);
    expect(summary.unmaskTop).toHaveLength(1);
    expect(summary.unmaskTop[0].count).toBe(31);
    expect(summary.unmaskTop[0].over).toBe(true);
    expect(summary.unmaskTop[0].who).toBe("ab***@x.com");
  });

  it("does not count other actions in unmaskTop", () => {
    const logs = [
      {
        actorId: "emp-1",
        actorEmail: "user@example.com",
        action: "consultation.read",
        createdAt: new Date("2026-10-13T10:00:00+09:00"),
      },
      {
        actorId: "emp-2",
        actorEmail: "user2@example.com",
        action: "consultation.update",
        createdAt: new Date("2026-10-13T10:00:00+09:00"),
      },
    ];

    const summary = summarizeSecurity(logs, 2000);
    expect(summary.unmaskTop).toHaveLength(0);
  });

  it("includes lateNight sensitive actions at 02:00 KST (17:00 UTC) and excludes 10:00 KST", () => {
    const lateLog = {
      actorId: "emp-1",
      actorEmail: "abcdef@x.com",
      action: "consultation.unmask_phone",
      createdAt: new Date("2026-10-12T17:00:00Z"),
    };
    const dayLog = {
      actorId: "emp-2",
      actorEmail: "day@x.com",
      action: "partner.reveal_bank_account",
      createdAt: new Date("2026-10-13T01:00:00Z"),
    };

    const summary = summarizeSecurity([lateLog, dayLog], 2000);
    expect(summary.lateNight).toHaveLength(1);
    expect(summary.lateNight[0].who).toBe("ab***@x.com");
    expect(summary.lateNight[0].count).toBe(1);
  });

  it("flags truncated when logs length equals or exceeds limit", () => {
    const limit = 5;
    const logs = Array.from({ length: limit }, (_, i) => ({
      actorId: `emp-${i}`,
      actorEmail: `user${i}@example.com`,
      action: "consultation.read",
      createdAt: new Date(),
    }));

    const summary = summarizeSecurity(logs, limit);
    expect(summary.truncated).toBe(true);

    const summaryUnder = summarizeSecurity(logs.slice(0, 4), limit);
    expect(summaryUnder.truncated).toBe(false);
  });
});
