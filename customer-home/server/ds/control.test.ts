import { describe, it, expect } from "vitest";
import { parseControl, decideWrite, DsFenceError } from "./control.js";
import { DS_PROTOCOL, REHEARSAL_MAX_STAY_US } from "./protocol.js";

const VALID_REHEARSAL = {
  token: "REH-20261022T0600KST",
  roundTripId: "rt-001",
  startedAtUs: 1_000_000,
  deadlineUs: 1_000_000 + 10 * 60 * 1_000_000,
  phase: "to_s" as const,
};

const VALID_F_RECORD = {
  n: 1,
  primary: "firestore" as const,
  open: true,
  frozenAtUs: null,
  protocol: DS_PROTOCOL,
  rehearsal: null,
  switching: false,
};

describe("ds.fence.deploySkew (단위)", () => {
  it("allows write when protocol matches DS_PROTOCOL", () => {
    const res = decideWrite({ record: VALID_F_RECORD, self: "firestore", protocol: 1, ready: false, nowUs: 500 });
    expect(res.ok).toBe(true);
  });

  it("rejects write with PROTOCOL when record protocol mismatches", () => {
    const skewed = { ...VALID_F_RECORD, protocol: 2 };
    const res = decideWrite({ record: skewed, self: "firestore", protocol: 1, ready: false, nowUs: 500 });
    expect(res.ok).toBe(false);
    if (!res.ok) expect(res.reason).toBe("PROTOCOL");
  });

  it("rejects protocol 0 or negative", () => {
    const p0 = { ...VALID_F_RECORD, protocol: 0 };
    const res0 = decideWrite({ record: p0, self: "firestore", protocol: 1, ready: false, nowUs: 500 });
    expect(!res0.ok && res0.reason).toBe("PROTOCOL");
  });
});

