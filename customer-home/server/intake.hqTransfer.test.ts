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
      collection: vi.fn((collName: string) => {
        let isStaleQuery = false;
        const colObj: any = {
          doc: vi.fn((docId: string) => ({
            id: docId,
            ref: {
              id: docId,
              delete: vi.fn(async () => {
                delete mockStore[collName]?.[docId];
              }),
            },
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
          where: vi.fn((field: string) => {
            if (field === "expiresAt") isStaleQuery = true;
            return colObj;
          }),
          limit: vi.fn().mockReturnThis(),
          get: vi.fn(async () => {
            const items = mockStore[collName] || {};
            const ids = isStaleQuery
              ? Object.keys(items).filter((id) => items[id].expiresAt && items[id].expiresAt <= Date.now())
              : Object.keys(items);
            const docs = ids.map((id) => ({
              id,
              ref: {
                id,
                delete: vi.fn(async () => {
                  delete mockStore[collName]?.[id];
                }),
              },
              data: () => items[id],
            }));
            return {
              empty: docs.length === 0,
              size: docs.length,
              docs,
            };
          }),
          add: vi.fn(async (data: any) => {
            const id = `auto-${Date.now()}-${Math.random()}`;
            if (!mockStore[collName]) mockStore[collName] = {};
            mockStore[collName][id] = { ...data };
            return { id };
          }),
        };
        return colObj;
      }),
      batch: vi.fn(() => ({
        delete: vi.fn((ref: any) => {
          for (const coll of Object.keys(mockStore)) {
            if (mockStore[coll]?.[ref.id]) delete mockStore[coll][ref.id];
          }
        }),
        commit: vi.fn().mockResolvedValue(undefined),
      })),
    },
  };
});

import { submitIntakeToHq, confirmHqTransferred } from "./db/intakePackets.js";
import { cleanupStaleSensitiveEnvelopes } from "./db/sensitiveEnvelopes.js";

describe("HOTFIX13-A: Intake HQ Transfer & Sensitive Envelope Lifecycle", () => {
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

  it("(a) confirmHqTransferred가 봉투를 수동 삭제하지 않는다", async () => {
    await submitIntakeToHq(consultationId, actor);
    expect(mockStore["sensitiveEnvelopes"]?.[consultationId]).toBeDefined();

    const confirmRes = await confirmHqTransferred(consultationId, actor);
    expect(confirmRes.success).toBe(true);

    const lead = mockStore["consultationRequests"][consultationId];
    expect(lead.leadStage).toBe("hq-transferred");
    expect(lead.status).toBe("hq-transferred");

    // confirmHqTransferred 시점에는 봉투를 삭제하지 않고 유지
    expect(mockStore["sensitiveEnvelopes"]?.[consultationId]).toBeDefined();
  });

  it("(b) 야간 배치가 submitted-to-hq / hq-transferred 봉투를 삭제하고 감사로그를 남긴다", async () => {
    await submitIntakeToHq(consultationId, actor);
    expect(mockStore["sensitiveEnvelopes"]?.[consultationId]).toBeDefined();

    const purged = await cleanupStaleSensitiveEnvelopes();
    expect(purged).toBeGreaterThanOrEqual(1);

    // 야간 배치 실행 후 봉투 삭제 확인
    expect(mockStore["sensitiveEnvelopes"]?.[consultationId]).toBeUndefined();

    // 감사로그 확인
    const auditLogs = Object.values(mockStore["auditLogs"] || {});
    const purgeLog = auditLogs.find(
      (log: any) =>
        log.action === "sensitive_envelope_delete" &&
        log.targetId === consultationId &&
        String(log.reason).includes("hq_transferred_auto")
    );
    expect(purgeLog).toBeDefined();
  });
});

