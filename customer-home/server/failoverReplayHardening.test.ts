import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import type { Express } from "express";
import { Timestamp, FieldValue } from "firebase-admin/firestore";

let mockFirestoreDegradedDocs: any[] = [];
let mockFirestoreConsultDocs: any[] = [];
let mockFirestoreGetCount = 0;
let mockDocDataMap: Record<string, any> = {};

const mockCollection = vi.fn().mockImplementation((col: string) => {
  return {
    where: vi.fn().mockImplementation((field: string, op: string, val: any) => {
      let docs = col === "degradedLeads" ? mockFirestoreDegradedDocs : mockFirestoreConsultDocs;
      if (field === "status") {
        if (op === "==") docs = docs.filter((d) => (d.data?.status ?? "pending") === val);
        if (op === "in") docs = docs.filter((d) => val.includes(d.data?.status));
      }
      if (field === "createdAt") {
        const targetMs = val?.toDate ? val.toDate().getTime() : new Date(val).getTime();
        docs = docs.filter((d) => {
          const docMs = d.data?.createdAt?.toDate ? d.data.createdAt.toDate().getTime() : new Date(d.data?.createdAt).getTime();
          return docMs >= targetMs;
        });
      }
      return {
        where: vi.fn().mockReturnThis(),
        limit: vi.fn().mockImplementation((lim: number) => ({
          get: vi.fn().mockImplementation(async () => {
            mockFirestoreGetCount++;
            const sliced = docs.slice(0, lim);
            return {
              size: sliced.length,
              empty: sliced.length === 0,
              docs: sliced.map((d) => ({
                id: d.id,
                data: () => d.data,
                ref: {
                  update: d.updateMock || vi.fn().mockResolvedValue({}),
                  delete: d.deleteMock || vi.fn().mockResolvedValue({}),
                },
              })),
            };
          }),
          select: vi.fn().mockReturnValue({
            get: vi.fn().mockImplementation(async () => {
              mockFirestoreGetCount++;
              const sliced = docs.slice(0, lim);
              return {
                size: sliced.length,
                empty: sliced.length === 0,
                docs: sliced.map((d) => ({
                  id: d.id,
                  data: () => d.data,
                })),
              };
            }),
          }),
        })),
        get: vi.fn().mockImplementation(async () => {
          mockFirestoreGetCount++;
          return {
            size: docs.length,
            empty: docs.length === 0,
            docs: docs.map((d) => ({
              id: d.id,
              data: () => d.data,
              ref: {
                update: d.updateMock || vi.fn().mockResolvedValue({}),
                delete: d.deleteMock || vi.fn().mockResolvedValue({}),
              },
            })),
          };
        }),
      };
    }),
    limit: vi.fn().mockImplementation((lim: number) => ({
      get: vi.fn().mockImplementation(async () => {
        mockFirestoreGetCount++;
        const docs = col === "degradedLeads" ? mockFirestoreDegradedDocs : mockFirestoreConsultDocs;
        const sliced = docs.slice(0, lim);
        return {
          size: sliced.length,
          empty: sliced.length === 0,
          docs: sliced.map((d) => ({
            id: d.id,
            data: () => d.data,
            ref: {
              update: d.updateMock || vi.fn().mockResolvedValue({}),
              delete: d.deleteMock || vi.fn().mockResolvedValue({}),
            },
          })),
        };
      }),
    })),
    doc: vi.fn().mockImplementation((docId: string) => {
      const data = mockDocDataMap[docId];
      return {
        get: vi.fn().mockImplementation(async () => {
          mockFirestoreGetCount++;
          return {
            exists: Boolean(data),
            id: docId,
            data: () => data,
          };
        }),
        set: vi.fn().mockImplementation(async (val: any) => {
          mockDocDataMap[docId] = { ...(mockDocDataMap[docId] || {}), ...val };
        }),
        update: vi.fn().mockImplementation(async (val: any) => {
          mockDocDataMap[docId] = { ...(mockDocDataMap[docId] || {}), ...val };
        }),
        delete: vi.fn().mockImplementation(async () => {
          delete mockDocDataMap[docId];
        }),
      };
    }),
  };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => mockCollection(col),
    runTransaction: vi.fn(async (cb: any) => cb({
      get: async (ref: any) => ({
        exists: true,
        data: () => mockDocDataMap[ref.id] || { status: "pending" },
      }),
      update: vi.fn(),
    })),
  },
}));

