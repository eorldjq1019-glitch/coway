import { describe, expect, it, vi, beforeEach } from "vitest";
import { consultationsExportRouter } from "./routers/consultationsExport.js";
import { resetRateLimitForTests } from "./rateLimit.js";

const mockAuditLogs: any[] = [];
let mockLeads: any[] = [];
const orderByCalls: Array<{ field: string; direction: string }> = [];

vi.mock("./_core/firestore.js", () => {
  function makeQuery(items: any[]) {
    let filtered = [...items];
    const qObj: any = {
      where: vi.fn((field: string, op: string, val: any) => {
        let next = [...filtered];
        if (field === "source" && op === "in" && Array.isArray(val)) {
          next = next.filter((l) => val.includes(l.source));
        } else if (field === "status") {
          next = next.filter((l) => l.status === val);
        } else if (field === "leadStage") {
          next = next.filter((l) => l.leadStage === val);
        }
        return makeQuery(next);
      }),
      orderBy: vi.fn((field: string, direction?: string) => {
        orderByCalls.push({ field, direction: direction ?? "asc" });
        return qObj;
      }),
      limit: vi.fn(() => qObj),
      get: vi.fn(async () => ({
        docs: filtered.map((l) => ({ id: l.id, data: () => l })),
      })),
    };
    return qObj;
  }

  return {
    firestore: {
      collection: vi.fn((colName: string) => {
        if (colName === "auditLogs") {
          return {
            add: vi.fn(async (data: any) => {
              mockAuditLogs.push(data);
              return { id: `audit-${mockAuditLogs.length}` };
            }),
          };
        }
        if (colName === "partnerBankAccounts") {
          return {
            doc: vi.fn((id: string) => ({
              get: vi.fn(async () => ({ exists: false, data: () => null })),
            })),
          };
        }
        return makeQuery(mockLeads);
      }),
    },
  };
});

vi.mock("./_core/flagGuard.js", () => ({
  flagGuard: () => (opts: any) => opts.next(),
}));

function createCaller(user: any) {
  return consultationsExportRouter.createCaller({
    user,
    req: { ip: "127.0.0.1", headers: {} } as any,
    res: {} as any,
  } as any);
}

describe("PL-SJ1 server/consultationsExport.sj1.test.ts 파트너 내보내기 검증", () => {
  beforeEach(() => {
    resetRateLimitForTests();
    mockAuditLogs.length = 0;
    orderByCalls.length = 0;
  });

  it("파트너 내보내기 시 옛 지원자 조회에 orderBy(createdAt, desc)가 적용되는지 검증", async () => {
    mockLeads = [];
    const caller = createCaller({ id: "pres-1", openId: "pres-1", role: "president" });
    await caller.exportCsv({
      source: "partner",
      reason: "옛 지원자 최신순 정렬 검증",
    });

    const hasCreatedAtDesc = orderByCalls.some(
      (call) => call.field === "createdAt" && call.direction === "desc"
    );
    expect(hasCreatedAtDesc).toBe(true);
  });

  it("승인 1·거절 1·지원 중 1 + 고객 상담 1200건 섞인 목 -> 파트너 CSV 행 3개(고객 0, 잘림 없음)", async () => {
    const customers = Array.from({ length: 1200 }, (_, i) => ({
      id: `cust-${i}`,
      name: `고객${i}`,
      phone: "010-9999-8888",
      source: "customer_home",
      createdAt: new Date("2026-10-20T10:00:00Z"),
    }));

    const partners = [
      {
        id: "partner-approved",
        name: "승인지원자",
        phone: "010-1111-2222",
        source: "partner_application",
        partnerApprovalStatus: "approved",
        status: "qualified",
        referralCode: "REF-IN",
        issuedReferralCode: "CW-APP-01",
        createdAt: new Date("2026-10-21T10:00:00Z"),
      },
      {
        id: "partner-rejected",
        name: "거절지원자",
        phone: "010-3333-4444",
        source: "partner_application",
        partnerApprovalStatus: "rejected",
        status: "closed",
        createdAt: new Date("2026-10-22T10:00:00Z"),
      },
      {
        id: "partner-applying",
        name: "지원중지원자",
        phone: "010-5555-6666",
        source: "partner_application",
        partnerApprovalStatus: "pending",
        status: "new",
        createdAt: new Date("2026-10-23T10:00:00Z"),
      },
    ];

    mockLeads = [...customers, ...partners];

    const caller = createCaller({ id: "pres-1", openId: "pres-1", role: "president" });
    const res = await caller.exportCsv({
      source: "partner",
      reason: "파트너 전체 목록 다운로드 테스트",
    });

    expect(res.truncated).toBe(false);
    expect(res.rowCount).toBe(3);
    const lines = res.csvContent.trim().split("\n");
    expect(lines.length).toBe(4); // header + 3 rows
    expect(res.csvContent).not.toContain("고객0");
    expect(res.csvContent).not.toContain("고객1199");
  });

  it("상태 필터 approved -> 1행 추출", async () => {
    const caller = createCaller({ id: "pres-1", openId: "pres-1", role: "president" });
    const res = await caller.exportCsv({
      source: "partner",
      status: "approved",
      reason: "승인 완료 지원자만 다운로드",
    });

    expect(res.rowCount).toBe(1);
    expect(res.csvContent).toContain("승인지원자");
    expect(res.csvContent).not.toContain("거절지원자");
    expect(res.csvContent).not.toContain("지원중지원자");
  });

  it("헤더 문자열 정확히 일치 및 고객 모드 헤더 유지 검증", async () => {
    const caller = createCaller({ id: "pres-1", openId: "pres-1", role: "president" });
    const partnerRes = await caller.exportCsv({
      source: "partner",
      reason: "파트너 헤더 검증",
    });

    const partnerHeader = partnerRes.csvContent.split("\n")[0];
    expect(partnerHeader).toBe(
      "\uFEFF신청일,지원자명,연락처,희망지역,지원 상태,진행 상태,담당,승인상태,유입 추천코드,발급 추천코드,정산계좌,예금주,우선순위,진행 결과,마케팅동의,동의일,계약 상태,서명일"
    );

    const customerRes = await caller.exportCsv({
      reason: "고객 헤더 검증",
    });
    const customerHeader = customerRes.csvContent.split("\n")[0];
    expect(customerHeader).toBe(
      "\uFEFF접수일,고객명,연락처,지역,상태,담당,계약번호,본사접수일,설치일,정산금액,마케팅동의,야간동의,동의일"
    );
  });
});
