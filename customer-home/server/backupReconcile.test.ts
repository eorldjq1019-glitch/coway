import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import express from "express";
import type { Express } from "express";

let mockFirestoreDocs: any[] = [];
let mockFirestoreGetCallCount = 0;
let mockFirestoreCollectionName = "";
let mockFirestoreLimit = 0;
let mockDocDataMap: Record<string, any> = {};

const mockCollection = vi.fn().mockImplementation((col: string) => {
  mockFirestoreCollectionName = col;
  return {
    where: vi.fn().mockReturnThis(),
    limit: vi.fn().mockImplementation((lim: number) => {
      mockFirestoreLimit = lim;
      return {
        get: vi.fn().mockImplementation(async () => {
          mockFirestoreGetCallCount++;
          return {
            size: mockFirestoreDocs.length,
            docs: mockFirestoreDocs.map((d) => ({
              id: d.id,
              data: () => d.data,
              ref: {
                update: d.updateMock || vi.fn().mockResolvedValue({}),
              },
            })),
          };
        }),
        select: vi.fn().mockReturnValue({
          get: vi.fn().mockImplementation(async () => {
            mockFirestoreGetCallCount++;
            return {
              size: mockFirestoreDocs.length,
              docs: mockFirestoreDocs.map((d) => ({
                id: d.id,
                data: () => d.data,
              })),
            };
          }),
        }),
      };
    }),
    doc: vi.fn().mockImplementation((docId: string) => {
      const data = mockDocDataMap[docId];
      return {
        get: vi.fn().mockResolvedValue({
          exists: Boolean(data),
          id: docId,
          data: () => data,
        }),
        update: vi.fn().mockResolvedValue({}),
      };
    }),
  };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => mockCollection(col),
  },
}));