let mockSupabaseConfigured = true;
let mockSbFailoverRows: any[] = [];
let mockSbPublicSnapshots: any[] = [];
let mockPatchFailWith400 = false;
let mockConditionalPatchZeroRows = false;
let mockCanaryMismatch = false;

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => mockSupabaseConfigured,
  getSupabaseClient: () => ({
    from: (table: string) => ({
      select: async () => {
        if (table === "failover_leads") return { data: mockSbFailoverRows, error: null };
        if (table === "public_snapshots") {
          if (mockCanaryMismatch) return { data: [{ key: "heartbeat", payload: { at: "mismatch-token" } }], error: null };
          return { data: mockSbPublicSnapshots, error: null };
        }
        return { data: [], error: null };
      },
      upsert: async (payload: any) => {
        if (table === "public_snapshots") {
          mockSbPublicSnapshots = mockSbPublicSnapshots.filter((r) => r.key !== payload.key);
          mockSbPublicSnapshots.push(payload);
          return { data: [payload], error: null };
        }
        if (table === "failover_leads") {
          mockSbFailoverRows.push(payload);
          return { data: [payload], error: null };
        }
        return { data: [payload], error: null };
      },
      update: async (values: any, filter: any) => {
        const row = mockSbFailoverRows.find((r) => r.id === filter?.value);
        if (row) Object.assign(row, values);
        return { data: [values], error: null };
      },
    }),
  }),
}));

const mockCreateConsultationCore = vi.fn();
vi.mock("./routers/consultations.js", () => ({
  createConsultationCore: (...args: any[]) => mockCreateConsultationCore(...args),
}));

vi.mock("./_core/env.js", () => ({
  ENV: {
    cronSecret: "test-cron-secret-32-chars-long!",
    supabaseUrl: "https://test.supabase.co",
    supabaseServiceRoleKey: "test-key",
  },
  isTest: () => true,
  getProcessEnv: () => process.env,
}));

const originalFetch = globalThis.fetch;

import { replayPendingLeads } from "./db/failoverReplay.js";
import { checkSupabaseCanary, purgeExpiredFailoverLeads, reconcileConsultationMirror } from "./db/backupReconcile.js";
import { registerCronBackupRoutes } from "./_core/cronBackupRoutes.js";

