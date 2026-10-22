import { describe, expect, it, vi, beforeEach } from "vitest";

const mockUpdate = vi.fn();
const mockAdd = vi.fn();
const mockDocData: Record<string, any> = {};

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => ({
      doc: vi.fn((docId?: string) => ({
        id: docId || "mock-doc-id",
        get: vi.fn(async () => ({
          exists: true,
          id: docId || "mock-doc-id",
          data: () => mockDocData[docId || "default"] || {},
        })),
        update: mockUpdate,
        set: vi.fn(),
        delete: vi.fn(),
      })),
      add: mockAdd,
    })),
    runTransaction: vi.fn(),
    batch: vi.fn(),
  },
}));

vi.mock("../db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./statusHistory.js", () => ({
  appendStatusHistory: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./sensitiveEnvelopes.js", () => ({
  clearEnvelopeExpiresAt: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("./firstContact.js", () => ({
  markFirstContact: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("../../shared/leadStage.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../shared/leadStage.js")>();
  return {
    ...actual,
    assertTransition: vi.fn(),
  };
});

vi.mock("../leadAccessHelpers.js", () => ({
  assertLeadAccess: vi.fn(),
  assertLeadAccessById: vi.fn(async (id: string) => mockDocData[id] || { id, leadStage: "new" }),
  resolveBranchScope: vi.fn(() => ({ kind: "all" })),
  toLeadListItem: vi.fn((d: any) => d),
  leadSourceChannel: vi.fn(() => "web"),
}));

vi.mock("./intakePacketView.js", () => ({
  buildPacketView: vi.fn(() => ({ isReady: true, schemaVersion: 1 })),
  rebuildHqOrderedFields: vi.fn(() => []),
}));

vi.mock("./intakeSchemaGate.js", () => ({
  getEffectiveIntakeSchema: vi.fn(async () => ({ version: 1, fields: [] })),
  getIntakeSchema: vi.fn(async () => ({ version: 1, fields: [] })),
  isRrnCollectionEnabled: vi.fn(async () => false),
  stripSensitiveValues: vi.fn(() => ({})),
}));

import { updateConsultationLeadStage } from "./crm.js";
import { submitIntakeToHq } from "./intakePackets.js";
import { leadInboxRouter } from "../routers/leadInbox.js";

describe("D1A contractedAt writers integration tests (대표 경로 3개)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(mockDocData)) {
      delete mockDocData[key];
    }
  });

  describe("경로 1: leadInbox.updateStage", () => {
    const caller = leadInboxRouter.createCaller({
      user: { openId: "agent-1", role: "agent", branchId: "b1" },
    } as any);

    it("new -> won 전이 시 contractedAt 기록", async () => {
      mockDocData["lead-inbox-1"] = { id: "lead-inbox-1", leadStage: "new", contractedAt: null };
      await caller.updateStage({ id: "lead-inbox-1", stage: "won" });

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          leadStage: "won",
          contractedAt: expect.any(Object),
        })
      );
    });

    it("won -> contract-sent 전이 시 contractedAt을 새로 쓰지 않음 (기존 값 보존)", async () => {
      const existingDate = new Date("2026-09-01T10:00:00Z");
      mockDocData["lead-inbox-2"] = { id: "lead-inbox-2", leadStage: "won", contractedAt: existingDate };
      await caller.updateStage({ id: "lead-inbox-2", stage: "contract-sent" });

      expect(mockUpdate).toHaveBeenCalled();
      const lastCall = mockUpdate.mock.calls.at(-1)?.[0];
      expect(lastCall.leadStage).toBe("contract-sent");
      expect(lastCall).not.toHaveProperty("contractedAt");
    });

    it("consulting -> quote_sent 비계약 전이 시 contractedAt 기록 안 함", async () => {
      mockDocData["lead-inbox-3"] = { id: "lead-inbox-3", leadStage: "consulting", contractedAt: null };
      await caller.updateStage({ id: "lead-inbox-3", stage: "quote_sent" });

      expect(mockUpdate).toHaveBeenCalled();
      const lastCall = mockUpdate.mock.calls.at(-1)?.[0];
      expect(lastCall.leadStage).toBe("quote_sent");
      expect(lastCall).not.toHaveProperty("contractedAt");
    });
  });

  describe("경로 2: intakePackets.submitIntakeToHq", () => {
    it("new -> submitted-to-hq 전이 시 contractedAt 기록", async () => {
      mockDocData["lead-intake-1"] = {
        id: "lead-intake-1",
        leadStage: "new",
        contractedAt: null,
        values: {},
        isReady: true,
        schemaVersion: 1,
      };
      await submitIntakeToHq("lead-intake-1", { id: "actor-1", name: "김상담", role: "agent" });

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          leadStage: "submitted-to-hq",
          contractedAt: expect.any(Object),
        })
      );
    });

    it("won -> submitted-to-hq 전이 시 contractedAt이 이미 있으면 새로 쓰지 않음", async () => {
      const existingDate = new Date("2026-09-02T10:00:00Z");
      mockDocData["lead-intake-2"] = {
        id: "lead-intake-2",
        leadStage: "won",
        contractedAt: existingDate,
        values: {},
        isReady: true,
        schemaVersion: 1,
      };
      await submitIntakeToHq("lead-intake-2", { id: "actor-1", name: "김상담", role: "agent" });

      expect(mockUpdate).toHaveBeenCalled();
      const lastCall = mockUpdate.mock.calls.at(-1)?.[0];
      expect(lastCall.leadStage).toBe("submitted-to-hq");
      expect(lastCall).not.toHaveProperty("contractedAt");
    });
  });

  describe("경로 3: crm.updateConsultationLeadStage", () => {
    it("new -> won 전이 시 contractedAt 기록", async () => {
      mockDocData["lead-crm-1"] = { id: "lead-crm-1", leadStage: "new", contractedAt: null };
      await updateConsultationLeadStage({
        id: "lead-crm-1",
        leadStage: "won",
        actorId: "actor-crm",
      });

      expect(mockUpdate).toHaveBeenCalledWith(
        expect.objectContaining({
          leadStage: "won",
          contractedAt: expect.any(Object),
        })
      );
    });

    it("won -> contract-sent 전이 시 contractedAt 새로 쓰지 않음", async () => {
      const existingDate = new Date("2026-09-03T10:00:00Z");
      mockDocData["lead-crm-2"] = { id: "lead-crm-2", leadStage: "won", contractedAt: existingDate };
      await updateConsultationLeadStage({
        id: "lead-crm-2",
        leadStage: "contract-sent",
        actorId: "actor-crm",
      });

      expect(mockUpdate).toHaveBeenCalled();
      const lastCall = mockUpdate.mock.calls.at(-1)?.[0];
      expect(lastCall.leadStage).toBe("contract-sent");
      expect(lastCall).not.toHaveProperty("contractedAt");
    });

    it("consulting -> quote_sent 비계약 전이 시 contractedAt 안 씀", async () => {
      mockDocData["lead-crm-3"] = { id: "lead-crm-3", leadStage: "consulting", contractedAt: null };
      await updateConsultationLeadStage({
        id: "lead-crm-3",
        leadStage: "quote_sent",
        actorId: "actor-crm",
      });

      expect(mockUpdate).toHaveBeenCalled();
      const lastCall = mockUpdate.mock.calls.at(-1)?.[0];
      expect(lastCall.leadStage).toBe("quote_sent");
      expect(lastCall).not.toHaveProperty("contractedAt");
    });
  });
});
