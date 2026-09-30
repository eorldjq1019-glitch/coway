import { describe, it, expect } from "vitest";
import { trackingEventSchema } from "./partnersSchemas";

const base = {
  eventType: "page_view" as const,
  path: "/",
  visitorId: "1e270f11-a8fa-4b2b-9c1d-000000000001",
};

describe("trackingEventSchema referralCode normalization", () => {
  it("normalizes valid lowercase referral code to uppercase", () => {
    const res = trackingEventSchema.safeParse({ ...base, referralCode: "cwref01" });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.referralCode).toBe("CWREF01");
    }
  });

  it("preserves already uppercase valid referral code", () => {
    const res = trackingEventSchema.safeParse({ ...base, referralCode: "CWREF01" });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.referralCode).toBe("CWREF01");
    }
  });

  it("drops invalid code formats under 32 chars and rejects over 32 chars", () => {
    for (const code of ["a/b", "AB", "a b"]) {
      const res = trackingEventSchema.safeParse({ ...base, referralCode: code });
      expect(res.success).toBe(true);
      if (res.success) {
        expect(res.data.referralCode).toBeUndefined();
      }
    }
    const tooLong = trackingEventSchema.safeParse({ ...base, referralCode: "X".repeat(33) });
    expect(tooLong.success).toBe(false);
  });

  it("accepts event without referral code", () => {
    const res = trackingEventSchema.safeParse(base);
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.referralCode).toBeUndefined();
    }
  });

  it("does not affect other fields when invalid referral code is dropped", () => {
    const res = trackingEventSchema.safeParse({ ...base, utmSource: "fb", referralCode: "a/b" });
    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.utmSource).toBe("fb");
      expect(res.data.referralCode).toBeUndefined();
    }
  });
});
