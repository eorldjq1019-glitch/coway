import { describe, it, expect } from "vitest";
import {
  planConsentTimeFix,
  CONSENT_TIME_FIELDS,
} from "./db/consentTimeBackfillPlan.js";

describe("PL-B2c2-1 planConsentTimeFix", () => {
  it("CONSENT_TIME_FIELDS contains expected 3 fields", () => {
    expect(CONSENT_TIME_FIELDS).toEqual([
      "marketingConsentAt",
      "marketingOptOutAt",
      "updatedAt",
    ]);
  });

  it("parses UTC and offset strings to matching timestamp Date", () => {
    const utcRes = planConsentTimeFix({ marketingConsentAt: "2026-09-01T10:00:00Z" });
    const kstRes = planConsentTimeFix({ marketingConsentAt: "2026-09-01T19:00:00+09:00" });
    const trimRes = planConsentTimeFix({ marketingConsentAt: " 2026-09-01T10:00:00.123Z " });

    expect(utcRes.updates.marketingConsentAt).toBeInstanceOf(Date);
    expect(kstRes.updates.marketingConsentAt).toBeInstanceOf(Date);
    expect(utcRes.updates.marketingConsentAt?.getTime()).toBe(
      kstRes.updates.marketingConsentAt?.getTime(),
    );
    expect(trimRes.updates.marketingConsentAt?.toISOString()).toBe(
      "2026-09-01T10:00:00.123Z",
    );
  });

  it("skips date-only as date-only without guessing timezone", () => {
    const res = planConsentTimeFix({ marketingConsentAt: "2026-09-01" });
    expect(res.updates).toEqual({});
    expect(res.skipped).toEqual([{ field: "marketingConsentAt", reason: "date-only" }]);
  });

  it("skips no-offset strings", () => {
    const res1 = planConsentTimeFix({ marketingConsentAt: "2026-09-01T10:00:00" });
    const res2 = planConsentTimeFix({ marketingConsentAt: "abc" });
    const res3 = planConsentTimeFix({ marketingConsentAt: "2026-09-01T10:00:00+0900" });

    expect(res1.skipped).toEqual([{ field: "marketingConsentAt", reason: "no-offset" }]);
    expect(res2.skipped).toEqual([{ field: "marketingConsentAt", reason: "no-offset" }]);
    expect(res3.skipped).toEqual([{ field: "marketingConsentAt", reason: "no-offset" }]);
  });

  it("skips invalid dates or empty strings as unparseable", () => {
    const res1 = planConsentTimeFix({ marketingConsentAt: "2026-02-30T10:00:00Z" });
    const res2 = planConsentTimeFix({ marketingConsentAt: "" });
    const res3 = planConsentTimeFix({ marketingConsentAt: "   " });

    expect(res1.skipped).toEqual([{ field: "marketingConsentAt", reason: "unparseable" }]);
    expect(res2.skipped).toEqual([{ field: "marketingConsentAt", reason: "unparseable" }]);
    expect(res3.skipped).toEqual([{ field: "marketingConsentAt", reason: "unparseable" }]);
  });

  it("does nothing for non-string values", () => {
    const res = planConsentTimeFix({
      marketingConsentAt: new Date(),
      marketingOptOutAt: { toDate: () => new Date() },
      updatedAt: 1700000000,
      extra: null,
      missing: undefined,
    });
    expect(res.updates).toEqual({});
    expect(res.skipped).toEqual([]);
  });

  it("handles all three fields simultaneously and does not expose raw values", () => {
    const res = planConsentTimeFix({
      marketingConsentAt: "2026-09-01T10:00:00Z",
      marketingOptOutAt: "2026-09-02T10:00:00Z",
      updatedAt: "2026-09-03T10:00:00Z",
      name: "홍길동",
      phone: "010-1234-5678",
    });
    expect(Object.keys(res.updates)).toEqual([
      "marketingConsentAt",
      "marketingOptOutAt",
      "updatedAt",
    ]);
    expect(res.skipped).toEqual([]);
    for (const item of res.skipped as Record<string, unknown>[]) {
      expect(item).not.toHaveProperty("raw");
      expect(item).not.toHaveProperty("value");
    }
  });
});
