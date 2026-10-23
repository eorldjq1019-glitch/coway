import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const leadStore = new Map<string, any>();
const bankStore = new Map<string, any>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => ({
      doc: (id: string) => ({
        get: async () => {
          if (colName === "consultationRequests") {
            const data = leadStore.get(id);
            return { exists: Boolean(data), data: () => data, id };
          }
          if (colName === "partnerBankAccounts") {
            const data = bankStore.get(id);
            return { exists: Boolean(data), data: () => data, id };
          }
          return { exists: false, data: () => null, id };
        },
      }),
    }),
  },
}));

vi.mock("./_core/sensitiveEnvelope.js", () => ({
  encryptSensitiveData: vi.fn(),
  decryptSensitiveData: vi.fn(() => {
    throw new Error("bankAccountView MUST NOT call decryptSensitiveData");
  }),
}));

import { partnerAdminRouter } from "./routers/partnerAdmin.js";

function createCaller(user: any) {
  const branchScope =
    user.role === "president" || user.role === "super_admin"
      ? { kind: "all" as const }
      : { kind: "only" as const, ids: user.branchId ? [user.branchId] : [] };

  return partnerAdminRouter.createCaller({
    user,
    branchScope,
    req: { ip: "127.0.0.1", headers: {} } as any,
    res: {} as any,
  } as any);
}

describe("PL-BK1 bankAccountView 권한 및 마스킹 검증", () => {
  beforeEach(() => {
    leadStore.clear();
    bankStore.clear();
    vi.clearAllMocks();

    leadStore.set("lead-gangnam-1", {
      id: "lead-gangnam-1",
      branchId: "branch-gangnam",
      name: "홍길동",
      status: "lead",
    });

    leadStore.set("lead-mapo-1", {
      id: "lead-mapo-1",
      branchId: "branch-mapo",
      name: "이순신",
      status: "lead",
    });

    leadStore.set("lead-gangnam-2", {
      id: "lead-gangnam-2",
      branchId: "branch-gangnam",
      name: "김영희",
      status: "lead",
    });

    bankStore.set("lead-gangnam-1", {
      partnerId: "lead-gangnam-1",
      bankName: "국민은행",
      maskedAccount: "***-1234",
      last4: "1234",
      accountHolder: "홍길동",
      cipherText: "enc_12345678901234",
      iv: "iv",
      authTag: "tag",
    });
  });

  it("등록 계좌 → 은행, 끝4자리, 예금주 마스킹(maskName), 평문 계좌번호가 응답 어디에도 없음", async () => {
    const caller = createCaller({
      id: "mgr-gangnam",
      openId: "mgr-gangnam",
      role: "manager",
      branchId: "branch-gangnam",
    });

    const res = await caller.bankAccountView({ partnerId: "lead-gangnam-1" });
    expect(res).toEqual({
      isRegistered: true,
      bankName: "국민은행",
      last4: "1234",
      maskedAccount: "***-1234",
      accountHolderMasked: "홍*동",
    });

    const jsonStr = JSON.stringify(res);
    expect(jsonStr).not.toContain("12345678901234");
    expect(jsonStr).not.toContain("enc_");
  });

  it("미등록 계좌 → isRegistered false", async () => {
    const caller = createCaller({
      id: "mgr-gangnam",
      openId: "mgr-gangnam",
      role: "manager",
      branchId: "branch-gangnam",
    });

    const res = await caller.bankAccountView({ partnerId: "lead-gangnam-2" });
    expect(res).toEqual({ isRegistered: false });
  });

  it("다른 지점 팀장 → FORBIDDEN", async () => {
    const caller = createCaller({
      id: "mgr-mapo",
      openId: "mgr-mapo",
      role: "manager",
      branchId: "branch-mapo",
    });

    await expect(
      caller.bankAccountView({ partnerId: "lead-gangnam-1" })
    ).rejects.toThrow(TRPCError);
  });

  it("상담원(agent) → FORBIDDEN (팀장 이상만 허용)", async () => {
    const caller = createCaller({
      id: "agent-1",
      openId: "agent-1",
      role: "agent",
      branchId: "branch-gangnam",
    });

    await expect(
      caller.bankAccountView({ partnerId: "lead-gangnam-1" })
    ).rejects.toThrow(TRPCError);
  });

  it("없는 id → NOT_FOUND", async () => {
    const caller = createCaller({
      id: "president-1",
      openId: "president-1",
      role: "president",
    });

    await expect(
      caller.bankAccountView({ partnerId: "non-existent-lead" })
    ).rejects.toThrow(TRPCError);
  });
});
