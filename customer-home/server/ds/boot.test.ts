import { describe, it, expect } from "vitest";
import { dsBootStatus } from "./boot.js";
import { type ControlRecord } from "./control.js";

const BASE_RECORD: ControlRecord = {
  n: 1,
  primary: "firestore",
  open: true,
  frozenAtUs: null,
  protocol: 1,
  rehearsal: null,
  switching: false,
};

describe("ds.boot.supabaseRefused (단위)", () => {
  it("rejects when primary=supabase, ready=false, and rehearsal is null", () => {
    const rec: ControlRecord = { ...BASE_RECORD, primary: "supabase" };
    const res = dsBootStatus({ record: rec, ready: false });
    expect(res).toEqual({ ok: false, code: "DS_NOT_READY" });
  });

  it("allows when primary=firestore regardless of ready state", () => {
    expect(dsBootStatus({ record: BASE_RECORD, ready: false })).toEqual({ ok: true });
    expect(dsBootStatus({ record: BASE_RECORD, ready: true })).toEqual({ ok: true });
  });

  it("allows with warning when record is missing or read failed", () => {
    const missing = dsBootStatus({ record: null });
    expect(missing.ok).toBe(true);
    expect(missing.warning).toBe("ds_control_missing");

    const readErr = dsBootStatus({ record: null, readError: true });
    expect(readErr.ok).toBe(true);
    expect(readErr.warning).toBe("ds_control_unreadable");
  });
});

describe("ds.boot.rehearsalWindow (단위)", () => {
  const rehearsal = {
    token: "REH-20261022T0600KST",
    roundTripId: "rt-1",
    startedAtUs: 10_000_000,
    deadlineUs: 20_000_000,
    phase: "to_s" as const,
  };
  const sRec: ControlRecord = { ...BASE_RECORD, primary: "supabase", rehearsal };

  it("allows boot inside rehearsal window and rejects outside boundaries (±1µs)", () => {
    // Exactly inside
    expect(dsBootStatus({ record: sRec, ready: false, nowUs: 15_000_000 })).toEqual({ ok: true });

    // Boundary: deadlineUs - 1 -> allowed
    expect(dsBootStatus({ record: sRec, ready: false, nowUs: rehearsal.deadlineUs - 1 })).toEqual({ ok: true });

    // Boundary: deadlineUs -> rejected
    expect(dsBootStatus({ record: sRec, ready: false, nowUs: rehearsal.deadlineUs })).toEqual({
      ok: false,
      code: "DS_NOT_READY",
    });

    // Boundary: deadlineUs + 1 -> rejected
    expect(dsBootStatus({ record: sRec, ready: false, nowUs: rehearsal.deadlineUs + 1 })).toEqual({
      ok: false,
      code: "DS_NOT_READY",
    });
  });

  it("rejects when rehearsal startedAtUs > nowUs (future start)", () => {
    // Intent: Future scheduled rehearsal cannot be used before its declared start time
    const res = dsBootStatus({ record: sRec, ready: false, nowUs: rehearsal.startedAtUs - 1 });
    expect(res).toEqual({ ok: false, code: "DS_NOT_READY" });
  });

  it("allows when ready=true even if rehearsal is null or expired", () => {
    const expired: ControlRecord = { ...sRec, rehearsal: { ...rehearsal, deadlineUs: 100 } };
    expect(dsBootStatus({ record: expired, ready: true, nowUs: 500 })).toEqual({ ok: true });
  });
});
