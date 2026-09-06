import { describe, expect, it, vi, beforeEach } from "vitest";
import { consultationsExportRouter } from "./routers/consultationsExport.js";
import { resetRateLimitForTests } from "./rateLimit.js";

const mockAuditLogs: any[] = [];
const mockLeads = [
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
    contractNumber: null,
    submittedToHqAt: null,
    installedAt: null,
    monthlyTotal: 29000,
    createdAt: new Date("2026-09-06T10:00:00Z"),
  },
];

vi.mock("./_core/firestore.js", () => {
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
        return {
          where: vi.fn().mockReturnThis(),
          orderBy: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          get: vi.fn(async () => ({
            docs: mockLeads.map((l) => ({
              id: l.id,
              data: () => l,
            })),
          })),
        };
      }),
    },
  };
});

describe("HOTFIX13-B: consultationsExport Router (사장 이상 CSV 내보내기)", () => {
  beforeEach(() => {
    resetRateLimitForTests();
    mockAuditLogs.length = 0;
  });

  it("팀장(manager) 호출 시 403 FORBIDDEN 에러가 발생한다", async () => {
    const caller = consultationsExportRouter.createCaller({
      user: { openId: "mgr-1", role: "manager" },
    } as any);

    await expect(caller.exportCsv({ includeContact: false })).rejects.toThrow(
      /사장님\(대표\) 이상의 권한이 필요합니다\.|FORBIDDEN/
    );
  });

  it("상담원(agent) 호출 시 403 FORBIDDEN 에러가 발생한다", async () => {
    const caller = consultationsExportRouter.createCaller({
      user: { openId: "agent-1", role: "agent" },
    } as any);

    await expect(caller.exportCsv({ includeContact: false })).rejects.toThrow(
      /사장님\(대표\) 이상의 권한이 필요합니다\.|FORBIDDEN/
    );
  });

  it("사장(president) 호출 시 200 + UTF-8 BOM + 헤더 검사 + 주민번호 열 부재 확인", async () => {
    const caller = consultationsExportRouter.createCaller({
      user: { openId: `pres-${Date.now()}-1`, role: "president", email: "president@coway.test" },
    } as any);

    const result = await caller.exportCsv({ includeContact: false });

    expect(result).toHaveProperty("csv");
    expect(result.csv.startsWith("\uFEFF")).toBe(true);

    const lines = result.csv.split("\n");
    const headerLine = lines[0];

    // 헤더 열 정확성 검증
    expect(headerLine).toBe("\uFEFF접수일,고객명,연락처,지역,상태,담당,계약번호,본사접수일,설치일,정산금액");

    // 주민등록번호 관련 어떤 열도 존재하지 않음
    expect(headerLine).not.toMatch(/주민|rrn|resident/i);
    expect(result.csv).not.toMatch(/주민등록번호/);

    // includeContact=false 시 연락처 마스킹 확인
    expect(result.csv).toContain("010-****-5678");
    expect(result.csv).not.toContain("010-1234-5678");

    // 감사 로그 기록 확인
    expect(mockAuditLogs.length).toBe(1);
    expect(mockAuditLogs[0].action).toBe("consultations.export_csv");
    expect(mockAuditLogs[0].afterJson.rowCount).toBe(2);
    expect(mockAuditLogs[0].afterJson.includeContact).toBe(false);
  });

  it("includeContact=true 호출 시 마스킹 해제된 연락처가 출력되고 감사로그에 반영된다", async () => {
    const caller = consultationsExportRouter.createCaller({
      user: { openId: `pres-${Date.now()}-2`, role: "president", email: "president@coway.test" },
    } as any);

    const result = await caller.exportCsv({ includeContact: true });

    // 실제 전화번호 포함 확인
    expect(result.csv).toContain("010-1234-5678");
    expect(result.csv).toContain("010-9876-5432");

    expect(mockAuditLogs.length).toBe(1);
    expect(mockAuditLogs[0].afterJson.includeContact).toBe(true);
  });

  it("상태 및 기간 필터링이 정상 적용된다", async () => {
    const caller = consultationsExportRouter.createCaller({
      user: { openId: `pres-${Date.now()}-3`, role: "president" },
    } as any);

    const result = await caller.exportCsv({
      status: "completed",
      includeContact: false,
    });

    expect(result.rowCount).toBe(1);
    expect(result.csv).toContain("홍길동");
    expect(result.csv).not.toContain("이순신");
  });

  it("1시간 내 10회 초과 요청 시 레이트리밋 에러가 발생한다", async () => {
    const uniqueId = `pres-rate-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const caller = consultationsExportRouter.createCaller({
      user: { openId: uniqueId, role: "president" },
    } as any);

    for (let i = 0; i < 10; i++) {
      await caller.exportCsv({ includeContact: false });
    }

    await expect(caller.exportCsv({ includeContact: false })).rejects.toThrow(
      /요청이 너무 많습니다/
    );
  });

});
