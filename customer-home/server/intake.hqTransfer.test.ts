import { describe, it, expect, vi, beforeEach } from "vitest";

const mockStore: Record<string, Record<string, any>> = {};

vi.mock("./_core/firestore.js", () => {
  const getDoc = (coll: string, id: string) => ({
    id,
    exists: !!mockStore[coll]?.[id],
    data: () => mockStore[coll]?.[id] || {},
  });

  return {
    firestore: {
      collection: vi.fn((collName: string) => {
        let isStaleQuery = false;
        let startAfterId: string | null = null;
        let queryLimit = 1000;

        const colObj: any = {
          doc: vi.fn((docId: string) => ({
            id: docId,
            ref: { id: docId, delete: vi.fn(async () => { delete mockStore[collName]?.[docId]; }) },
            get: vi.fn(async () => getDoc(collName, docId)),
            set: vi.fn(async (data: any) => {
              if (!mockStore[collName]) mockStore[collName] = {};
              mockStore[collName][docId] = { ...data };
            }),
            update: vi.fn(async (data: any) => {
              if (!mockStore[collName]) mockStore[collName] = {};
              mockStore[collName][docId] = { ...(mockStore[collName][docId] || {}), ...data };
            }),
            delete: vi.fn(async () => { delete mockStore[collName]?.[docId]; }),
          })),
          where: vi.fn((field: string) => {
            if (field === "expiresAt") isStaleQuery = true;
            return colObj;
          }),
          orderBy: vi.fn(() => colObj),
          startAfter: vi.fn((lastDoc: any) => {
            startAfterId = lastDoc?.id ?? null;
            return colObj;
          }),
          limit: vi.fn((n: number) => {
            queryLimit = n;
            return colObj;
          }),
          get: vi.fn(async () => {
            const items = mockStore[collName] || {};
            let ids = Object.keys(items).sort();
            if (isStaleQuery) {
              ids = ids.filter((id) => items[id].expiresAt && items[id].expiresAt <= Date.now());
            }
            if (startAfterId) {
              const idx = ids.indexOf(startAfterId);
              ids = idx >= 0 ? ids.slice(idx + 1) : ids;
            }
            ids = ids.slice(0, queryLimit);
            const docs = ids.map((id) => ({
              id,
              ref: { id, delete: vi.fn(async () => { delete mockStore[collName]?.[id]; }) },
              data: () => items[id],
            }));
            return { empty: docs.length === 0, size: docs.length, docs };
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
      getAll: vi.fn(async (...refs: any[]) => {
        return refs.map((ref) => getDoc("consultationRequests", ref.id));
      }),
    },
  };
});

import { submitIntakeToHq, confirmHqTransferred } from "./db/intakePackets.js";
import { purgeTransferredEnvelopes } from "./db/sensitiveEnvelopes.js";
import { intakeRouter } from "./routers/intake.js";

describe("HOTFIX13-C: Sensitive Envelope Retention & Pagination", () => {
  const consultationId = "cons-test-100";
  const actor = { id: "agent-kim", name: "김상담", role: "agent" };

  beforeEach(() => {
    for (const key of Object.keys(mockStore)) delete mockStore[key];
  });

  it("(a) confirmHqTransferred가 봉투를 수동 삭제하지 않는다", async () => {
    mockStore["consultationRequests"] = { [consultationId]: { id: consultationId, status: "in-progress" } };
    mockStore["intakePackets"] = { [consultationId]: { consultationId, isReady: true, schemaVersion: 1 } };
    mockStore["sensitiveEnvelopes"] = { [consultationId]: { last4: "1234" } };
    await submitIntakeToHq(consultationId, actor);
    await confirmHqTransferred(consultationId, actor);
    expect(mockStore["sensitiveEnvelopes"]?.[consultationId]).toBeDefined();
  });

  it("(b) 59일 경과 건은 미파기, 61일 경과 건은 파기된다 (기본 60일)", async () => {
    const dayMs = 24 * 60 * 60 * 1000;
    const now = Date.now();
    mockStore["consultationRequests"] = {
      "cons-59": { id: "cons-59", status: "submitted-to-hq", submittedToHqAt: new Date(now - 59 * dayMs) },
      "cons-61": { id: "cons-61", status: "submitted-to-hq", submittedToHqAt: new Date(now - 61 * dayMs) },
    };
    mockStore["sensitiveEnvelopes"] = {
      "cons-59": { last4: "5959" },
      "cons-61": { last4: "6161" },
    };
    const purged = await purgeTransferredEnvelopes();
    expect(purged).toBe(1);
    expect(mockStore["sensitiveEnvelopes"]["cons-59"]).toBeDefined();
    expect(mockStore["sensitiveEnvelopes"]["cons-61"]).toBeUndefined();
  });

  it("(c) 설정이 30일이면 31일 경과 건이 파기된다", async () => {
    const dayMs = 24 * 60 * 60 * 1000;
    const now = Date.now();
    mockStore["systemConfigs"] = { retention: { sensitiveEnvelopeDays: 30 } };
    mockStore["consultationRequests"] = {
      "cons-29": { id: "cons-29", status: "hq-transferred", submittedToHqAt: new Date(now - 29 * dayMs) },
      "cons-31": { id: "cons-31", status: "hq-transferred", submittedToHqAt: new Date(now - 31 * dayMs) },
    };
    mockStore["sensitiveEnvelopes"] = {
      "cons-29": { last4: "2929" },
      "cons-31": { last4: "3131" },
    };
    const purged = await purgeTransferredEnvelopes();
    expect(purged).toBe(1);
    expect(mockStore["sensitiveEnvelopes"]["cons-29"]).toBeDefined();
    expect(mockStore["sensitiveEnvelopes"]["cons-31"]).toBeUndefined();
  });

  it("(d) 보관 기간 범위 밖(10, 120) 설정은 거부된다 (30~90 허용)", async () => {
    const presCaller = intakeRouter.createCaller({ user: { openId: "p1", role: "president" } } as any);
    await expect(presCaller.updateSensitiveRetentionDays({ days: 10 })).rejects.toThrow();
    await expect(presCaller.updateSensitiveRetentionDays({ days: 120 })).rejects.toThrow();
    const success = await presCaller.updateSensitiveRetentionDays({ days: 45 });
    expect(success.days).toBe(45);
  });

  it("(e) 커서 페이지네이션: 비대상 150건 뒤에 대상 1건이 있어도 정상 파기된다", async () => {
    const dayMs = 24 * 60 * 60 * 1000;
    const now = Date.now();
    mockStore["consultationRequests"] = {};
    mockStore["sensitiveEnvelopes"] = {};

    for (let i = 0; i < 150; i++) {
      const id = `non-elig-${String(i).padStart(4, "0")}`;
      mockStore["consultationRequests"][id] = { id, status: "submitted-to-hq", submittedToHqAt: new Date(now - 10 * dayMs) };
      mockStore["sensitiveEnvelopes"][id] = { last4: "0000" };
    }
    const targetId = "target-expired-9999";
    mockStore["consultationRequests"][targetId] = { id: targetId, status: "submitted-to-hq", submittedToHqAt: new Date(now - 65 * dayMs) };
    mockStore["sensitiveEnvelopes"][targetId] = { last4: "9999" };

    const purged = await purgeTransferredEnvelopes();
    expect(purged).toBe(1);
    expect(mockStore["sensitiveEnvelopes"][targetId]).toBeUndefined();
    expect(Object.keys(mockStore["sensitiveEnvelopes"]).length).toBe(150);
  });
});


