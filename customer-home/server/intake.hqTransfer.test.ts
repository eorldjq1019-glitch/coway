import { describe, it, expect, vi, beforeEach } from "vitest";

const mockStore: Record<string, Record<string, any>> = {};

vi.mock("./_core/firestore.js", () => {
  const getDoc = (coll: string, id: string) => {
    return {
      id,
      exists: !!mockStore[coll]?.[id],
      data: () => mockStore[coll]?.[id] || {},
    };
  };

  return {
    firestore: {
      collection: vi.fn((collName: string) => ({
        doc: vi.fn((docId: string) => ({
          get: vi.fn(async () => getDoc(collName, docId)),
          set: vi.fn(async (data: any) => {
            if (!mockStore[collName]) mockStore[collName] = {};
            mockStore[collName][docId] = { ...data };
          }),
          update: vi.fn(async (data: any) => {
            if (!mockStore[collName]) mockStore[collName] = {};
            mockStore[collName][docId] = {
              ...(mockStore[collName][docId] || {}),
              ...data,
            };
          }),
          delete: vi.fn(async () => {
            if (mockStore[collName]) {
              delete mockStore[collName][docId];
            }
          }),
        })),
        add: vi.fn(async (data: any) => {
          const id = `auto-${Date.now()}`;
          if (!mockStore[collName]) mockStore[collName] = {};
          mockStore[collName][id] = { ...data };
          return { id };
        }),
      })),
    },
  };
});

import { submitIntakeToHq, confirmHqTransferred } from "./db/intakePackets.js";

describe("M35a: Intake HQ Transfer & Sensitive Envelope Lifecycle", () => {
  const consultationId = "cons-test-100";
  const actor = { id: "agent-kim", name: "김상담", role: "agent" };

  beforeEach(() => {
    for (const key of Object.keys(mockStore)) {
      delete mockStore[key];
    }

    mockStore["consultationRequests"] = {
      [consultationId]: {
        id: consultationId,
        customerName: "홍길동",
        leadStage: "in-progress",
        status: "in-progress",
      },
    };

    mockStore["intakePackets"] = {
      [consultationId]: {
        consultationId,
        isReady: true,
        schemaVersion: 1,
        values: { contractorName: "홍길동" },
      },
    };

    mockStore["sensitiveEnvelopes"] = {
      [consultationId]: {
        consultationId,
        cipherText: "encrypted-bank-account",
        iv: "mock-iv",
        authTag: "mock-tag",
        last4: "5678",
      },
    };
  });

  it("leaves sensitive envelope intact when submitIntakeToHq is executed", async () => {
    const res = await submitIntakeToHq(consultationId, actor);
    expect(res.success).toBe(true);

    const lead = mockStore["consultationRequests"][consultationId];
    expect(lead.leadStage).toBe("submitted-to-hq");
    expect(lead.status).toBe("submitted-to-hq");

    // Envelope MUST still exist for manual agent transfer to Coway HQ portal
    const envelope = mockStore["sensitiveEnvelopes"]?.[consultationId];
    expect(envelope).toBeDefined();
    expect(envelope.last4).toBe("5678");
  });

  it("deletes sensitive envelope when confirmHqTransferred is executed", async () => {
    // 1. First submit to HQ
    await submitIntakeToHq(consultationId, actor);
    expect(mockStore["sensitiveEnvelopes"]?.[consultationId]).toBeDefined();

    // 2. Later, after inputting into Coway HQ system, agent confirms completion
    const confirmRes = await confirmHqTransferred(consultationId, actor);
    expect(confirmRes.success).toBe(true);

    const lead = mockStore["consultationRequests"][consultationId];
    expect(lead.leadStage).toBe("hq-transferred");
    expect(lead.status).toBe("hq-transferred");

    // Envelope MUST be permanently deleted
    expect(mockStore["sensitiveEnvelopes"]?.[consultationId]).toBeUndefined();
  });
});