describe("parseControl and decideWrite strict validation (단위)", () => {
  it("rejects null or undefined record as RECORD_MISSING", () => {
    expect(decideWrite({ record: null, self: "firestore", protocol: 1, ready: false, nowUs: 0 })).toEqual({ ok: false, reason: "RECORD_MISSING" });
    expect(decideWrite({ record: undefined, self: "firestore", protocol: 1, ready: false, nowUs: 0 })).toEqual({ ok: false, reason: "RECORD_MISSING" });
  });

  it("rejects malformed record primitives as RECORD_INVALID", () => {
    const bads = [
      { ...VALID_F_RECORD, n: "1" },
      { ...VALID_F_RECORD, n: -1 },
      { ...VALID_F_RECORD, n: 1.5 },
      { ...VALID_F_RECORD, primary: "firebase" },
      { ...VALID_F_RECORD, primary: "" },
      { ...VALID_F_RECORD, primary: "Firestore" },
      { ...VALID_F_RECORD, open: "true" },
      { ...VALID_F_RECORD, open: undefined },
      { ...VALID_F_RECORD, protocol: null },
      { ...VALID_F_RECORD, protocol: "1" },
      { ...VALID_F_RECORD, switching: undefined },
      { ...VALID_F_RECORD, frozenAtUs: "1000" },
      { ...VALID_F_RECORD, unknownField: true },
    ];
    for (const b of bads) {
      expect(parseControl(b)).toBeNull();
      const res = decideWrite({ record: b, self: "firestore", protocol: 1, ready: false, nowUs: 0 });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.reason).toBe("RECORD_INVALID");
    }
  });

  it("rejects invalid rehearsal fields as RECORD_INVALID", () => {
    const badRehearsals: unknown[] = [
      "not-an-object",
      [],
      { ...VALID_REHEARSAL, token: "" },
      { ...VALID_REHEARSAL, token: 12345 },
      { ...VALID_REHEARSAL, token: "INVALID-TOKEN-FORMAT" },
      { ...VALID_REHEARSAL, roundTripId: "" },
      { ...VALID_REHEARSAL, roundTripId: 123 },
      { ...VALID_REHEARSAL, startedAtUs: "1000" },
      { ...VALID_REHEARSAL, startedAtUs: 1.5 },
      { ...VALID_REHEARSAL, startedAtUs: -10 },
      { ...VALID_REHEARSAL, startedAtUs: Number.NaN },
      { ...VALID_REHEARSAL, deadlineUs: "2000" },
      { ...VALID_REHEARSAL, deadlineUs: 2.5 },
      { ...VALID_REHEARSAL, phase: "unknown_phase" },
      { ...VALID_REHEARSAL, startedAtUs: 5000, deadlineUs: 5000 },
      { ...VALID_REHEARSAL, startedAtUs: 6000, deadlineUs: 5000 },
      { ...VALID_REHEARSAL, startedAtUs: 1000, deadlineUs: 1000 + REHEARSAL_MAX_STAY_US + 1 },
      { ...VALID_REHEARSAL, extra: 123 },
    ];
    for (const r of badRehearsals) {
      const rec = { ...VALID_F_RECORD, rehearsal: r };
      expect(parseControl(rec)).toBeNull();
      const res = decideWrite({ record: rec, self: "firestore", protocol: 1, ready: false, nowUs: 0 });
      expect(res.ok).toBe(false);
      if (!res.ok) expect(res.reason).toBe("RECORD_INVALID");
    }
  });

  it("checks primary and open gates", () => {
    const notPrim = decideWrite({ record: VALID_F_RECORD, self: "supabase", protocol: 1, ready: false, nowUs: 0 });
    expect(!notPrim.ok && notPrim.reason).toBe("NOT_PRIMARY");

    const closed = decideWrite({ record: { ...VALID_F_RECORD, open: false }, self: "firestore", protocol: 1, ready: false, nowUs: 0 });
    expect(!closed.ok && closed.reason).toBe("CLOSED");
  });

  it("checks NOT_READY when primary=supabase, ready=false, rehearsal=null", () => {
    const sRec = { ...VALID_F_RECORD, primary: "supabase" as const };
    const res = decideWrite({ record: sRec, self: "supabase", protocol: 1, ready: false, nowUs: 0 });
    expect(!res.ok && res.reason).toBe("NOT_READY");
  });

  it("rehearsal window boundaries: nowUs vs deadlineUs and startedAtUs", () => {
    const sRec = { ...VALID_F_RECORD, primary: "supabase" as const, rehearsal: VALID_REHEARSAL };
    const { startedAtUs, deadlineUs } = VALID_REHEARSAL;

    // nowUs = deadlineUs - 1 -> allowed
    const okBefore = decideWrite({ record: sRec, self: "supabase", protocol: 1, ready: false, nowUs: deadlineUs - 1 });
    expect(okBefore.ok).toBe(true);

    // nowUs = deadlineUs -> rejected
    const atDeadline = decideWrite({ record: sRec, self: "supabase", protocol: 1, ready: false, nowUs: deadlineUs });
    expect(!atDeadline.ok && atDeadline.reason).toBe("REHEARSAL_WINDOW");

    // nowUs = deadlineUs + 1 -> rejected
    const pastDeadline = decideWrite({ record: sRec, self: "supabase", protocol: 1, ready: false, nowUs: deadlineUs + 1 });
    expect(!pastDeadline.ok && pastDeadline.reason).toBe("REHEARSAL_WINDOW");

    // startedAtUs > nowUs (future start) -> rejected
    const beforeStart = decideWrite({ record: sRec, self: "supabase", protocol: 1, ready: false, nowUs: startedAtUs - 1 });
    expect(!beforeStart.ok && beforeStart.reason).toBe("REHEARSAL_WINDOW");

    // ready=true allows write regardless of rehearsal
    const readyTrue = decideWrite({ record: { ...sRec, rehearsal: null }, self: "supabase", protocol: 1, ready: true, nowUs: 0 });
    expect(readyTrue.ok).toBe(true);
  });

  it("handles optional rehearsalUsed array and ignores it in decision", () => {
    const recWithUsed = { ...VALID_F_RECORD, rehearsalUsed: ["REH-20261021T0500KST"] };
    const parsed = parseControl(recWithUsed);
    expect(parsed?.rehearsalUsed).toEqual(["REH-20261021T0500KST"]);
    const res = decideWrite({ record: recWithUsed, self: "firestore", protocol: 1, ready: false, nowUs: 0 });
    expect(res.ok).toBe(true);
  });

  it("DsFenceError formats message correctly", () => {
    const err = new DsFenceError("CLOSED");
    expect(err.message).toBe("write blocked by ds fence: CLOSED");
    expect(err.reason).toBe("CLOSED");
  });
});
