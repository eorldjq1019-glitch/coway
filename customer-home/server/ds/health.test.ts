import { describe, it, expect } from "vitest";
import { buildDsHealth } from "./health.js";
import { decideWrite } from "./control.js";
import { type ControlRecord } from "./control.js";

const DEFAULT_REC: ControlRecord = {
  n: 1,
  primary: "firestore",
  open: true,
  frozenAtUs: null,
  protocol: 1,
  rehearsal: null,
  switching: false,
};

describe("ds.health (단위)", () => {
  it("public response includes code: DS_NOT_READY when boot status is not ok without exposing details", () => {
    const sRec: ControlRecord = {
      ...DEFAULT_REC,
      primary: "supabase",
      rehearsal: null,
    };
    const health = buildDsHealth({ record: sRec, status: "ok", source: "fs" }, {});
    expect(health.statusCode).toBe(503);
    expect(health.code).toBe("DS_NOT_READY");
    // Public response payload MUST NOT expose n, primary, rehearsal
    expect(health.publicPayload.code).toBe("DS_NOT_READY");
    expect((health.publicPayload as any).n).toBeUndefined();
    expect((health.publicPayload as any).primary).toBeUndefined();
    expect((health.publicPayload as any).rehearsal).toBeUndefined();
  });

  it("verbose response includes checks.ds structure with null replicationLagMs and inboxPending", () => {
    const health = buildDsHealth({ record: DEFAULT_REC, status: "ok", source: "both" }, {});
    expect(health.statusCode).toBe(200);
    expect(health.checksDs).toEqual({
      primary: "firestore",
      n: 1,
      open: true,
      protocol: 1,
      release: null,
      rehearsal: null,
      replicationLagMs: null,
      inboxPending: null,
    });
  });

  it("adds ds_control_missing warning and returns 200 when record is missing", () => {
    const health = buildDsHealth({ record: null, status: "missing", source: "none" }, {});
    expect(health.statusCode).toBe(200);
    expect(health.warnings).toContain("ds_control_missing");
  });

  it("DATA_PRIMARY checks: matches, mismatch, invalid, empty", () => {
    // Matching
    const ok = buildDsHealth({ record: DEFAULT_REC, status: "ok", source: "fs" }, { DATA_PRIMARY: "firestore" });
    expect(ok.warnings).not.toContain("ds_primary_mismatch");
    expect(ok.warnings).not.toContain("ds_data_primary_invalid");

    // Mismatch
    const mis = buildDsHealth({ record: DEFAULT_REC, status: "ok", source: "fs" }, { DATA_PRIMARY: "supabase" });
    expect(mis.warnings).toContain("ds_primary_mismatch");

    // Invalid (case mismatch, whitespace, or invalid word)
    const inv1 = buildDsHealth({ record: DEFAULT_REC, status: "ok", source: "fs" }, { DATA_PRIMARY: "Firestore" });
    expect(inv1.warnings).toContain("ds_data_primary_invalid");
    const inv2 = buildDsHealth({ record: DEFAULT_REC, status: "ok", source: "fs" }, { DATA_PRIMARY: "firestore " });
    expect(inv2.warnings).toContain("ds_data_primary_invalid");

    // Empty string: unconfigured, no warning
    const empty = buildDsHealth({ record: DEFAULT_REC, status: "ok", source: "fs" }, { DATA_PRIMARY: "" });
    expect(empty.warnings).not.toContain("ds_data_primary_invalid");
    expect(empty.warnings).not.toContain("ds_primary_mismatch");
  });

  it("proves decideWrite is independent of DATA_PRIMARY environment variable", () => {
    const envBefore = process.env.DATA_PRIMARY;
    try {
      process.env.DATA_PRIMARY = "supabase";
      const res1 = decideWrite({ record: DEFAULT_REC, self: "firestore", protocol: 1, ready: false, nowUs: 0 });
      process.env.DATA_PRIMARY = "firestore";
      const res2 = decideWrite({ record: DEFAULT_REC, self: "firestore", protocol: 1, ready: false, nowUs: 0 });
      process.env.DATA_PRIMARY = "INVALID";
      const res3 = decideWrite({ record: DEFAULT_REC, self: "firestore", protocol: 1, ready: false, nowUs: 0 });
      expect(res1).toEqual(res2);
      expect(res2).toEqual(res3);
      expect(res1.ok).toBe(true);
    } finally {
      process.env.DATA_PRIMARY = envBefore;
    }
  });
});
