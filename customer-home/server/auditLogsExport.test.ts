import { describe, expect, it, vi, beforeEach } from "vitest";
import { auditLogsRouter } from "./routers/auditLogsRouter.js";

const mockCreatedLogs: any[] = [];
let mockFetchedLogs: any[] = [];

vi.mock("./db/admin.js", () => ({
  listAuditLogs: vi.fn(async () => mockFetchedLogs),
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn(async (data: any) => {
    mockCreatedLogs.push(data);
    return { id: `audit-${mockCreatedLogs.length}` };
  }),
}));

describe("HOTFIX13-C: auditLogsRouter.exportCsv (개발자 감사로그 CSV 내보내기)", () => {
  beforeEach(() => {
    mockCreatedLogs.length = 0;
    mockFetchedLogs = [
      {
        id: "log-1",
        createdAt: new Date("2026-09-01T09:00:00Z"),
        action: "consultations.export_csv",
        actorEmail: "president@coway.test",
        entityType: "consultation",
        entityId: "lead-100",
        reason: "정기 감사",
        beforeJson: { status: "new" },
        afterJson: { status: "completed" },
      },
      {
        id: "log-2",
        createdAt: new Date("2026-09-02T10:00:00Z"),
        action: "intake.confirm_transfer",
        actorEmail: "agent@coway.test",
        entityType: "consultation",
        entityId: "lead-101",
        reason: "본사 접수 완료",
        afterJson: { hqTransferred: true },
      },
    ];
  });

  it("사장(president), 팀장(manager), 상담원(agent) 호출 시 403 FORBIDDEN 에러", async () => {
    const presCaller = auditLogsRouter.createCaller({
      user: { openId: "p1", role: "president" },
    } as any);
    await expect(presCaller.exportCsv({})).rejects.toThrow(/최고관리자 권한이 필요합니다|FORBIDDEN/);

    const mgrCaller = auditLogsRouter.createCaller({
      user: { openId: "m1", role: "manager" },
    } as any);
    await expect(mgrCaller.exportCsv({})).rejects.toThrow(/최고관리자 권한이 필요합니다|FORBIDDEN/);

    const agtCaller = auditLogsRouter.createCaller({
      user: { openId: "a1", role: "agent" },
    } as any);
    await expect(agtCaller.exportCsv({})).rejects.toThrow(/최고관리자 권한이 필요합니다|FORBIDDEN/);
  });

  it("조회 기간 1년(366일) 초과 시 400 BAD_REQUEST 에러", async () => {
    const saCaller = auditLogsRouter.createCaller({
      user: { openId: "sa1", role: "super_admin", email: "sa@coway.test" },
    } as any);

    await expect(
      saCaller.exportCsv({
        from: "2024-01-01",
        to: "2025-02-01", // > 366 days
      })
    ).rejects.toThrow(/최대 1년/);
  });

  it("개발자(super_admin) 호출 시 200 + UTF-8 BOM + 헤더 검사 + 감사로그 기록", async () => {
    const saCaller = auditLogsRouter.createCaller({
      user: { openId: "sa1", role: "super_admin", email: "sa@coway.test" },
    } as any);

    const result = await saCaller.exportCsv({
      from: "2026-09-01",
      to: "2026-09-05",
      action: "all",
    });

    expect(result).toHaveProperty("csv");
    expect(result.csv.startsWith("\uFEFF")).toBe(true);

    const lines = result.csv.split("\n");
    const header = lines[0];
    expect(header).toBe("\uFEFF시각(KST),action,actorEmail,entityType,entityId,reason,before/after 요약");

    expect(result.csv).toContain("consultations.export_csv");
    expect(result.csv).toContain("president@coway.test");
    expect(result.csv).toContain("intake.confirm_transfer");
    expect(result.rowCount).toBe(2);

    // auditLogs.export_csv 감사로그 기록 검증
    expect(mockCreatedLogs.length).toBe(1);
    expect(mockCreatedLogs[0].action).toBe("auditLogs.export_csv");
    expect(mockCreatedLogs[0].actorEmail).toBe("sa@coway.test");
    expect(mockCreatedLogs[0].afterJson.rowCount).toBe(2);
  });

  it("CSV 수식 주입(=, +, -, @) 방어 검증", async () => {
    mockFetchedLogs = [
      {
        id: "log-inj",
        createdAt: new Date(),
        action: "=CMD|' /C calc'!A0",
        actorEmail: "+821000000000",
        entityType: "-DANGEROUS",
        entityId: "@ENTITY",
        reason: "=SUM(A1:A10)",
        afterJson: { test: true },
      },
    ];

    const saCaller = auditLogsRouter.createCaller({
      user: { openId: "sa1", role: "super_admin", email: "sa@coway.test" },
    } as any);

    const result = await saCaller.exportCsv({});
    expect(result.csv).toContain("'=CMD|' /C calc'!A0");
    expect(result.csv).toContain("'+821000000000");
    expect(result.csv).toContain("'-DANGEROUS");
    expect(result.csv).toContain("'@ENTITY");
    expect(result.csv).toContain("'=SUM(A1:A10)");
  });
});

