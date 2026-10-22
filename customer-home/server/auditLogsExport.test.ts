import { describe, expect, it, vi, beforeEach } from "vitest";
import { auditLogsRouter } from "./routers/auditLogsRouter.js";

const mockCreatedLogs: any[] = [];
let mockFetchedLogs: any[] = [];

const mockListAuditLogs = vi.fn(async (_params?: any) => mockFetchedLogs);
vi.mock("./db/admin.js", () => ({
  listAuditLogs: (p: any) => mockListAuditLogs(p),
}));

vi.mock("./db.js", () => ({
  createAuditLog: vi.fn(async (data: any) => {
    mockCreatedLogs.push(data);
    return { id: `audit-${mockCreatedLogs.length}` };
  }),
}));

describe("HOTFIX13-C: auditLogsRouter.exportCsv (개발자 감사로그 CSV 내보내기)", () => {
  beforeEach(() => {
    mockListAuditLogs.mockReset();
    mockListAuditLogs.mockImplementation(async () => mockFetchedLogs);
    mockCreatedLogs.length = 0;
    mockFetchedLogs = [
      { id: "log-1", createdAt: new Date("2026-09-01T09:00:00Z"), action: "consultations.export_csv", actorEmail: "president@coway.test", entityType: "consultation", entityId: "lead-100", reason: "정기 감사", beforeJson: { status: "new" }, afterJson: { status: "completed" } },
      { id: "log-2", createdAt: new Date("2026-09-02T10:00:00Z"), action: "intake.confirm_transfer", actorEmail: "agent@coway.test", entityType: "consultation", entityId: "lead-101", reason: "본사 접수 완료", afterJson: { hqTransferred: true } },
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
        from: "2024-01-01T00:00:00Z",
        to: "2025-02-01T00:00:00Z", // > 366 days
      })
    ).rejects.toThrow(/최대 1년/);
  });

  it("개발자(super_admin) 호출 시 200 + UTF-8 BOM + 헤더 검사 + 감사로그 기록", async () => {
    const saCaller = auditLogsRouter.createCaller({
      user: { openId: "sa1", role: "super_admin", email: "sa@coway.test" },
    } as any);

    const result = await saCaller.exportCsv({
      from: "2026-09-01T00:00:00Z",
      to: "2026-09-05T00:00:00Z",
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
    mockFetchedLogs = [{
      id: "log-inj", createdAt: new Date(), action: "=CMD|' /C calc'!A0", actorEmail: "+821000000000",
      entityType: "-DANGEROUS", entityId: "@ENTITY", reason: "=SUM(A1:A10)", afterJson: { test: true },
    }];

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

  const makeLogs = (count: number, startId = 1) =>
    Array.from({ length: count }, (_, i) => ({
      id: `log-${startId + i}`,
      createdAt: new Date(1760000000000 + (startId + i) * 1000),
      action: "consultations.export_csv",
      actorEmail: "sa@coway.test",
      entityType: "consultation",
      entityId: `lead-${startId + i}`,
      reason: "감사",
    }));

  it("각 조회의 limit 인자가 1001 및 타임존 비교 검증", async () => {
    const saCaller = auditLogsRouter.createCaller({
      user: { openId: "sa1", role: "super_admin", email: "sa@coway.test" },
    } as any);
    mockListAuditLogs.mockReset();
    mockListAuditLogs.mockImplementation(async () => []);

    await expect(
      saCaller.exportCsv({ from: "2026-01-01T00:00:00+09:00", to: "2025-12-31T16:00:00Z" })
    ).resolves.toBeDefined();
    expect(mockListAuditLogs.mock.calls[0][0].limit).toBe(1001);

    await expect(
      saCaller.exportCsv({ from: "2026-01-01T00:00:00+09:00", to: "2025-12-31T14:00:00Z" })
    ).rejects.toThrow(/시작일이 종료일보다 늦습니다/);
  });

  it("1000건 1회 조회, 2500건 3회 조회 및 page[999] 커서 검증", async () => {
    const saCaller = auditLogsRouter.createCaller({
      user: { openId: "sa1", role: "super_admin", email: "sa@coway.test" },
    } as any);

    mockListAuditLogs.mockReset();
    mockListAuditLogs.mockImplementationOnce(async () => makeLogs(1000));
    const r1000 = await saCaller.exportCsv({});
    expect(r1000.rowCount).toBe(1000);
    expect(mockListAuditLogs).toHaveBeenCalledTimes(1);

    mockListAuditLogs.mockReset();
    const p1 = makeLogs(1001, 1);
    const p2 = makeLogs(1001, 1001);
    const p3 = makeLogs(500, 2001);
    mockListAuditLogs
      .mockImplementationOnce(async () => p1)
      .mockImplementationOnce(async () => p2)
      .mockImplementationOnce(async () => p3);

    const r2500 = await saCaller.exportCsv({});
    expect(r2500.rowCount).toBe(2500);
    expect(mockListAuditLogs).toHaveBeenCalledTimes(3);
    expect(mockListAuditLogs.mock.calls[1][0].before).toEqual(p1[999].createdAt);
    expect(mockListAuditLogs.mock.calls[1][0].beforeId).toBe(p1[999].id);
  });

  it("10000건 성공, 10001건 BAD_REQUEST 및 감사기록 0회 검증", async () => {
    const saCaller = auditLogsRouter.createCaller({
      user: { openId: "sa1", role: "super_admin", email: "sa@coway.test" },
    } as any);

    mockListAuditLogs.mockReset();
    for (let i = 0; i < 9; i++) {
      mockListAuditLogs.mockImplementationOnce(async () => makeLogs(1001, i * 1000 + 1));
    }
    mockListAuditLogs.mockImplementationOnce(async () => makeLogs(1000, 9001));
    const r10000 = await saCaller.exportCsv({});
    expect(r10000.rowCount).toBe(10000);
    expect(mockListAuditLogs).toHaveBeenCalledTimes(10);

    mockListAuditLogs.mockReset();
    mockCreatedLogs.length = 0;
    mockListAuditLogs.mockImplementation(async () => makeLogs(1001, 1));
    await expect(saCaller.exportCsv({})).rejects.toThrow(/10,000건을 넘습니다/);
    expect(mockCreatedLogs).toHaveLength(0);
  });
});

