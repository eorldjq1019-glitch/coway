import { describe, expect, it, vi, beforeEach } from "vitest";
import { consultationsExportRouter } from "./routers/consultationsExport.js";
import { resetRateLimitForTests } from "./rateLimit.js";

const mockAuditLogs: any[] = [];
let mockLeads: any[] = [];

vi.mock("./_core/firestore.js", () => {
  function makeQuery(items: any[]) {
    let filtered = [...items];
    let queryLimit = 1001;
    const qObj: any = {
      where: vi.fn((field: string, op: string, val: any) => {
        let next = [...filtered];
        if (field === "status") {
          next = next.filter((l) => l.status === val);
        } else if (field === "leadStage") {
          next = next.filter((l) => l.leadStage === val);
        } else if (field === "source") {
          if (op === "in" && Array.isArray(val)) {
            next = next.filter((l) => val.includes(l.source));
          } else if (op === "==") {
            next = next.filter((l) => l.source === val);
          }
        } else if (field === "createdAt") {
          const targetTime = val?.toDate ? val.toDate().getTime() : val instanceof Date ? val.getTime() : new Date(val).getTime();
          if (op === ">=") {
            next = next.filter((l) => {
              if (!l.createdAt) return false;
              const t = l.createdAt?.toDate ? l.createdAt.toDate().getTime() : l.createdAt instanceof Date ? l.createdAt.getTime() : new Date(l.createdAt).getTime();
              return t >= targetTime;
            });
          } else if (op === "<=") {
            next = next.filter((l) => {
              if (!l.createdAt) return false;
              const t = l.createdAt?.toDate ? l.createdAt.toDate().getTime() : l.createdAt instanceof Date ? l.createdAt.getTime() : new Date(l.createdAt).getTime();
              return t <= targetTime;
            });
          }
        }
        return makeQuery(next);
      }),
      orderBy: vi.fn(() => qObj),
      limit: vi.fn((n: number) => { queryLimit = n; return qObj; }),
      get: vi.fn(async () => ({
        docs: filtered.slice(0, queryLimit).map((l) => ({ id: l.id, data: () => l })),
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
        return makeQuery(mockLeads);
      }),
    },
  };
});

describe("HOTFIX13-B & C & D: consultationsExport Router", () => {
  beforeEach(() => {
    resetRateLimitForTests();
    mockAuditLogs.length = 0;
    mockLeads = [
      {
        id: "lead-1",
        name: "홍길동",
        phone: "010-1234-5678",
        region: "서울 강남구",
        status: "completed",
        leadStage: "completed",
        assigneeName: "김팀장",
        contractNumber: "CW-2026-001",
        submittedToHqAt: "2026-09-01",
        installedAt: "2026-09-05",
        settlementAmount: 35000,
        createdAt: new Date("2026-09-01T10:00:00Z"),
      },
      {
        id: "lead-2",
        customerName: "이순신",
        phone: "010-9876-5432",
        region: "경기 성남시",
        status: "new",
        leadStage: "new",
        assigneeName: "이상담",
        marketingConsentAt: "2026-09-06T10:00:00Z",
        nightConsentAt: "2026-09-06T10:00:00Z",
        createdAt: new Date("2026-09-06T10:00:00Z"),
      },
    ];
  });

  it("팀장(manager) 및 상담원(agent) 호출 시 403 FORBIDDEN", async () => {
    const mgr = consultationsExportRouter.createCaller({ user: { openId: "m1", role: "manager" } } as any);
    await expect(mgr.exportCsv({ reason: "권한 테스트 목적", includeContact: false })).rejects.toThrow(/사장님\(대표\)|FORBIDDEN/);
    const agt = consultationsExportRouter.createCaller({ user: { openId: "a1", role: "agent" } } as any);
    await expect(agt.exportCsv({ reason: "권한 테스트 목적", includeContact: false })).rejects.toThrow(/사장님\(대표\)|FORBIDDEN/);
  });

  it("사장(president) 호출 시 200 + UTF-8 BOM + 주민번호 제외 + 감사로그 기록", async () => {
    const caller = consultationsExportRouter.createCaller({
      user: { openId: `p-${Date.now()}-1`, role: "president", email: "pres@coway.test" },
    } as any);
    const res = await caller.exportCsv({ reason: "정기 감사 및 데이터 백업", includeContact: false });
    expect(res.csv.startsWith("\uFEFF")).toBe(true);
    const header = res.csv.split("\n")[0];
    expect(header).toBe("\uFEFF접수일,고객명,연락처,지역,상태,담당,계약번호,본사접수일,설치일,정산금액,마케팅동의,야간동의,동의일");
    expect(header).not.toMatch(/주민|rrn|resident/i);
    expect(res.csv).not.toMatch(/주민등록번호/);
    expect(res.csv).toContain("010-****-5678");
    expect(res.csv).toContain('"N","N",""');
    expect(res.csv).toContain('"Y","Y","2026-09-06 19:00:00"');
    expect(mockAuditLogs.length).toBe(1);
    expect(mockAuditLogs[0].action).toBe("consultations.export_csv");
    expect(mockAuditLogs[0].afterJson.reason).toBe("정기 감사 및 데이터 백업");
    expect(mockAuditLogs[0].afterJson.rowCount).toBe(2);
    expect(mockAuditLogs[0].afterJson.includeContact).toBe(false);
  });

  it("includeContact=true 시 실제 전화번호 노출", async () => {
    const caller = consultationsExportRouter.createCaller({
      user: { openId: `p-${Date.now()}-2`, role: "president", email: "pres@coway.test" },
    } as any);
    const res = await caller.exportCsv({ reason: "고객 긴급 연락 목적", includeContact: true });
    expect(res.csv).toContain("010-1234-5678");
    expect(mockAuditLogs[0].afterJson.includeContact).toBe(true);
  });

  it("CSV 수식 주입(=SUM, +, -, @) 방어 검증 (formula 주입 방지)", async () => {
    mockLeads = [
      { id: "lead-inj", name: "=SUM(1,2)", phone: "+821011112222", region: "@Gangnam", status: "new", createdAt: new Date() },
    ];
    const caller = consultationsExportRouter.createCaller({ user: { openId: `p-${Date.now()}-inj`, role: "president" } } as any);
    const res = await caller.exportCsv({ reason: "수식 주입 보안 테스트", includeContact: true });
    expect(res.csv).toContain("'=SUM(1,2)");
    expect(res.csv).toContain("'+821011112222");
    expect(res.csv).toContain("'@Gangnam");
  });

  it("1000건 초과 시 truncated: true 반환 및 감사로그에 기록", async () => {
    mockLeads = Array.from({ length: 1001 }, (_, i) => ({ id: `lead-bulk-${i}`, name: `고객${i}`, status: "new", createdAt: new Date() }));
    const caller = consultationsExportRouter.createCaller({ user: { openId: `p-${Date.now()}-trunc`, role: "president" } } as any);
    const res = await caller.exportCsv({ reason: "대량 데이터 추출 목적", includeContact: false });
    expect(res.truncated).toBe(true);
    expect(res.rowCount).toBe(1000);
    expect(mockAuditLogs[0].afterJson.truncated).toBe(true);
    expect(mockAuditLogs[0].afterJson.totalMatched).toBe(1001);
  });

  it("1시간 내 10회 초과 요청 시 레이트리밋 에러", async () => {
    const caller = consultationsExportRouter.createCaller({ user: { openId: `p-rate-${Date.now()}`, role: "president" } } as any);
    for (let i = 0; i < 10; i++) {
      await caller.exportCsv({ reason: "레이트리밋 반복 테스트", includeContact: false });
    }
    await expect(caller.exportCsv({ reason: "11번째 초과 요청 시도", includeContact: false })).rejects.toThrow(/요청이 너무 많습니다/);
  });

  it("상태 및 기간 필터링 쿼리 적용 검증 (status, from, to filter)", async () => {
    const caller = consultationsExportRouter.createCaller({ user: { openId: `p-${Date.now()}-filter`, role: "president" } } as any);
    const res = await caller.exportCsv({
      reason: "필터링 테스트 실행",
      status: "completed",
      from: "2026-09-01",
      to: "2026-09-03",
      includeContact: false,
    });
    expect(res.rowCount).toBe(1);
    expect(res.csv).toContain("CW-2026-001");
    expect(res.csv).not.toContain("이순신");
  });

  it("createdAt 없는 문서는 기간 필터에서 제외됨 검증", async () => {
    mockLeads.push({ id: "lead-no-created", name: "무일자고객", status: "completed", createdAt: null });
    const caller = consultationsExportRouter.createCaller({ user: { openId: `p-${Date.now()}-nodate`, role: "president" } } as any);
    const res = await caller.exportCsv({
      reason: "일자 누락 필터 검증",
      from: "2026-08-01",
      includeContact: false,
    });
    expect(res.csv).not.toContain("무일자고객");
  });

  it("leadStage만 일치하고 status는 다른 문서도 합집합으로 포함된다", async () => {
    mockLeads.push({
      id: "lead-stage-match", customerName: "강감찬", phone: "010-3333-4444",
      status: "consulting", leadStage: "completed", createdAt: new Date("2026-09-02T10:00:00Z"),
    });
    const caller = consultationsExportRouter.createCaller({ user: { openId: `p-${Date.now()}-stage`, role: "president" } } as any);
    const res = await caller.exportCsv({ reason: "leadStage 합집합 검증", status: "completed", includeContact: false });
    expect(res.csv).toContain("강감찬");
  });
});
