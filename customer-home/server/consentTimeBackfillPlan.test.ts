import { describe, it, expect, vi } from "vitest";
import {
  planConsentTimeFix,
  runConsentTimeBackfill,
  parseBackfillArgs,
  resolveTargetProject,
  CONSENT_TIME_FIELDS,
} from "./db/consentTimeBackfillPlan.js";

function createMockFirestore(docsData: { id: string; data: Record<string, unknown> }[]) {
  const updateFns = new Map<string, ReturnType<typeof vi.fn>>();
  const startAfterCalls: unknown[] = [];
  const mockDocs = docsData.map((d, i) => {
    const fn = vi.fn().mockResolvedValue(undefined);
    updateFns.set(d.id, fn);
    return { id: d.id, data: () => d.data, updateTime: { seconds: 1700000000 + i }, ref: { update: fn } };
  });

  const firestore = {
    collection: vi.fn(() => {
      let pageLimit = 200, startDoc: { id: string } | null = null;
      const q = {
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn((lim: number) => { pageLimit = lim; return q; }),
        startAfter: vi.fn((doc: { id: string }) => { startDoc = doc; startAfterCalls.push(doc); return q; }),
        get: vi.fn(async () => {
          const startIdx = startDoc ? mockDocs.findIndex((m) => m.id === startDoc?.id) + 1 : 0;
          const slice = mockDocs.slice(startIdx, startIdx + pageLimit);
          return { docs: slice, empty: slice.length === 0 };
        }),
      };
      return q;
    }),
  };
  return { firestore, mockDocs, updateFns, startAfterCalls };
}

describe("PL-B2c2-1 planConsentTimeFix", () => {
  it("verifies fields, UTC/offset equivalence, trim, and non-exposure of raw values", () => {
    expect(CONSENT_TIME_FIELDS).toEqual(["marketingConsentAt", "marketingOptOutAt", "updatedAt"]);
    const utc = planConsentTimeFix({ marketingConsentAt: "2026-09-01T10:00:00Z" });
    const kst = planConsentTimeFix({ marketingConsentAt: "2026-09-01T19:00:00+09:00" });
    const trim = planConsentTimeFix({ marketingConsentAt: " 2026-09-01T10:00:00.123Z " });
    expect(utc.updates.marketingConsentAt?.getTime()).toBe(kst.updates.marketingConsentAt?.getTime());
    expect(trim.updates.marketingConsentAt?.toISOString()).toBe("2026-09-01T10:00:00.123Z");

    const multi = planConsentTimeFix({
      marketingConsentAt: "2026-09-01T10:00:00Z",
      marketingOptOutAt: "2026-09-02T10:00:00Z",
      updatedAt: "2026-09-03T10:00:00Z",
    });
    expect(Object.keys(multi.updates)).toEqual([...CONSENT_TIME_FIELDS]);
    for (const item of multi.skipped as Record<string, unknown>[]) {
      expect(item).not.toHaveProperty("raw");
    }
  });

  it("skips date-only, no-offset, unparseable, and ignores non-strings", () => {
    expect(planConsentTimeFix({ marketingConsentAt: "2026-09-01" }).skipped).toEqual([
      { field: "marketingConsentAt", reason: "date-only" },
    ]);
    for (const val of ["2026-09-01T10:00:00", "abc", "2026-09-01T10:00:00+0900"]) {
      expect(planConsentTimeFix({ marketingConsentAt: val }).skipped[0]?.reason).toBe("no-offset");
    }
    for (const val of ["2026-02-30T10:00:00Z", "", "   "]) {
      expect(planConsentTimeFix({ marketingConsentAt: val }).skipped[0]?.reason).toBe("unparseable");
    }
    const nonStr = planConsentTimeFix({
      marketingConsentAt: new Date(),
      marketingOptOutAt: { toDate: () => new Date() },
      updatedAt: 1700000000,
      extra: null,
    });
    expect(nonStr.updates).toEqual({});
    expect(nonStr.skipped).toEqual([]);
  });
});

