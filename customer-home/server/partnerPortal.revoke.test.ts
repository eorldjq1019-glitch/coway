import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

let mockTokens: Record<string, any> = {};
let mockConsultations: Record<string, any> = {};
let tokenDocGetCount = 0;
let mockDocGetError: Error | null = null;
let mockDocSetError: Error | null = null;
const mockLimit = vi.fn(function (this: any, _lim: number) { return this; });
let currentWherePartnerId: string | null = null;

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((collName: string) => ({
      doc: vi.fn((docId: string) => ({
        get: vi.fn(async () => {
          if (mockDocGetError) throw mockDocGetError;
          if (collName === "partnerPortalTokens") {
            tokenDocGetCount++;
            const data = mockTokens[docId];
            return { exists: Boolean(data), data: () => data };
          }
          if (collName === "referralCodes") {
            return {
              exists: true,
              data: () => ({
                code: docId,
                partnerId: docId === "CODE-888" ? "partner-test-8" : (docId === "CODE-999" ? "partner-test-9" : docId),
                branchId: "gangnam-01",
                enabled: true,
              }),
            };
          }
          const cData = mockConsultations[docId];
          return { exists: Boolean(cData), data: () => cData };
        }),
        set: vi.fn(async (val: any, opts?: any) => {
          if (mockDocSetError) throw mockDocSetError;
          if (collName === "partnerPortalTokens") {
            mockTokens[docId] = opts?.merge ? { ...mockTokens[docId], ...val } : val;
          }
        }),
      })),
      where: vi.fn(function (this: any, field: string, op: string, val: any) {
        if (field === "partnerId" && op === "==") {
          currentWherePartnerId = val;
        }
        return this;
      }),
      limit: mockLimit,
      get: vi.fn(async function (this: any) {
        if (collName === "partnerPortalTokens") {
          let docs = Object.entries(mockTokens).map(([id, data]) => ({
            id,
            data: () => data,
          }));
          if (currentWherePartnerId) {
            docs = docs.filter((d) => d.data().partnerId === currentWherePartnerId);
          }
          return { size: docs.length, docs, empty: docs.length === 0 };
        }
        return { size: 0, docs: [], empty: true };
      }),
    })),
  },
}));

const mockSaveBankAccount = vi.fn().mockResolvedValue({ success: true, maskedNumber: "110-***-***789" });
const mockApproveConsultationAsPartner = vi.fn().mockResolvedValue({ referralCode: "RC-MOCK", partnerName: "파트너" });
vi.mock("./db/partnerBankAccounts.js", () => ({
  savePartnerBankAccount: (...args: any[]) => mockSaveBankAccount(...args),
  getPartnerBankAccountMasked: vi.fn().mockResolvedValue(null),
  SUPPORTED_BANKS: ["신한은행", "국민은행", "우리은행", "하나은행", "농협은행"],
}));
vi.mock("./db/rateGuard.js", () => ({ checkRateGuardLimit: vi.fn().mockResolvedValue({ allowed: true }) }));
vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue(undefined),
  getSystemConfig: vi.fn().mockResolvedValue(null),
  approveConsultationAsPartner: (...args: any[]) => mockApproveConsultationAsPartner(...args),
}));
vi.mock("./db/partnerSettings.js", () => ({ getCommissionTiers: vi.fn().mockResolvedValue([{ name: "Standard", minLeads: 0, perUnitKrw: 180000 }]) }));

import * as partnerPortalDb from "./db/partnerPortal.js";
import { generatePartnerPortalToken, verifyPartnerPortalToken, recordPortalToken, revokePortalToken } from "./db/partnerPortal.js";
import { partnerPortalRouter } from "./routers/partnerPortal.js";
import { partnerAdminRouter } from "./routers/partnerAdmin.js";

