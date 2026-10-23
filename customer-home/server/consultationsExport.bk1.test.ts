import { describe, expect, it, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

const mockAuditLogs: any[] = [];
let mockLeads: any[] = [];
const mockBankMap = new Map<string, any>();

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => {
        if (colName === "auditLogs") {
          return {
            add: async (data: any) => {
              mockAuditLogs.push(data);
              return { id: `audit-${mockAuditLogs.length}` };
            },
          };
        }
        if (colName === "partnerBankAccounts") {
          return {
            doc: (id: string) => ({
              get: async () => {
                const data = mockBankMap.get(id);
                return { exists: Boolean(data), data: () => data, id };
              },
            }),
          };
        }
        // consultations
        return {
          where: () => ({
            where: () => ({
              orderBy: () => ({
                limit: () => ({
                  get: async () => ({
                    docs: mockLeads.map((l) => ({ id: l.id, data: () => l })),
                  }),
                }),
              }),
            }),
            orderBy: () => ({
              limit: () => ({
                get: async () => ({
                  docs: mockLeads.map((l) => ({ id: l.id, data: () => l })),
                }),
              }),
            }),
          }),
          orderBy: () => ({
            limit: () => ({
              get: async () => ({
                docs: mockLeads.map((l) => ({ id: l.id, data: () => l })),
              }),
            }),
          }),
        };
      },
    },
  };
});

vi.mock("./_core/sensitiveEnvelope.js", () => ({
  decryptSensitiveData: vi.fn(({ cipherText }: any) => {
    return cipherText.replace("enc:", "");
  }),
}));

vi.mock("./_core/flagGuard.js", () => ({
  flagGuard: () => (opts: any) => opts.next(),
}));

import { consultationsExportRouter } from "./routers/consultationsExport.js";
import { resetRateLimitForTests } from "./rateLimit.js";

function createCaller(user: any) {
  return consultationsExportRouter.createCaller({
    user,
    req: { ip: "127.0.0.1", headers: {} } as any,
    res: {} as any,
  } as any);
}

describe("PL-BK1 consultationsExport 파트너 계좌 CSV 내보내기", () => {
  beforeEach(() => {
    resetRateLimitForTests();
    mockAuditLogs.length = 0;
    mockBankMap.clear();

    mockLeads = [
      {
        id: "partner-approved-1",
        name: "홍길동",
        phone: "010-1111-2222",
        source: "second_job",
        partnerApprovalStatus: "approved",
        issuedReferralCode: "REF-001",
      },
      {
        id: "partner-pending-1",
        name: "김철수",
        phone: "010-3333-4444",
        source: "second_job",
        partnerApprovalStatus: "pending",
      },
      {
        id: "customer-1",
        name: "이영희",
        phone: "010-5555-6666",
        source: "customer_home",
      },
    ];

    mockBankMap.set("partner-approved-1", {
      partnerId: "partner-approved-1",
      bankName: "국민은행",
      cipherText: "enc:0123456789",
      iv: "iv",
      authTag: "tag",
      last4: "6789",
      maskedAccount: "***-6789",
      accountHolder: "=공격자",
    });

    mockBankMap.set("partner-pending-1", {
      partnerId: "partner-pending-1",
      bankName: "신한은행",
      cipherText: "enc:9876543210",
      iv: "iv",
      authTag: "tag",
      last4: "3210",
      maskedAccount: "***-3210",
      accountHolder: "김철수",
    });
  });

  it("1. 파트너 모드 + includeContact=true: 헤더에 정산계좌,예금주 포함 및 평문 복호화", async () => {
    const caller = createCaller({ id: "pres-1", openId: "pres-1", role: "president" });
    const res = await caller.exportCsv({
      source: "partner",
      includeContact: true,
      reason: "정산 지급 및 검증을 위한 다운로드",
    });

    expect(res.csvContent).toContain("정산계좌,예금주");
    const lines = res.csvContent.trim().split("\n");
    expect(lines).toHaveLength(3); // header + 2 partner leads

    // approved partner row: 국민은행 0123456789 (앞자리 0 보존)
    expect(lines[1]).toContain('"국민은행 0123456789"');
    // 예금주 =공격자 는 csvCell 또는 escapeCsv 로 수식 무력화('"\'=공격자"')
    expect(lines[1]).toContain('"\'=공격자"');

    // pending partner row: 승인 완료만 계좌 조회, 승인 대기는 빈칸
    expect(lines[2]).toContain('"",');

    // 감사 로그 확인
    expect(mockAuditLogs).toHaveLength(1);
    expect(mockAuditLogs[0].afterJson.includesBankAccount).toBe(true);
    expect(mockAuditLogs[0].afterJson.filters.source).toBe("partner");
  });

  it("2. 파트너 모드 + includeContact=false: 마스킹 계좌 및 includesBankAccount=false", async () => {
    const caller = createCaller({ id: "pres-1", openId: "pres-1", role: "president" });
    const res = await caller.exportCsv({
      source: "partner",
      includeContact: false,
      reason: "단순 통계 확인용 내보내기",
    });

    const lines = res.csvContent.trim().split("\n");
    expect(lines[1]).toContain('"국민은행 ***-6789"');
    expect(lines[1]).not.toContain("0123456789");

    expect(mockAuditLogs).toHaveLength(1);
    expect(mockAuditLogs[0].afterJson.includesBankAccount).toBe(false);
  });

  it("3. 고객 모드: 정산계좌,예금주 열 없음", async () => {
    const caller = createCaller({ id: "pres-1", openId: "pres-1", role: "president" });
    const res = await caller.exportCsv({
      includeContact: true,
      reason: "고객 상담 리스트 확인",
    });

    expect(res.csvContent).not.toContain("정산계좌");
    expect(res.csvContent).not.toContain("예금주");
    expect(mockAuditLogs[0].afterJson.includesBankAccount).toBe(false);
  });

  it("4. 대표(president) 외 호출 시 FORBIDDEN", async () => {
    const caller = createCaller({ id: "mgr-1", openId: "mgr-1", role: "manager" });
    await expect(
      caller.exportCsv({
        source: "partner",
        reason: "권한 없는 내보내기 시도",
      })
    ).rejects.toThrow(TRPCError);
  });
});
