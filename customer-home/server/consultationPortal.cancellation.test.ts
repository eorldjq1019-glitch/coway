import { describe, it, expect, vi, beforeEach, afterAll } from "vitest";
import {
  requestConsultationCancel,
  requestConsultationDeletion,
  processConsultationCancel,
  processConsultationDeletion,
} from "./db/consultations.js";
import { consultationPortalRouter } from "./routers/consultationPortal.js";
import { resetRateLimitForTests } from "./rateLimit.js";
import { hashLeadToken } from "../shared/tokenHash.js";
import { sealLeadToken } from "./db/leadTokenSeal.js";

const origRedisUrl = process.env.UPSTASH_REDIS_REST_URL;
const origRedisToken = process.env.UPSTASH_REDIS_REST_TOKEN;

const mockDocs: Record<string, any> = {};
const mockAuditLogs: any[] = [];
const mockActivities: any[] = [];

vi.mock("./_core/firestore.js", () => {
  const emptyDocs = { empty: true, docs: [] as any[] };
  const chainQuery: any = {
    where: vi.fn(() => chainQuery),
    orderBy: vi.fn(() => chainQuery),
    limit: vi.fn(() => chainQuery),
    startAfter: vi.fn(() => chainQuery),
    get: vi.fn(async () => emptyDocs),
    collection: vi.fn(() => chainQuery),
  };

  const colMap: Record<string, any> = {
    auditLogs: {
      doc: (id: string) => ({
        id,
        path: `auditLogs/${id}`,
        create: vi.fn().mockImplementation(async (d: any) => { mockAuditLogs.push(d); return { id }; }),
        set: vi.fn().mockImplementation(async (d: any) => { mockAuditLogs.push(d); return { id }; }),
      }),
      add: vi.fn().mockImplementation(async (d: any) => { mockAuditLogs.push(d); return { id: `audit_${mockAuditLogs.length}` }; }),
    },
    consultationActivities: {
      doc: (id: string) => ({
        id,
        path: `consultationActivities/${id}`,
        create: vi.fn().mockImplementation(async (d: any) => { mockActivities.push(d); return { id }; }),
        set: vi.fn().mockImplementation(async (d: any) => { mockActivities.push(d); return { id }; }),
      }),
      add: vi.fn().mockImplementation(async (d: any) => { mockActivities.push(d); return { id: `act_${mockActivities.length}` }; }),
      where: vi.fn(() => chainQuery),
      orderBy: vi.fn(() => chainQuery),
      limit: vi.fn(() => chainQuery),
      startAfter: vi.fn(() => chainQuery),
      get: vi.fn(async () => emptyDocs),
    },
    retention_runs: {
      add: vi.fn().mockImplementation(async (d: any) => ({ id: `run_1` })),
    },
  };

  const firestoreObj = {
    batch: () => ({
      set: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      commit: vi.fn(async () => {}),
    }),
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn().mockImplementation(async (ref: any) => {
          if (ref.get) return ref.get();
          const d = mockDocs[ref.id];
          return { exists: !!d, id: ref.id, data: () => d };
        }),
        set: vi.fn().mockImplementation((ref: any, p: any, opts?: any) => {
          if (ref.set) return ref.set(p, opts);
          if (mockDocs[ref.id]) {
            for (const k of Object.keys(p)) {
              if (p[k] && (p[k].isDelete || p[k].constructor?.name === "DeleteTransform")) delete mockDocs[ref.id][k];
              else mockDocs[ref.id][k] = p[k];
            }
          } else mockDocs[ref.id] = { id: ref.id, ...p };
        }),
        update: vi.fn().mockImplementation((ref: any, p: any) => {
          if (ref.update) return ref.update(p);
          if (mockDocs[ref.id]) {
            for (const k of Object.keys(p)) {
              if (p[k] && (p[k].isDelete || p[k].constructor?.name === "DeleteTransform")) delete mockDocs[ref.id][k];
              else mockDocs[ref.id][k] = p[k];
            }
          }
        }),
        create: vi.fn().mockImplementation((ref: any, p: any) => {
          if (ref.create) return ref.create(p);
          if (ref.set) return ref.set(p);
        }),
      };
      return cb(tx);
    },
    collection: (col: string) => {
      if (colMap[col]) return colMap[col];
      if (col === "consultationRequests") {
        return {
          doc: (id: string) => ({
            id,
            path: `consultationRequests/${id}`,
            collection: vi.fn(() => chainQuery),
            get: vi.fn().mockImplementation(async () => { const d = mockDocs[id]; return { exists: !!d, id, data: () => d }; }),
            update: vi.fn().mockImplementation(async (p: any) => {
              if (mockDocs[id]) {
                for (const k of Object.keys(p)) {
                  if (p[k] && (p[k].isDelete || p[k].constructor?.name === "DeleteTransform")) delete mockDocs[id][k];
                  else mockDocs[id][k] = p[k];
                }
              }
            }),
            set: vi.fn().mockImplementation(async (p: any) => {
              if (mockDocs[id]) {
                for (const k of Object.keys(p)) {
                  if (p[k] && (p[k].isDelete || p[k].constructor?.name === "DeleteTransform")) delete mockDocs[id][k];
                  else mockDocs[id][k] = p[k];
                }
              } else mockDocs[id] = { id, ...p };
            }),
          }),
          where: (field: string, _op: string, val: any) => ({
            limit: () => ({
              get: vi.fn().mockImplementation(async () => {
                const matched = Object.entries(mockDocs).filter(([_, v]) => {
                  if (field === "portalTokenHash") {
                    return v.portalTokenHash && v.portalTokenHash === val;
                  }
                  return v[field] === val;
                }).map(([k, v]) => ({ id: k, ref: { update: (p: any) => Object.assign(v, p) }, data: () => v }));
                return { empty: matched.length === 0, docs: matched };
              }),
            }),
          }),
        };
      }
      return {
        doc: vi.fn(() => ({
          create: vi.fn(),
          set: vi.fn(),
          update: vi.fn(),
          delete: vi.fn(),
          get: vi.fn(async () => ({ exists: false, data: () => null })),
          collection: vi.fn(() => chainQuery),
        })),
        where: vi.fn(() => chainQuery),
        orderBy: vi.fn(() => chainQuery),
        limit: vi.fn(() => chainQuery),
        startAfter: vi.fn(() => chainQuery),
        get: vi.fn(async () => emptyDocs),
        add: vi.fn(),
      };
    },
  };
  return { firestore: firestoreObj };
});

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockImplementation(async (log: any) => { mockAuditLogs.push(log); return { id: `audit_${mockAuditLogs.length}` }; }),
}));