describe("SETTLE-TOKEN: Partner Portal Token Revocation & Isolation Tests", () => {
  const samplePayload = { partnerId: "partner-001", branchId: "gangnam-01", code: "COWAY-777" };

  beforeEach(() => {
    mockTokens = {};
    mockConsultations = {};
    tokenDocGetCount = 0;
    mockSaveBankAccount.mockClear();
    mockApproveConsultationAsPartner.mockClear();
    vi.restoreAllMocks();
    mockLimit.mockClear();
    currentWherePartnerId = null;
  });

  it("1. 정상 토큰, 폐기 안 됨: payload 반환 (기존 동작 유지)", async () => {
    const token = generatePartnerPortalToken(samplePayload, 30);
    const verified = await verifyPartnerPortalToken(token);
    expect(verified).not.toBeNull();
    expect(verified?.partnerId).toBe(samplePayload.partnerId);
    expect(verified?.code).toBe(samplePayload.code);
  });

  it("2. 🔴 폐기된 토큰: null 반환", async () => {
    const jti = "revoked-token-jti-002";
    const token = generatePartnerPortalToken({ ...samplePayload, jti }, 30);
    await recordPortalToken(jti, { ...samplePayload, exp: Math.floor(Date.now() / 1000) + 86400 });
    await revokePortalToken(jti, "security_incident");
    expect(await verifyPartnerPortalToken(token)).toBeNull();
  });

  it("3. 🔴 폐기된 토큰으로 saveBankAccount 호출: 거부 + 🔴 계좌 쓰기 0회", async () => {
    const jti = "revoked-token-jti-003";
    const token = generatePartnerPortalToken({ ...samplePayload, jti }, 30);
    await recordPortalToken(jti, { ...samplePayload, exp: Math.floor(Date.now() / 1000) + 86400 });
    await revokePortalToken(jti, "admin_revoked");
    const caller = partnerPortalRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    let thrownError: any = null;
    try { await caller.saveBankAccount({ token, bankName: "신한은행", accountHolder: "홍길동", accountNumber: "110-123-456789" }); }
    catch (err) { thrownError = err; }
    expect(thrownError).toBeInstanceOf(TRPCError);
    expect(thrownError?.code).toBe("UNAUTHORIZED");
    expect(mockSaveBankAccount).toHaveBeenCalledTimes(0);
  });

  it("4. 🔴 폐기된 토큰으로 summary 호출: 거부 + 🔴 정산 금액이 응답에 없음 + 조회 0회", async () => {
    const jti = "revoked-token-jti-004";
    const token = generatePartnerPortalToken({ ...samplePayload, jti }, 30);
    await recordPortalToken(jti, { ...samplePayload, exp: Math.floor(Date.now() / 1000) + 86400 });
    await revokePortalToken(jti, "admin_revoked");
    const summarySpy = vi.spyOn(partnerPortalDb, "getPartnerPortalSummary");
    const caller = partnerPortalRouter.createCaller({ req: { ip: "127.0.0.1" } } as any);
    let summaryResult: any = null;
    let thrownError: any = null;
    try { summaryResult = await caller.summary({ token }); } catch (err) { thrownError = err; }
    expect(thrownError).toBeInstanceOf(TRPCError);
    expect(thrownError?.code).toBe("UNAUTHORIZED");
    expect(summaryResult).toBeNull();
    expect(summarySpy).toHaveBeenCalledTimes(0);
  });

  it("5. 서명 위조 토큰: null, 🔴 Firestore 조회 0회 (서명이 먼저)", async () => {
    const token = generatePartnerPortalToken(samplePayload, 30);
    const [encodedData, signature] = token.split(".");
    const tamperedToken = `${encodedData}.${signature.slice(0, -2)}xx`;
    const beforeGets = tokenDocGetCount;
    expect(await verifyPartnerPortalToken(tamperedToken)).toBeNull();
    expect(tokenDocGetCount - beforeGets).toBe(0);
  });

  it("6. 만료 토큰: null, 🔴 Firestore 조회 0회", async () => {
    const expiredToken = generatePartnerPortalToken(samplePayload, -1);
    const beforeGets = tokenDocGetCount;
    expect(await verifyPartnerPortalToken(expiredToken)).toBeNull();
    expect(tokenDocGetCount - beforeGets).toBe(0);
  });

  it("7. 🔴 isPortalTokenRevoked 가 예외를 던짐: null (fail closed)", async () => {
    const token = generatePartnerPortalToken(samplePayload, 30);
    mockDocGetError = new Error("Firestore connection lost");
    try { expect(await verifyPartnerPortalToken(token)).toBeNull(); }
    finally { mockDocGetError = null; }
  });

  it("8. 🔴 issueToken 호출: recordPortalToken 이 정확히 1회 호출됨", async () => {
    mockConsultations["partner-test-8"] = { branchId: "gangnam-01" };
    const recordSpy = vi.spyOn(partnerPortalDb, "recordPortalToken");
    const caller = partnerPortalRouter.createCaller({
      user: { openId: "mgr-01", role: "manager", branchId: "gangnam-01" },
      req: { ip: "127.0.0.1" },
    } as any);
    const res = await caller.issueToken({ partnerId: "partner-test-8", code: "CODE-888" });
    expect(res.token).toBeDefined();
    expect(recordSpy).toHaveBeenCalledTimes(1);
    const parsed = JSON.parse(Buffer.from(res.token.split(".")[0], "base64url").toString("utf8"));
    expect(parsed.jti).toBeDefined();
    expect(mockTokens[parsed.jti]?.partnerId).toBe("partner-test-8");
  });

  it("9. 🔴 recordPortalToken 이 실패: 토큰이 발급되지 않음", async () => {
    mockConsultations["partner-test-9"] = { branchId: "gangnam-01" };
    mockDocSetError = new Error("Firestore write quota exceeded");
    const caller = partnerPortalRouter.createCaller({
      user: { openId: "mgr-01", role: "manager", branchId: "gangnam-01" },
      req: { ip: "127.0.0.1" },
    } as any);
    try {
      await expect(caller.issueToken({ partnerId: "partner-test-9", code: "CODE-999" })).rejects.toThrow();
    } finally { mockDocSetError = null; }
  });

  it("10. 기록 없는(구) 토큰: 통과 (§1-3 의 의도된 동작)", async () => {
    const legacyToken = generatePartnerPortalToken(samplePayload, 30);
    const verified = await verifyPartnerPortalToken(legacyToken);
    expect(verified).not.toBeNull();
    expect(verified?.partnerId).toBe(samplePayload.partnerId);
  });

  it("11. 🔴 A지점 매니저가 B지점 partnerId 로 목록 조회: FORBIDDEN", async () => {
    mockConsultations["partner-b"] = { branchId: "bundang-02" };
    const callerMgrA = partnerAdminRouter.createCaller({
      user: { openId: "mgr-A", role: "manager", branchId: "gangnam-01" },
      req: { ip: "127.0.0.1" },
    } as any);
    let thrownError: any = null;
    try { await callerMgrA.activePortalTokens({ partnerId: "partner-b" }); } catch (err) { thrownError = err; }
    expect(thrownError).toBeInstanceOf(TRPCError);
    expect(thrownError?.code).toBe("FORBIDDEN");
  });

  it("12. 🔴 B지점 jti 폐기: FORBIDDEN + 폐기 쓰기 0회 (존재하지 않으면 NOT_FOUND)", async () => {
    const jti = "token-branch-b-12";
    mockTokens[jti] = { partnerId: "partner-b", branchId: "bundang-02", code: "CB-2", exp: Math.floor(Date.now() / 1000) + 86400, revokedAt: null };
    const revokeSpy = vi.spyOn(partnerPortalDb, "revokePortalToken");
    const callerMgrA = partnerAdminRouter.createCaller({
      user: { openId: "mgr-A", role: "manager", branchId: "gangnam-01" },
      req: { ip: "127.0.0.1" },
    } as any);
    let thrownError: any = null;
    try { await callerMgrA.revokePortalToken({ jti }); } catch (err) { thrownError = err; }
    expect(thrownError).toBeInstanceOf(TRPCError);
    expect(thrownError?.code).toBe("FORBIDDEN");
    expect(revokeSpy).toHaveBeenCalledTimes(0);
    expect(mockTokens[jti].revokedAt).toBeNull();

    let notFoundErr: any = null;
    try { await callerMgrA.revokePortalToken({ jti: "non-existent-jti" }); } catch (err) { notFoundErr = err; }
    expect(notFoundErr).toBeInstanceOf(TRPCError);
    expect(notFoundErr?.code).toBe("NOT_FOUND");
  });

  it("13. 🔴 A지점 매니저가 B지점 partnerId 로 issueToken: FORBIDDEN + recordPortalToken 0회", async () => {
    mockConsultations["partner-b"] = { branchId: "bundang-02" };
    const recordSpy = vi.spyOn(partnerPortalDb, "recordPortalToken");
    const callerMgrA = partnerPortalRouter.createCaller({
      user: { openId: "mgr-A", role: "manager", branchId: "gangnam-01" },
      req: { ip: "127.0.0.1" },
    } as any);
    let thrownError: any = null;
    try {
      await callerMgrA.issueToken({ partnerId: "partner-b", code: "CODE-B" });
    } catch (err) {
      thrownError = err;
    }
    expect(thrownError).toBeInstanceOf(TRPCError);
    expect(thrownError?.code).toBe("FORBIDDEN");
    expect(recordSpy).toHaveBeenCalledTimes(0);
  });

  it("14. 🔴 A 매니저가 B consultationId 로 approvePartner: FORBIDDEN + approveConsultationAsPartner 0회", async () => {
    mockConsultations["consult-b"] = { branchId: "bundang-02" };
    const callerMgrA = partnerAdminRouter.createCaller({
      user: { openId: "mgr-A", role: "manager", branchId: "gangnam-01" },
      req: { ip: "127.0.0.1" },
    } as any);
    let thrownError: any = null;
    try {
      await callerMgrA.approvePartner({ consultationId: "consult-b" });
    } catch (err) {
      thrownError = err;
    }
    expect(thrownError).toBeInstanceOf(TRPCError);
    expect(thrownError?.code).toBe("FORBIDDEN");
    expect(mockApproveConsultationAsPartner).toHaveBeenCalledTimes(0);
  });

  it("15. 목록 — 같은 partnerId 토큰 2개(branchId: seoul, busan), 호출자 branchScope = { kind: only, ids: [seoul] }, 파트너 문서 지점 seoul -> 반환 행 1개, jti 가 seoul 것", async () => {
    const partnerId = "partner-filter-15";
    mockConsultations[partnerId] = { branchId: "seoul" };
    const now = Math.floor(Date.now() / 1000);
    mockTokens["jti-seoul-15"] = {
      partnerId,
      branchId: "seoul",
      code: "CODE-SEOUL",
      createdAt: new Date().toISOString(),
      exp: now + 3600,
      revokedAt: null,
    };
    mockTokens["jti-busan-15"] = {
      partnerId,
      branchId: "busan",
      code: "CODE-BUSAN",
      createdAt: new Date().toISOString(),
      exp: now + 3600,
      revokedAt: null,
    };

    const callerSeoul = partnerAdminRouter.createCaller({
      user: { openId: "mgr-seoul", role: "manager", branchId: "seoul" },
      req: { ip: "127.0.0.1" },
    } as any);

    const rows = await callerSeoul.activePortalTokens({ partnerId });
    expect(rows.length).toBe(1);
    expect(rows[0].jti).toBe("jti-seoul-15");
    expect(rows.map((r: any) => r.branchId)).toEqual(["seoul"]);
  });

  it("16. 목록 — 목의 컬렉션 체인이 .limit(500) 을 정확히 1회 받았음을 단언", async () => {
    const partnerId = "partner-limit-16";
    mockConsultations[partnerId] = { branchId: "gangnam-01" };
    mockTokens["jti-limit-16"] = {
      partnerId,
      branchId: "gangnam-01",
      code: "CODE-16",
      createdAt: new Date().toISOString(),
      exp: Math.floor(Date.now() / 1000) + 3600,
      revokedAt: null,
    };
    mockLimit.mockClear();

    const caller = partnerAdminRouter.createCaller({
      user: { openId: "mgr-01", role: "manager", branchId: "gangnam-01" },
      req: { ip: "127.0.0.1" },
    } as any);

    await caller.activePortalTokens({ partnerId });
    expect(mockLimit).toHaveBeenCalledWith(500);
    expect(mockLimit).toHaveBeenCalledTimes(1);
  });
});
