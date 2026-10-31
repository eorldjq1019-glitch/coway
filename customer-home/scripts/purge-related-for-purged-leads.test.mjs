import { describe, it, expect, vi, beforeEach } from "vitest";
import {
  inspectRemainingPII,
  runPurgeRelatedForPurgedLeads,
} from "./purge-related-for-purged-leads.ts";
import * as retentionScope from "../server/db/retentionScope.ts";

describe("purge-related-for-purged-leads unit tests", () => {
  let mockDb;
  let mockDocs;
  let writtenData;

  beforeEach(() => {
    writtenData = {};
    mockDocs = [
      {
        id: "lead-doc-0001",
        data: () => ({
          name: "홍길동",
          isPurged: true,
          relatedPurgedAt: "2026-10-01T00:00:00Z",
          statusHistory: [{ note: "비공개 상담 내용" }],
        }),
        ref: {
          update: vi.fn(async (payload) => {
            writtenData["lead-doc-0001"] = payload;
          }),
        },
      },
      {
        id: "lead-doc-0002",
        data: () => ({
          name: "이순신",
          isPurged: true,
          statusHistory: [{ note: "" }],
        }),
        ref: {
          update: vi.fn(async (payload) => {
            writtenData["lead-doc-0002"] = payload;
          }),
        },
      },
    ];

    mockDb = {
      collection: (col) => {
        if (col === "consultationRequests") {
          return {
            where: () => ({
              orderBy: () => ({
                limit: () => ({
                  get: async () => ({ docs: mockDocs }),
                  startAfter: () => ({
                    get: async () => ({ docs: [] }),
                  }),
                }),
              }),
            }),
          };
        }
        if (col === "consultationActivities") {
          return {
            where: (f, op, id) => ({
              get: async () => ({
                docs: id === "lead-doc-0001" ? [{ data: () => ({ body: "민감 메모 내용" }) }] : [],
              }),
            }),
          };
        }
        if (col === "partnerBankAccounts") {
          return {
            doc: (id) => ({
              get: async () => ({ exists: id === "lead-doc-0001" }),
            }),
          };
        }
        if (col === "partner_documents") {
          return {
            where: (f, op, id) => ({
              get: async () => ({
                docs: id === "lead-doc-0001" ? [{ id: "doc-1" }] : [],
              }),
            }),
          };
        }
        if (col === "referralCodes") {
          return {
            where: (f, op, id) => ({
              get: async () => ({
                docs: id === "lead-doc-0001" ? [{ data: () => ({ ownerName: "소유자명" }) }] : [],
              }),
            }),
          };
        }
        return {
          get: async () => ({ docs: [] }),
          doc: () => ({ get: async () => ({ exists: false }) }),
        };
      },
    };
  });

  it("inspectRemainingPII counts remaining items correctly and produces no writes", async () => {
    const data = mockDocs[0].data();
    const counts = await inspectRemainingPII(mockDb, "lead-doc-0001", data);
    expect(counts.activitiesWithBody).toBe(1);
    expect(counts.statusHistoryWithNote).toBe(1);
    expect(counts.partnerBankAccountExists).toBe(1);
    expect(counts.partnerDocumentsCount).toBe(1);
    expect(counts.referralCodesWithOwnerName).toBe(1);
    expect(counts.totalRemaining).toBe(5);
    expect(Object.keys(writtenData).length).toBe(0);
  });

  it("dry-run without --rerun-done skips already processed leads, writes 0, logs no PII raw text", async () => {
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const purgeSpy = vi.spyOn(retentionScope, "purgeLeadRelated");

    const summary = await runPurgeRelatedForPurgedLeads({ apply: false, rerunDone: false }, mockDb);
    expect(summary.scanned).toBe(2);
    expect(summary.candidates).toBe(1); // lead-doc-0001 is skipped
    expect(summary.written).toBe(0);
    expect(purgeSpy).not.toHaveBeenCalled();

    const loggedLines = consoleSpy.mock.calls.map((c) => c.join(" ")).join("\n");
    expect(loggedLines.includes("홍길동")).toBe(false);
    expect(loggedLines.includes("비공개 상담 내용")).toBe(false);
    expect(loggedLines.includes("민감 메모 내용")).toBe(false);
    consoleSpy.mockRestore();
  });

  it("dry-run with --rerun-done inspects both leads, writes 0", async () => {
    const consoleSpy = vi.spyOn(console, "log").mockImplementation(() => {});
    const summary = await runPurgeRelatedForPurgedLeads({ apply: false, rerunDone: true }, mockDb);
    expect(summary.candidates).toBe(2);
    expect(summary.written).toBe(0);
    expect(Object.keys(writtenData).length).toBe(0);
    consoleSpy.mockRestore();
  });

  it("apply with --rerun-done calls purgeLeadRelated and writes update to Firestore", async () => {
    const purgeSpy = vi.spyOn(retentionScope, "purgeLeadRelated").mockResolvedValue({
      errors: [],
    });

    const summary = await runPurgeRelatedForPurgedLeads({ apply: true, rerunDone: true, project: "coway-2026" }, mockDb);
    expect(summary.candidates).toBe(2);
    expect(summary.written).toBe(2);
    expect(purgeSpy).toHaveBeenCalledTimes(2);
    expect(mockDocs[0].ref.update).toHaveBeenCalled();
    expect(mockDocs[1].ref.update).toHaveBeenCalled();
  });

  it("apply with mismatched project terminates with exit(2)", async () => {
    const exitSpy = vi.spyOn(process, "exit").mockImplementation((code) => {
      throw new Error(`EXIT_${code}`);
    });
    await expect(
      runPurgeRelatedForPurgedLeads({ apply: true, rerunDone: true, project: "wrong-project" }, mockDb)
    ).rejects.toThrow("EXIT_2");
    exitSpy.mockRestore();
  });
});