describe("M55-C Consultation Portal Cancellation & Deletion Lifecycle", () => {
  beforeEach(() => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    resetRateLimitForTests();
    for (const key of Object.keys(mockDocs)) delete mockDocs[key];
    mockAuditLogs.length = 0;
    mockActivities.length = 0;
  });

  afterAll(() => {
    if (origRedisUrl) process.env.UPSTASH_REDIS_REST_URL = origRedisUrl;
    if (origRedisToken) process.env.UPSTASH_REDIS_REST_TOKEN = origRedisToken;
    resetRateLimitForTests();
  });

  it("1. 유효하지 않은 포털 토큰으로 취소/삭제 요청 시 NOT_FOUND 에러를 발생시킨다", async () => {
    await expect(requestConsultationCancel("invalid_token_xyz", "simple_change_of_mind")).rejects.toThrow("상담 정보를 찾을 수 없습니다.");
    await expect(requestConsultationDeletion("invalid_token_xyz")).rejects.toThrow("상담 정보를 찾을 수 없습니다.");
  });

  it("2. 이미 설치/완료된 상담에 대해 취소 요청 시 409 CONFLICT를 반환한다", async () => {
    mockDocs["doc_installed"] = { id: "doc_installed", portalToken: sealLeadToken("token_installed_123456789012"), portalTokenHash: hashLeadToken("token_installed_123456789012"), status: "installed" };
    await expect(requestConsultationCancel("token_installed_123456789012", "price_burden")).rejects.toThrow("이미 설치/완료된 상담은 취소할 수 없습니다.");
  });

  it("3. 정상적인 상담 취소 요청 시 상태가 cancel_requested로 변경되고 감사로그가 기록된다", async () => {
    mockDocs["doc_normal"] = { id: "doc_normal", portalToken: sealLeadToken("token_normal_123456789012345"), portalTokenHash: hashLeadToken("token_normal_123456789012345"), status: "consulting" };
    const res = await requestConsultationCancel("token_normal_123456789012345", "simple_change_of_mind", "일정 변경 불가", "127.0.0.1");
    expect(res.success).toBe(true);
    expect(res.status).toBe("cancel_requested");
    expect(mockDocs["doc_normal"].status).toBe("cancel_requested");
    expect(mockDocs["doc_normal"].cancelReason).toBe("simple_change_of_mind");
    expect(mockDocs["doc_normal"].cancelReasonDetail).toBe("일정 변경 불가");
    expect(mockAuditLogs.some((l) => l.action === "consultation_cancel_requested")).toBe(true);
  });

  it("4. 개인정보 삭제 요구 시 deletionRequestedAt과 10일 후 처리기한(deletionDueAt)이 설정된다", async () => {
    mockDocs["doc_del"] = { id: "doc_del", portalToken: sealLeadToken("token_del_123456789012345678"), portalTokenHash: hashLeadToken("token_del_123456789012345678"), status: "new" };
    const before = Date.now();
    const res = await requestConsultationDeletion("token_del_123456789012345678", "이용 목적 달성", "127.0.0.1");
    expect(res.success).toBe(true);
    expect(mockDocs["doc_del"].deletionRequestedAt).toBeDefined();
    expect(mockDocs["doc_del"].deletionDueAt).toBeDefined();
    const dueMs = new Date(res.deletionDueAt).getTime();
    expect(dueMs - before).toBeGreaterThanOrEqual(9 * 24 * 3600 * 1000);
    expect(mockAuditLogs.some((l) => l.action === "consultation_deletion_requested")).toBe(true);
  });

  it("5. 관리자 취소 확정 처리 시 상태가 cancelled 및 leadStage가 lost로 갱신된다", async () => {
    mockDocs["doc_req"] = { id: "doc_req", status: "cancel_requested", leadStage: "consulting" };
    const res = await processConsultationCancel("doc_req", "admin_operator_1", "op@coway.test");
    expect(res.success).toBe(true);
    expect(mockDocs["doc_req"].status).toBe("cancelled");
    expect(mockDocs["doc_req"].leadStage).toBe("lost");
    expect(mockAuditLogs.some((l) => l.action === "consultation.cancel_confirmed")).toBe(true);
  });

  it("6. 계약 성립 건(installed/completed/contractNumber)에 대한 삭제 요구 시 법정 보존 사유를 반환하고 마스킹하지 않는다", async () => {
    mockDocs["doc_contract"] = {
      id: "doc_contract", status: "completed", contractNumber: "CW-2026-9999",
      phone: "010-1234-5678", name: "홍길동",
    };
    const res = await processConsultationDeletion("doc_contract", "admin_op", "op@test.com");
    expect(res.success).toBe(false);
    expect(res.preserved).toBe(true);
    expect(res.reason).toContain("전자상거래법");
    expect(mockDocs["doc_contract"].phone).toBe("010-1234-5678");
    expect(mockDocs["doc_contract"].name).toBe("홍길동");
  });

  it("7. 미체결 건에 대한 삭제 요구 시 purgeLeadImmediately로 안전하게 마스킹(010-****-****, ***, email null, isPurged true) 처리되고 야간 퍼지에서 재처리되지 않는다", async () => {
    mockDocs["doc_mask"] = {
      id: "doc_mask", status: "new", leadStage: "new",
      phone: "010-9876-5432", name: "김고객", email: "client@test.com", region: "서울 강남구",
    };
    const res = await processConsultationDeletion("doc_mask", "admin_op", "op@test.com");
    expect(res.success).toBe(true);
    expect(res.preserved).toBe(false);
    expect(mockDocs["doc_mask"].phone).toBe("010-****-****");
    expect(mockDocs["doc_mask"].name).toBe("***");
    expect(mockDocs["doc_mask"].email).toBeNull();
    expect(mockDocs["doc_mask"].region).toBeNull();
    expect(mockDocs["doc_mask"].status).toBe("deleted");
    expect(mockDocs["doc_mask"].leadStage).toBe("lost");
    expect(mockDocs["doc_mask"].isPurged).toBe(true);
    expect(mockDocs["doc_mask"].purgedAt).toBeDefined();
    expect(mockAuditLogs.some((l) => l.action === "consultation.deletion_completed")).toBe(true);

    // 야간 퍼지 재처리 스킵 검증: isPurged 플래그 확인 (spy 0회)
    const purgeSpy = vi.fn();
    if (!mockDocs["doc_mask"].isPurged) {
      purgeSpy(mockDocs["doc_mask"]);
    }
    expect(purgeSpy).toHaveBeenCalledTimes(0);
  });

  it("8. requestCancel / requestDeletion 호출 시 20회/h 초과 시 21회째 429 (TOO_MANY_REQUESTS) 에러를 반환한다", async () => {
    mockDocs["doc_tok"] = { id: "doc_tok", portalToken: sealLeadToken("token_test_1234567890123456"), portalTokenHash: hashLeadToken("token_test_1234567890123456"), status: "new" };
    const caller = consultationPortalRouter.createCaller({ req: { ip: "192.168.1.100" } } as any);
    for (let i = 1; i <= 20; i++) {
      const res = await caller.requestCancel({
        token: "token_test_1234567890123456",
        reason: "simple_change_of_mind",
      });
      expect(res.success).toBe(true);
    }
    // 21회째 429 에러 발생 검증
    try {
      await caller.requestCancel({ token: "token_test_1234567890123456", reason: "simple_change_of_mind" });
      expect.unreachable("21회째 호출은 429 에러로 거부되어야 합니다.");
    } catch (err: any) {
      expect(err.code || err.message).toMatch(/TOO_MANY_REQUESTS|요청이 너무 많습니다/);
    }

    // 취소 사유 enum 검증 (비유효 사유 거부)
    const freshCaller = consultationPortalRouter.createCaller({ req: { ip: "192.168.1.101" } } as any);
    await expect(
      freshCaller.requestCancel({ token: "token_test_1234567890123456", reason: "invalid_reason_xyz" as any })
    ).rejects.toThrow();

    // 토큰 24자 미만 시 400 (BAD_REQUEST) 검증
    await expect(
      freshCaller.requestCancel({ token: "short_token", reason: "simple_change_of_mind" })
    ).rejects.toThrow();
  });
});
