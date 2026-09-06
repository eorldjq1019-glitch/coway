import { describe, expect, it, vi, beforeEach } from "vitest";
import { consultationsExportRouter } from "./routers/consultationsExport.js";
import { resetRateLimitForTests } from "./rateLimit.js";

const mockAuditLogs: any[] = [];
let mockLeads: any[] = [];

vi.mock("./_core/firestore.js", () => ({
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
      return {
        where: vi.fn().mockReturnThis(),
        orderBy: vi.fn().mockReturnThis(),
        limit: vi.fn().mockReturnThis(),
        get: vi.fn(async () => ({
          docs: mockLeads.map((l) => ({ id: l.id, data: () => l })),
        })),
      };
    }),
  },
}));

describe("HOTFIX13-B & C: consultationsExport Router", () => {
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
    expect(header).toBe("\uFEFF접수일,고객명,연락처,지역,상태,담당,계약번호,본사접수일,설치일,정산금액");
    expect(header).not.toMatch(/주민|rrn|resident/i);
    expect(res.csv).not.toMatch(/주민등록번호/);
    expect(res.csv).toContain("010-****-5678");
    expect(mockAuditLogs.length).toBe(1);
    expect(mockAuditLogs[0].action).toBe("consultations.export_csv");
    expect(mockAuditLogs[0].afterJson.reason).toBe("정기 감사 및 데이터 백업");
    expect(mockAuditLogs[0].afterJson.rowCount).toBe(2);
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
      {
        id: "lead-inj",
        name: "=SUM(1,2)",
        phone: "+821011112222",
        region: "@Gangnam",
        status: "new",
        createdAt: new Date(),
      },
    ];
    const caller = consultationsExportRouter.createCaller({
      user: { openId: `p-${Date.now()}-inj`, role: "president" },
    } as any);
    const res = await caller.exportCsv({ reason: "수식 주입 보안 테스트", includeContact: true });
    expect(res.csv).toContain("'=SUM(1,2)");
    expect(res.csv).toContain("'+821011112222");
    expect(res.csv).toContain("'@Gangnam");
  });

  it("1000건 초과 시 truncated: true 반환 및 감사로그에 기록", async () => {
    mockLeads = Array.from({ length: 1001 }, (_, i) => ({
      id: `lead-bulk-${i}`,
      name: `고객${i}`,
      status: "new",
      createdAt: new Date(),
    }));
    const caller = consultationsExportRouter.createCaller({
      user: { openId: `p-${Date.now()}-trunc`, role: "president" },
    } as any);
    const res = await caller.exportCsv({ reason: "대량 데이터 추출 목적", includeContact: false });
    expect(res.truncated).toBe(true);
    expect(res.rowCount).toBe(1000);
    expect(mockAuditLogs[0].afterJson.truncated).toBe(true);
    expect(mockAuditLogs[0].afterJson.totalMatched).toBe(1001);
  });

  it("1시간 내 10회 초과 요청 시 레이트리밋 에러", async () => {
    const caller = consultationsExportRouter.createCaller({
      user: { openId: `p-rate-${Date.now()}`, role: "president" },
    } as any);
    for (let i = 0; i < 10; i++) {
      await caller.exportCsv({ reason: "레이트리밋 반복 테스트", includeContact: false });
    }
    await expect(caller.exportCsv({ reason: "11번째 초과 요청 시도", includeContact: false })).rejects.toThrow(/요청이 너무 많습니다/);
  });
});