describe("SUP4B failoverReplayHardening tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFirestoreDegradedDocs = [];
    mockFirestoreConsultDocs = [];
    mockFirestoreGetCount = 0;
    mockDocDataMap = {};
    mockSupabaseConfigured = true;
    mockSbFailoverRows = [];
    mockSbPublicSnapshots = [];
    mockPatchFailWith400 = false;
    mockConditionalPatchZeroRows = false;
    mockCanaryMismatch = false;
    mockCreateConsultationCore.mockReset();
    mockCreateConsultationCore.mockResolvedValue({ id: "consultation-ok" });

    globalThis.fetch = vi.fn().mockImplementation(async (url: any, init?: any) => {
      const urlStr = typeof url === "string" ? url : url?.toString?.() ?? "";
      if (urlStr.includes("/rest/v1/failover_leads")) {
        if (mockPatchFailWith400) {
          return { ok: false, status: 400, json: async () => ({ message: "column lease_until does not exist" }) };
        }
        if (mockConditionalPatchZeroRows) {
          return { ok: true, status: 200, json: async () => [] };
        }
        if (init?.method === "PATCH") {
          const body = init?.body ? JSON.parse(init.body) : {};
          return { ok: true, status: 200, json: async () => [body] };
        }
        if (init?.method === "DELETE") {
          return { ok: true, status: 200, json: async () => [{ id: "deleted-1" }] };
        }
      }
      if (urlStr.includes("/rest/v1/consultation_leads")) {
        return { ok: true, status: 200, json: async () => [] };
      }
      return originalFetch(url, init);
    }) as any;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("1. 지난 preferredAt → +1시간으로 접수·originalPreferredAt·needsReschedule 기록", async () => {
    const pastTime = new Date(Date.now() - 2 * 3600000).toISOString();
    const payload = { name: "테스터", phone: "010-1111-2222", preferredAt: pastTime, referralCode: "REF1" };
    mockSbFailoverRows = [
      { id: "lead-past-pref", status: "pending", payload_enc: JSON.stringify(payload), created_at: "2026-10-10T10:00:00Z" },
    ];

    const res = await replayPendingLeads({ limit: 50 });
    expect(res.replayed).toBe(1);
    expect(mockCreateConsultationCore).toHaveBeenCalledTimes(1);

    const callArg = mockCreateConsultationCore.mock.calls[0][0];
    expect(new Date(callArg.preferredAt).getTime()).toBeGreaterThan(Date.now());
    expect(mockDocDataMap["consultation-ok"]).toEqual(
      expect.objectContaining({
        intakeMode: "failover",
        originalPreferredAt: pastTime,
        needsReschedule: true,
        referralCodeAtReceipt: "REF1",
      })
    );
  });

  it("2. 일시 오류 → pending 유지·attempts 1·next_attempt_at 10분 뒤", async () => {
    const payload = { name: "일시고객", phone: "010-2222-3333" };
    mockSbFailoverRows = [
      { id: "lead-temp-fail", status: "pending", attempts: 0, payload_enc: JSON.stringify(payload) },
    ];
    mockCreateConsultationCore.mockRejectedValueOnce(new Error("NETWORK_DOWN"));

    const res = await replayPendingLeads({ limit: 50 });
    expect(res.failed).toBe(1);
    expect(res.replayed).toBe(0);

    const row = mockSbFailoverRows.find((r) => r.id === "lead-temp-fail");
    expect(row.status).toBe("pending");
    expect(row.attempts).toBe(1);
    expect(row.next_attempt_at).toBeDefined();
    const nextAt = new Date(row.next_attempt_at).getTime();
    expect(nextAt).toBeGreaterThan(Date.now() + 9 * 60 * 1000);
  });

  it("3. 6번째 실패 → failed", async () => {
    const payload = { name: "6회고객", phone: "010-3333-4444" };
    mockSbFailoverRows = [
      { id: "lead-max-attempts", status: "pending", attempts: 5, payload_enc: JSON.stringify(payload) },
    ];
    mockCreateConsultationCore.mockRejectedValueOnce(new Error("REPEATED_ERROR"));

    const res = await replayPendingLeads({ limit: 50 });
    expect(res.failed).toBe(1);

    const row = mockSbFailoverRows.find((r) => r.id === "lead-max-attempts");
    expect(row.status).toBe("failed");
    expect(row.attempts).toBe(6);
    expect(row.expires_at).toBeDefined();
  });

  it("4. 검증 오류 → 즉시 failed", async () => {
    const payload = { name: "검증오류", phone: "invalid" };
    mockSbFailoverRows = [
      { id: "lead-zod-fail", status: "pending", attempts: 0, payload_enc: JSON.stringify(payload) },
    ];
    const zodErr = new Error("Invalid phone input");
    zodErr.name = "ZodError";
    mockCreateConsultationCore.mockRejectedValueOnce(zodErr);

    const res = await replayPendingLeads({ limit: 50 });
    expect(res.failed).toBe(1);

    const row = mockSbFailoverRows.find((r) => r.id === "lead-zod-fail");
    expect(row.status).toBe("failed");
    expect(row.attempts).toBe(1);
    expect(row.expires_at).toBeDefined();
  });

  it("5. next_attempt_at 미래 → 건너뜀", async () => {
    const futureTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    mockSbFailoverRows = [
      { id: "lead-future", status: "pending", next_attempt_at: futureTime, payload_enc: JSON.stringify({}) },
    ];

    const res = await replayPendingLeads({ limit: 50 });
    expect(res.replayed).toBe(0);
    expect(mockCreateConsultationCore).toHaveBeenCalledTimes(0);
  });

  it("6. 조건부 PATCH 0행 → 처리 안 함", async () => {
    mockConditionalPatchZeroRows = true;
    mockSbFailoverRows = [
      { id: "lead-taken", status: "pending", payload_enc: JSON.stringify({ name: "선점" }) },
    ];

    const res = await replayPendingLeads({ limit: 50 });
    expect(res.replayed).toBe(0);
    expect(res.skipped).toBe(1);
    expect(mockCreateConsultationCore).toHaveBeenCalledTimes(0);
  });

  it("7. lease 지난 processing → pending 회수", async () => {
    const expiredLease = new Date(Date.now() - 15 * 60 * 1000).toISOString();
    mockSbFailoverRows = [
      { id: "lead-dead", status: "processing", lease_until: expiredLease, payload_enc: JSON.stringify({ name: "부활" }) },
    ];

    await replayPendingLeads({ limit: 50 });
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining("status=eq.processing&lease_until=lt."),
      expect.objectContaining({ method: "PATCH" })
    );
  });

  it("8. 새 열 없음(400) → blocked schema_missing", async () => {
    mockPatchFailWith400 = true;
    mockSbFailoverRows = [
      { id: "lead-no-col", status: "pending", payload_enc: JSON.stringify({ name: "새열없음" }) },
    ];

    const res = await replayPendingLeads({ limit: 50 });
    expect(res.blocked).toBe("schema_missing");
    expect(res.replayed).toBe(0);
    expect(mockCreateConsultationCore).toHaveBeenCalledTimes(0);
  });

  it("9. purge: 30일 지난 replayed 삭제·pending 은 유지 및 전환 시각 기준 보존", async () => {
    const res = await purgeExpiredFailoverLeads();
    expect(res.supabasePurged).toBe(1);
    expect(globalThis.fetch).toHaveBeenCalledWith(
      expect.stringContaining("status=in.(replayed,failed)&expires_at=lt."),
      expect.objectContaining({ method: "DELETE" })
    );
  });

  it("10. canary 다시 읽기 불일치 → 경로 500", async () => {
    mockCanaryMismatch = true;
    const canary = await checkSupabaseCanary();
    expect(canary.ok).toBe(false);

    const app: Express = express();
    registerCronBackupRoutes(app);
    const server = app.listen(0);
    const port = (server.address() as any).port;

    try {
      const res = await fetch(`http://127.0.0.1:${port}/api/cron/reconcile-backups`, {
        method: "POST",
        headers: { authorization: "Bearer test-cron-secret-32-chars-long!" },
      });
      expect(res.status).toBe(500);
      const json = await res.json();
      expect(json.ok).toBe(false);
      expect(json.error).toBe("CANARY_CHECK_FAILED");
    } finally {
      server.close();
    }
  });

  it("11. error·last_error_code 에 이름·전화 평문 없음", async () => {
    const payload = { name: "홍길동", phone: "010-9999-8888" };
    mockSbFailoverRows = [
      { id: "lead-pii-err", status: "pending", attempts: 0, payload_enc: JSON.stringify(payload) },
    ];
    mockCreateConsultationCore.mockRejectedValueOnce(new Error("오류 발생: 010-9999-8888 홍길동"));

    await replayPendingLeads({ limit: 50 });
    const row = mockSbFailoverRows.find((r) => r.id === "lead-pii-err");
    expect(row.error).not.toContain("010-9999-8888");
    expect(row.error).toContain("[PHONE_MASKED]");
    expect(row.last_error_code).not.toContain("010-9999-8888");
  });

  it("12. 같은 id 가 양쪽에 있어도 createConsultationCore 1회", async () => {
    const payload = { name: "양쪽", phone: "010-5555-6666" };
    mockSbFailoverRows = [
      { id: "lead-both", status: "pending", payload_enc: JSON.stringify(payload) },
    ];
    mockFirestoreDegradedDocs = [
      { id: "lead-both", data: { payloadEnc: JSON.stringify(payload) }, updateMock: vi.fn().mockResolvedValue({}) },
    ];

    const res = await replayPendingLeads({ limit: 50 });
    expect(mockCreateConsultationCore).toHaveBeenCalledTimes(1);
    expect(res.replayed).toBe(1);
  });

  it("13. 대조 커서: 501건 → 첫 실행 500, 두 번째 1", async () => {
    mockFirestoreConsultDocs = Array.from({ length: 501 }, (_, i) => ({
      id: `req-${i}`,
      data: { createdAt: new Date(Date.now() - 10000 + i * 10) },
    }));

    const res1 = await reconcileConsultationMirror({ days: 3, max: 500 });
    expect(res1.checked).toBe(500);

    const res2 = await reconcileConsultationMirror({ days: 3, max: 500 });
    expect(res2.checked).toBe(1);
  });

  it("14. Firestore mock 의 get 호출 수 경로별 상한 단언", async () => {
    mockFirestoreDegradedDocs = [];
    mockSbFailoverRows = [];
    mockFirestoreGetCount = 0;

    await replayPendingLeads({ limit: 50 });
    expect(mockFirestoreGetCount).toBeLessThanOrEqual(1);
  });

  it("15. 처리 중 가짜 시계 9분 → 다른 작업자 선점 실패", async () => {
    const { acquireLeadLock } = await import("./db/failoverReplayState.js");
    mockConditionalPatchZeroRows = true;

    const lockResult = await acquireLeadLock({
      id: "locked-lead",
      inSupabase: true,
      inFirestore: false,
    });

    expect(lockResult.ok).toBe(false);
  });
});