describe("PL-B2c2-2 runConsentTimeBackfill", () => {
  const sampleDocs = [
    { id: "doc1", data: { marketingConsentAt: "2026-09-01T10:00:00Z" } },
    { id: "doc2", data: { marketingOptOutAt: "2026-09-02T10:00:00Z" } },
    { id: "doc3", data: { marketingConsentAt: new Date() } },
    { id: "doc4", data: { marketingConsentAt: "2026-09-01" } },
    { id: "doc5", data: { other: 123 } },
  ];

  it("scans 5 docs across 3 pages, planned 2, skipped date-only 1, verifies startAfter and log sanitization", async () => {
    const { firestore, startAfterCalls, mockDocs } = createMockFirestore(sampleDocs);
    const logs: string[] = [];
    const res = await runConsentTimeBackfill(firestore as never, { apply: false, page: 2, log: (s) => logs.push(s) });
    expect(res.scanned).toBe(5);
    expect(res.planned).toBe(2);
    expect(res.skipped["date-only"]).toBe(1);
    expect(res.written).toBe(0);
    expect(startAfterCalls[0]).toBe(mockDocs[1]);
    expect(logs.join("\n")).not.toContain("2026-09-01T10:00:00Z");
  });

  it("dry-run performs 0 updates, apply confirm mismatch throws and writes 0", async () => {
    const { firestore, updateFns } = createMockFirestore(sampleDocs);
    await runConsentTimeBackfill(firestore as never, { apply: false, page: 2, log: () => {} });
    for (const fn of updateFns.values()) expect(fn).not.toHaveBeenCalled();

    await expect(
      runConsentTimeBackfill(firestore as never, { apply: true, confirm: 1, page: 2, log: () => {} }),
    ).rejects.toThrow("확인 건수 불일치: 예정 2건, --confirm 1");
    for (const fn of updateFns.values()) expect(fn).not.toHaveBeenCalled();
  });

  it("apply with confirm match executes updates with lastUpdateTime precondition", async () => {
    const { firestore, updateFns, mockDocs } = createMockFirestore(sampleDocs);
    const res = await runConsentTimeBackfill(firestore as never, { apply: true, confirm: 2, page: 2, log: () => {} });
    expect(res.written).toBe(2);
    expect(res.conflicts).toBe(0);
    expect(updateFns.get("doc1")).toHaveBeenCalledWith(
      expect.objectContaining({ marketingConsentAt: expect.any(Date) }),
      { lastUpdateTime: mockDocs[0].updateTime },
    );
    expect(updateFns.get("doc2")).toHaveBeenCalledWith(
      expect.objectContaining({ marketingOptOutAt: expect.any(Date) }),
      { lastUpdateTime: mockDocs[1].updateTime },
    );
  });

  it("handles FAILED_PRECONDITION as conflict, rethrows other errors, and honors limit", async () => {
    const { firestore, updateFns } = createMockFirestore(sampleDocs);
    updateFns.get("doc1")?.mockRejectedValueOnce({ code: 9, message: "FAILED_PRECONDITION" });
    const res = await runConsentTimeBackfill(firestore as never, { apply: true, confirm: 2, page: 2, log: () => {} });
    expect(res.conflicts).toBe(1);
    expect(res.written).toBe(1);

    updateFns.get("doc1")?.mockRejectedValueOnce(new Error("network error"));
    await expect(
      runConsentTimeBackfill(firestore as never, { apply: true, confirm: 2, page: 2, log: () => {} }),
    ).rejects.toThrow("network error");

    const limRes = await runConsentTimeBackfill(firestore as never, { apply: false, limit: 3, page: 2, log: () => {} });
    expect(limRes.scanned).toBe(3);
  });
});

describe("PL-B2c2-3 parseBackfillArgs & resolveTargetProject", () => {
  it("parseBackfillArgs handles dry-run, apply ok, and all invalid cases", () => {
    const dry = parseBackfillArgs([]);
    expect(dry.ok).toBe(true);
    if (dry.ok) expect(dry.args).toMatchObject({ apply: false, page: 200 });

    const applyOk = parseBackfillArgs(["--apply", "--project", "p", "--confirm", "2"]);
    expect(applyOk.ok).toBe(true);
    if (applyOk.ok) expect(applyOk.args).toMatchObject({ apply: true, project: "p", confirm: 2 });

    for (const bad of ["2oops", "1.5", "", "0", "-1"]) {
      expect(parseBackfillArgs(["--confirm", bad]).ok).toBe(false);
    }
    expect(parseBackfillArgs(["--confirm", "2", "--confirm", "3"]).ok).toBe(false);
    expect(parseBackfillArgs(["--apply", "--project", "p"]).ok).toBe(false);
    expect(parseBackfillArgs(["--page", "401"]).ok).toBe(false);
    expect(parseBackfillArgs(["--force"]).ok).toBe(false);
  });

  it("resolveTargetProject checks precedence, apply match, and trims correctly", () => {
    expect(resolveTargetProject({ envProjectId: "B", saProjectId: "A", cli: "A" }).ok).toBe(false);
    expect(resolveTargetProject({ saProjectId: "A", cli: "A" })).toEqual({ ok: true, projectId: "A" });
    expect(resolveTargetProject({ envProjectId: "A", saProjectId: "A", cli: "A" })).toEqual({ ok: true, projectId: "A" });
    expect(resolveTargetProject({ apply: true, saProjectId: "A" }).ok).toBe(false);
    expect(resolveTargetProject({ saProjectId: "A", cli: " A " })).toEqual({ ok: true, projectId: "A" });
  });
});
