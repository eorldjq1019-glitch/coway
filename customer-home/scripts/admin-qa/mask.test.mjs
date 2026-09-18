import { describe, it, expect } from "vitest";
import { z } from "zod";
import { normalizePhone } from "../../shared/phone.ts";
import { maskDoc, reviveDoc, findTimestampPaths } from "./mask.mjs";

describe("maskDoc and reviveDoc", () => {
  it("masked phone and email pass consultation schema validation", () => {
    const original = {
      phone: "010-9876-5432",
      email: "customer@domain.com",
      customerName: "홍길동"
    };
    const masked = maskDoc(original);

    // 1) Phone validation: matches normalizePhone requirement (^01[016789]\d{7,8}$)
    expect(masked.phone).toMatch(/^010\d{8}$/);
    const normalized = normalizePhone(masked.phone);
    expect(normalized).toBe(masked.phone);

    // 2) Email validation: matches z.string().email()
    const emailSchema = z.string().email();
    expect(() => emailSchema.parse(masked.email)).not.toThrow();
    expect(masked.email).toMatch(/^qa\+[a-f0-9]{8}@example\.invalid$/);

    // 3) Name masking check
    expect(masked.customerName).toBe("홍**");
  });

  it("masks secret, token, and hash keys to [masked]", () => {
    const doc = {
      userToken: "jwt-token-value-12345",
      secretEnc: "encrypted-envelope-string",
      passwordHash: "argon2id$v=19$...",
      backupCodeHashes: ["hash1", "hash2"],
      safeField: "this-is-not-a-secret"
    };
    const masked = maskDoc(doc);
    expect(masked.userToken).toBe("[masked]");
    expect(masked.secretEnc).toBe("[masked]");
    expect(masked.passwordHash).toBe("[masked]");
    expect(masked.backupCodeHashes).toBe("[masked]");
    expect(masked.safeField).toBe("this-is-not-a-secret");
  });

  it("preserves timestamps in nested array on round trip", () => {
    const date1 = new Date("2026-09-18T05:00:00.000Z");
    const date2 = new Date("2026-09-18T06:30:00.000Z");
    const doc = {
      title: "Test consultation",
      createdAt: { toDate: () => date1 },
      items: [
        { id: 1, eventTime: { toDate: () => date2 } }
      ]
    };
    const masked = maskDoc(doc);
    expect(masked.createdAt.__ts__).toBe(date1.toISOString());
    expect(masked.items[0].eventTime.__ts__).toBe(date2.toISOString());

    const paths = findTimestampPaths(masked);
    expect(paths).toContain("createdAt");
    expect(paths).toContain("items.0.eventTime");

    const MockTimestamp = {
      fromDate: (d) => ({
        toDate: () => d,
        toMillis: () => d.getTime(),
      })
    };
    const revived = reviveDoc(masked, MockTimestamp);
    expect(typeof revived.createdAt.toDate).toBe("function");
    expect(revived.createdAt.toDate().toISOString()).toBe(date1.toISOString());
    expect(typeof revived.items[0].eventTime.toDate).toBe("function");
    expect(revived.items[0].eventTime.toDate().toISOString()).toBe(date2.toISOString());
  });

  it("is deterministic: identical inputs produce identical masked outputs", () => {
    const input1 = {
      phone: "010-3333-7777",
      email: "user.specific@example.com",
      displayName: "강감찬"
    };
    const input2 = {
      phone: "010-3333-7777",
      email: "user.specific@example.com",
      displayName: "강감찬"
    };
    const masked1 = maskDoc(input1);
    const masked2 = maskDoc(input2);
    expect(masked1).toEqual(masked2);
    expect(masked1.phone).toBe(masked2.phone);
    expect(masked1.email).toBe(masked2.email);
    expect(masked1.displayName).toBe("강**");
  });
});