let mockSupabaseConfigured = true;
let mockSupabaseFailoverLeads: any[] = [];
let mockSupabaseConsultationLeads: any[] = [];
let mockSupabaseUpsertCalls: any[] = [];
let mockSupabaseUpdateCalls: any[] = [];
let mockSupabasePublicSnapshotsUpsertCalls: any[] = [];
let mockSupabasePublicSnapshotsFail = false;

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => mockSupabaseConfigured,
  getSupabaseClient: () => ({
    from: (table: string) => {
      if (table === "failover_leads") {
        return {
          select: async () => ({ data: mockSupabaseFailoverLeads, error: null }),
          update: async (values: any, filter: any) => {
            mockSupabaseUpdateCalls.push({ table, values, filter });
            return { data: [values], error: null };
          },
        };
      }
      if (table === "consultation_leads") {
        return {
          upsert: async (payload: any) => {
            mockSupabaseUpsertCalls.push(payload);
            return { data: [payload], error: null };
          },
        };
      }
      if (table === "public_snapshots") {
        return {
          upsert: async (payload: any) => {
            mockSupabasePublicSnapshotsUpsertCalls.push(payload);
            if (mockSupabasePublicSnapshotsFail) {
              return { data: null, error: new Error("table does not exist") };
            }
            return { data: [payload], error: null };
          },
        };
      }
      return {
        select: async () => ({ data: [], error: null }),
        upsert: async () => ({ data: [], error: null }),
        update: async () => ({ data: [], error: null }),
      };
    },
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

// Global fetch mock for Supabase PostgREST in reconcile
const originalFetch = globalThis.fetch;

import { replayPendingLeads } from "./db/failoverReplay.js";
import { reconcileConsultationMirror, writeSupabaseHeartbeat } from "./db/backupReconcile.js";
import { registerCronBackupRoutes } from "./_core/cronBackupRoutes.js";
import { encryptLeadField } from "./db/leadCrypto.js";

describe("SUP3 backupReconcile and failoverReplay tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockFirestoreDocs = [];
    mockFirestoreGetCallCount = 0;
    mockFirestoreLimit = 0;
    mockDocDataMap = {};
    mockSupabaseConfigured = true;
    mockSupabaseFailoverLeads = [];
    mockSupabaseConsultationLeads = [];
    mockSupabaseUpsertCalls = [];
    mockSupabaseUpdateCalls = [];
    mockSupabasePublicSnapshotsUpsertCalls = [];
    mockSupabasePublicSnapshotsFail = false;
    mockCreateConsultationCore.mockReset();
    mockCreateConsultationCore.mockResolvedValue({ id: "consultation-123" });

    globalThis.fetch = vi.fn().mockImplementation(async (url: any, init?: any) => {
      const urlStr = typeof url === "string" ? url : url?.toString?.() ?? "";
      if (urlStr.includes("/rest/v1/consultation_leads")) {
        return {
          ok: true,
          status: 200,
          json: async () => mockSupabaseConsultationLeads,
        };
      }
      return originalFetch(url, init);
    }) as any;
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("1. 대기 0건 → Firestore get 은 degradedLeads pending 조회 1회뿐·createConsultationCore 0회", async () => {
    mockFirestoreDocs = [];
    mockSupabaseFailoverLeads = [];

    const res = await replayPendingLeads({ limit: 50 });

    expect(mockFirestoreGetCallCount).toBe(1);
    expect(mockCreateConsultationCore).toHaveBeenCalledTimes(0);
    expect(res).toEqual({
      supabasePending: 0,
      firestorePending: 0,
      replayed: 0,
      failed: 0,
      skipped: 0,
    });
  });

  it("2. Supabase 미설정 + Firestore pending 0 → createConsultationCore 0회", async () => {
    mockSupabaseConfigured = false;
    mockFirestoreDocs = [];

    const res = await replayPendingLeads({ limit: 50 });

    expect(mockCreateConsultationCore).toHaveBeenCalledTimes(0);
    expect(res.replayed).toBe(0);
    expect(res.supabasePending).toBe(0);
    expect(res.firestorePending).toBe(0);
  });

  it("3. Supabase pending 2·Firestore pending 1(그중 1건 같은 id) → createConsultationCore 2회", async () => {
    const payloadEnc1 = JSON.stringify({ name: "김철수", phone: "010-1111-2222" });
    const payloadEnc2 = JSON.stringify({ name: "이영희", phone: "010-3333-4444" });

    mockSupabaseFailoverLeads = [
      { id: "lead-common", status: "pending", payload_enc: payloadEnc1, ip_hash: "ip1" },
      { id: "lead-sb-only", status: "pending", payload_enc: payloadEnc2, ip_hash: "ip2" },
    ];

    const updateMock = vi.fn().mockResolvedValue({});
    mockFirestoreDocs = [
      { id: "lead-common", data: { payloadEnc: payloadEnc1, ipHash: "ip1" }, updateMock },
    ];

    const res = await replayPendingLeads({ limit: 50 });

    expect(mockCreateConsultationCore).toHaveBeenCalledTimes(2);
    expect(res.supabasePending).toBe(2);
    expect(res.firestorePending).toBe(1);
    expect(res.replayed).toBe(2);
    expect(res.failed).toBe(0);
    expect(res.skipped).toBe(0);
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({ status: "replayed", consultationId: "consultation-123" })
    );
  });

  it("4. 재처리 중 quota 오류 → 그 건과 나머지 pending 유지·skipped 수", async () => {
    const payloadEnc1 = JSON.stringify({ name: "고객1", phone: "010-1111-1111" });
    const payloadEnc2 = JSON.stringify({ name: "고객2", phone: "010-2222-2222" });

    mockSupabaseFailoverLeads = [
      { id: "lead-1", status: "pending", payload_enc: payloadEnc1 },
      { id: "lead-2", status: "pending", payload_enc: payloadEnc2 },
    ];

    mockCreateConsultationCore.mockRejectedValueOnce({
      code: 8,
      message: "Quota exceeded: RESOURCE_EXHAUSTED",
    });

    const res = await replayPendingLeads({ limit: 50 });

    expect(res.replayed).toBe(0);
    expect(res.failed).toBe(0);
    expect(res.skipped).toBe(2);
  });

  it("5. 실패 → status failed·error 에 개인정보 없음", async () => {
    const payloadEnc = JSON.stringify({ name: "홍길동", phone: "010-9876-5432" });
    const updateMock = vi.fn().mockResolvedValue({});

    mockFirestoreDocs = [
      { id: "fail-lead", data: { payloadEnc, ipHash: "ip" }, updateMock },
    ];

    mockCreateConsultationCore.mockRejectedValueOnce(
      new Error("상담 처리 실패: 연락처 010-9876-5432 중복 오류")
    );

    const res = await replayPendingLeads({ limit: 50 });

    expect(res.failed).toBe(1);
    expect(updateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "failed",
        error: expect.not.stringContaining("010-9876-5432"),
      })
    );
    const updateArg = updateMock.mock.calls[0][0];
    expect(updateArg.error).toContain("[PHONE_MASKED]");
  });

  it("6. 대조: Firestore 3건·Supabase 2건 → 1건 upsert·가린 값(이름 평문 없음)", async () => {
    mockFirestoreDocs = [
      { id: "c1", data: { createdAt: new Date() } },
      { id: "c2", data: { createdAt: new Date() } },
      { id: "c3", data: { createdAt: new Date() } },
    ];

    mockSupabaseConsultationLeads = [{ id: "c1" }, { id: "c2" }];

    mockDocDataMap = {
      c3: {
        name: encryptLeadField("홍길동"),
        phone: encryptLeadField("010-1234-5678"),
        email: "test@example.com",
        preferredAt: new Date("2026-11-01T10:00:00Z"),
        createdAt: new Date("2026-10-15T10:00:00Z"),
        planJson: { monthlyTotal: 35000, term: "3년", productIds: ["p1", "p2"] },
      },
    };

    const res = await reconcileConsultationMirror({ days: 3, max: 500 });

    expect(res.checked).toBe(3);
    expect(res.missing).toBe(1);
    expect(res.filled).toBe(1);
    expect(res.failed).toBe(0);

    expect(mockSupabaseUpsertCalls.length).toBe(1);
    const upserted = mockSupabaseUpsertCalls[0];
    expect(upserted.id).toBe("c3");
    expect(upserted.name).not.toBe("enc:v1:fake:tag:name_enc");
    expect(upserted.name).toMatch(/^[^\s]+[*]+$/);
    expect(upserted.phone).toMatch(/^010-\*{4}-\d{4}$/);
    expect(upserted.email).toMatch(/^[a-z0-9]+\*+@/i);
  });

  it("7. Supabase 미설정 → skipped disabled", async () => {
    mockSupabaseConfigured = false;

    const res = await reconcileConsultationMirror({ days: 3, max: 500 });

    expect(res.skipped).toBe("disabled");
  });

  it("8. heartbeat upsert 실패 → throw 없음", async () => {
    mockSupabasePublicSnapshotsFail = true;

    const res = await writeSupabaseHeartbeat();

    expect(res.ok).toBe(false);
  });

  it("9. 경로 인증: Bearer 없거나 틀리면 401", async () => {
    const app: Express = express();
    registerCronBackupRoutes(app);

    const server = app.listen(0);
    const address = server.address() as any;
    const port = address.port;

    try {
      const resNoAuth = await fetch(`http://127.0.0.1:${port}/api/cron/replay-failover`, {
        method: "POST",
      });
      expect(resNoAuth.status).toBe(401);

      const resBadToken = await fetch(`http://127.0.0.1:${port}/api/cron/reconcile-backups`, {
        method: "POST",
        headers: { authorization: "Bearer wrong-token" },
      });
      expect(resBadToken.status).toBe(401);

      const resOk = await fetch(`http://127.0.0.1:${port}/api/cron/replay-failover`, {
        method: "POST",
        headers: { authorization: "Bearer test-cron-secret-32-chars-long!" },
      });
      expect(resOk.status).toBe(200);
      const json = await resOk.json();
      expect(json.ok).toBe(true);
    } finally {
      server.close();
    }
  });
});
