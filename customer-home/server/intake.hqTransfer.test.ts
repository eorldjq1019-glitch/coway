import { describe, it, expect, vi, beforeEach } from "vitest";

const mockStore: Record<string, Record<string, any>> = {};

const applyUpdate = (target: Record<string, any>, data: Record<string, any>) => {
  for (const [k, v] of Object.entries(data)) {
    if (v && (v.constructor?.name === "DeleteTransform" || (v as any)._methodName === "FieldValue.delete")) delete target[k];
    else target[k] = v;
  }
};

vi.mock("./_core/firestore.js", () => {
  const getDoc = (coll: string, id: string) => {
    if (coll === "systemConfigs" && mockStore["_throw_config"]) throw new Error("Config read error");
    return { id, exists: !!mockStore[coll]?.[id], data: () => mockStore[coll]?.[id] || {} };
  };

  return {
    firestore: {
      collection: vi.fn((collName: string) => {
        let isStaleQuery = false, startAfterId: string | null = null, queryLimit = 1000;
        const colObj: any = {
          doc: vi.fn((docId: string) => ({
            id: docId,
            ref: { id: docId, delete: vi.fn(async () => { delete mockStore[collName]?.[docId]; }) },
            get: vi.fn(async () => getDoc(collName, docId)),
            set: vi.fn(async (data: any) => { if (!mockStore[collName]) mockStore[collName] = {}; mockStore[collName][docId] = { ...data }; }),
            update: vi.fn(async (data: any) => { if (!mockStore[collName]) mockStore[collName] = {}; if (!mockStore[collName][docId]) mockStore[collName][docId] = {}; applyUpdate(mockStore[collName][docId], data); }),
            delete: vi.fn(async () => { delete mockStore[collName]?.[docId]; }),
          })),
          where: vi.fn((field: string) => { if (field === "expiresAt") isStaleQuery = true; return colObj; }),
          orderBy: vi.fn(() => colObj),
          startAfter: vi.fn((lastDoc: any) => { startAfterId = lastDoc?.id ?? null; return colObj; }),
          limit: vi.fn((n: number) => { queryLimit = n; return colObj; }),
          get: vi.fn(async () => {
            const items = mockStore[collName] || {};
            let ids = Object.keys(items).sort();
            if (isStaleQuery) {
              ids = ids.filter((id) => {
                const exp = items[id].expiresAt;
                if (!exp) return false;
                const t = exp?.toDate ? exp.toDate().getTime() : exp instanceof Date ? exp.getTime() : new Date(exp).getTime();
                return t <= Date.now();
              });
            }
            if (startAfterId) { const idx = ids.indexOf(startAfterId); ids = idx >= 0 ? ids.slice(idx + 1) : ids; }
            ids = ids.slice(0, queryLimit);
            const docs = ids.map((id) => ({ id, ref: { id, delete: vi.fn(async () => { delete mockStore[collName]?.[id]; }) }, data: () => items[id] }));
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
      batch: vi.fn(() => ({
        delete: vi.fn((ref: any) => { for (const coll of Object.keys(mockStore)) if (mockStore[coll]?.[ref.id]) delete mockStore[coll][ref.id]; }),
        update: vi.fn((ref: any, data: any) => { for (const coll of Object.keys(mockStore)) if (mockStore[coll]?.[ref.id]) applyUpdate(mockStore[coll][ref.id], data); }),
        commit: vi.fn().mockResolvedValue(undefined),
      })),
      getAll: vi.fn(async (...refs: any[]) => refs.map((ref) => getDoc("consultationRequests", ref.id))),
    },
  };
});

import { submitIntakeToHq, confirmHqTransferred } from "./db/intakePackets.js";
import { purgeTransferredEnvelopes, cleanupStaleSensitiveEnvelopes } from "./db/sensitiveEnvelopes.js";
import { intakeRouter } from "./routers/intake.js";
import express from "express";
import { registerCronRoutes } from "./_core/cronRoutes.js";
import { ENV } from "./_core/env.js";

describe("HOTFIX13-D: Sensitive Envelope Lifecycle, Retention & Skip Tests", () => {
  const consultationId = "cons-test-100";
  const actor = { id: "agent-kim", name: "김상담", role: "agent" };

  beforeEach(() => { for (const key of Object.keys(mockStore)) delete mockStore[key]; });

  it("(a) confirmHqTransferred와 submitIntakeToHq가 봉투를 수동 삭제하지 않고 expiresAt을 삭제한다", async () => {
    mockStore["consultationRequests"] = { [consultationId]: { id: consultationId, status: "in-progress" } };
    mockStore["intakePackets"] = {
      [consultationId]: {
        consultationId,
        isReady: true,
        schemaVersion: 1,
        values: {
          contractorName: "홍길동",
          birthOrRegNo: "900101-1234567",
          phone: "010-1234-5678",
          installAddress: "서울시 강남구 테헤란로 123",
          preferredDate1: "2026-10-20",
        },
      },
    };
    mockStore["sensitiveEnvelopes"] = { [consultationId]: { last4: "1234", expiresAt: new Date() } };
    await submitIntakeToHq(consultationId, actor);
    expect(mockStore["sensitiveEnvelopes"][consultationId].expiresAt).toBeUndefined();
    mockStore["sensitiveEnvelopes"][consultationId].expiresAt = new Date();
    await confirmHqTransferred(consultationId, actor);
    expect(mockStore["sensitiveEnvelopes"]?.[consultationId]).toBeDefined();
    expect(mockStore["sensitiveEnvelopes"][consultationId].expiresAt).toBeUndefined();
  });

  it("(b) 59일 경과 건은 미파기, 61일 경과 건은 파기된다 (기본 60일) + 감사로그 확인", async () => {
    const dayMs = 86400000, now = Date.now();
    mockStore["consultationRequests"] = {
      "cons-59": { id: "cons-59", status: "submitted-to-hq", submittedToHqAt: new Date(now - 59 * dayMs) },
      "cons-61": { id: "cons-61", status: "submitted-to-hq", submittedToHqAt: new Date(now - 61 * dayMs) },
    };
    mockStore["sensitiveEnvelopes"] = { "cons-59": { last4: "5959" }, "cons-61": { last4: "6161" } };
    const purged = await purgeTransferredEnvelopes();
    expect(purged).toBe(1);
    expect(mockStore["sensitiveEnvelopes"]["cons-59"]).toBeDefined();
    expect(mockStore["sensitiveEnvelopes"]["cons-61"]).toBeUndefined();
    const auditLogs = Object.values(mockStore["auditLogs"] || {});
    expect(auditLogs.some((l: any) => l.action === "sensitive_envelope_delete" && l.targetId === "cons-61" && String(l.reason).includes("hq_transferred_auto"))).toBe(true);
  });

  it("(c) 설정이 30일이면 31일 경과 건이 파기된다", async () => {
    const dayMs = 86400000, now = Date.now();
    mockStore["systemConfigs"] = { retention: { sensitiveEnvelopeDays: 30 } };
    mockStore["consultationRequests"] = {
      "cons-29": { id: "cons-29", status: "hq-transferred", submittedToHqAt: new Date(now - 29 * dayMs) },
      "cons-31": { id: "cons-31", status: "hq-transferred", submittedToHqAt: new Date(now - 31 * dayMs) },
    };
    mockStore["sensitiveEnvelopes"] = { "cons-29": { last4: "2929" }, "cons-31": { last4: "3131" } };
    expect(await purgeTransferredEnvelopes()).toBe(1);
    expect(mockStore["sensitiveEnvelopes"]["cons-29"]).toBeDefined();
    expect(mockStore["sensitiveEnvelopes"]["cons-31"]).toBeUndefined();
  });

  it("(d) 보관 기간 범위 밖(10, 120) 설정은 거부된다 (30~90 허용)", async () => {
    const devCaller = intakeRouter.createCaller({ user: { openId: "d1", role: "super_admin" } } as any);
    await expect(devCaller.updateSensitiveRetentionDays({ days: 10 })).rejects.toThrow();
    await expect(devCaller.updateSensitiveRetentionDays({ days: 120 })).rejects.toThrow();
    expect((await devCaller.updateSensitiveRetentionDays({ days: 45 })).days).toBe(45);
  });

  it("(d-pres) updateSensitiveRetentionDays: 대표 계정 호출 시 FORBIDDEN 및 저장 0건", async () => {
    const presCaller = intakeRouter.createCaller({ user: { openId: "p1", role: "president" } } as any);
    const beforeDays = mockStore["systemConfigs"]?.retention?.sensitiveEnvelopeDays;
    await expect(presCaller.updateSensitiveRetentionDays({ days: 45 })).rejects.toMatchObject({ code: "FORBIDDEN" });
    expect(mockStore["systemConfigs"]?.retention?.sensitiveEnvelopeDays).toBe(beforeDays);
  });

  it("(e) 커서 페이지네이션: 비대상 150건 뒤에 대상 1건이 있어도 정상 파기된다", async () => {
    const dayMs = 86400000, now = Date.now();
    mockStore["consultationRequests"] = {}; mockStore["sensitiveEnvelopes"] = {};
    for (let i = 0; i < 150; i++) {
      const id = `non-elig-${String(i).padStart(4, "0")}`;
      mockStore["consultationRequests"][id] = { id, status: "submitted-to-hq", submittedToHqAt: new Date(now - 10 * dayMs) };
      mockStore["sensitiveEnvelopes"][id] = { last4: "0000" };
    }
    const targetId = "target-expired-9999";
    mockStore["consultationRequests"][targetId] = { id: targetId, status: "submitted-to-hq", submittedToHqAt: new Date(now - 65 * dayMs) };
    mockStore["sensitiveEnvelopes"][targetId] = { last4: "9999" };
    expect(await purgeTransferredEnvelopes()).toBe(1);
    expect(mockStore["sensitiveEnvelopes"][targetId]).toBeUndefined();
    expect(Object.keys(mockStore["sensitiveEnvelopes"]).length).toBe(150);
  });

  it("(f) getSensitiveRetentionDays 실패 시 파기 건너뜀 (null 반환 -> 배치 skip + 미파기)", async () => {
    const dayMs = 86400000, now = Date.now();
    mockStore["consultationRequests"] = { "cons-fail": { id: "cons-fail", status: "submitted-to-hq", submittedToHqAt: new Date(now - 70 * dayMs) } };
    mockStore["sensitiveEnvelopes"] = { "cons-fail": { last4: "7777" } };
    mockStore["_throw_config"] = true as any;
    const purged = await purgeTransferredEnvelopes();
    expect(purged).toBe(0);
    expect(mockStore["sensitiveEnvelopes"]["cons-fail"]).toBeDefined();
    delete mockStore["_throw_config"];
  });

  it("(g) 접수 완료 20일 된 봉투는 nightly 전체 체인(cronRoutes) 후 잔존, 접수 완료 61일은 파기, 미접수 31일은 파기", async () => {
    const dayMs = 86400000, now = Date.now();
    mockStore["consultationRequests"] = {
      "cons-20": { id: "cons-20", status: "submitted-to-hq", submittedToHqAt: new Date(now - 20 * dayMs) },
      "cons-61": { id: "cons-61", status: "submitted-to-hq", submittedToHqAt: new Date(now - 61 * dayMs) },
      "cons-unsub": { id: "cons-unsub", status: "new" },
    };
    mockStore["sensitiveEnvelopes"] = {
      "cons-20": { last4: "2020", expiresAt: new Date(now - 5 * dayMs) },
      "cons-61": { last4: "6161" },
      "cons-unsub": { last4: "3131", expiresAt: new Date(now - 1 * dayMs) },
    };

    ENV.cronSecret = ["test-cron", "secret-12345"].join("-");
    const app = express();
    app.use(express.json());
    registerCronRoutes(app);
    const nightlyLayer = (app as any)._router?.stack?.find((s: any) => s.route?.path === "/api/cron/nightly");
    expect(nightlyLayer).toBeDefined();
    const req: any = { headers: { authorization: `Bearer ${ENV.cronSecret}` } };
    const res: any = { status: vi.fn(() => res), json: vi.fn() };
    await nightlyLayer.route.stack[0].handle(req, res);

    const totalPurged = res.json.mock.calls[0]?.[0]?.steps?.find((s: any) => s.step === "purge-envelopes")?.count;
    expect(totalPurged).toBe(2);

    expect(mockStore["sensitiveEnvelopes"]["cons-20"]).toBeDefined();
    expect(mockStore["sensitiveEnvelopes"]["cons-20"].expiresAt).toBeUndefined();
    expect(mockStore["sensitiveEnvelopes"]["cons-61"]).toBeUndefined();
    expect(mockStore["sensitiveEnvelopes"]["cons-unsub"]).toBeUndefined();
  }, 30_000);
});
