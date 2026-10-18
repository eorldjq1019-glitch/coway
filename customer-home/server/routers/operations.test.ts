import { describe, it, expect, vi, beforeEach } from "vitest";
import { operationsRouter } from "./operations.js";
import { TRPCError } from "@trpc/server";

const mockScaleAlertDocs: any[] = [];
let mockFirestoreError: Error | null = null;

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "scaleAlerts") {
        return {
          limit: vi.fn(() => ({
            get: vi.fn(async () => {
              if (mockFirestoreError) throw mockFirestoreError;
              return {
                empty: mockScaleAlertDocs.length === 0,
                docs: mockScaleAlertDocs.map((d) => ({
                  id: d.id || d.month,
                  data: () => d,
                })),
              };
            }),
          })),
        };
      }
      return {
        limit: vi.fn(() => ({ get: vi.fn(async () => ({ empty: true, docs: [] })) })),
      };
    }),
  },
}));

describe("operationsRouter — Scale Alerts History", () => {
  beforeEach(() => {
    mockScaleAlertDocs.length = 0;
    mockFirestoreError = null;
    vi.clearAllMocks();
  });

  const superAdminCtx: any = {
    user: { id: "sa-1", openId: "sa-1", role: "super_admin", email: "dev@coway.test" },
  };

  it("1. 빈 컬렉션일 때 빈 배열 반환", async () => {
    const caller = operationsRouter.createCaller(superAdminCtx);
    const res = await caller.scaleAlerts.list();
    expect(res).toEqual([]);
  });

  it("2. 최근 6개월 제한: 7개월 전 문서는 제외하고 최근 6개월 데이터만 반환", async () => {
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();

    function formatMonth(offsetMonths: number): string {
      const d = new Date(curYear, curMonth - offsetMonths, 1);
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, "0");
      return `${y}-${m}`;
    }

    const month0 = formatMonth(0); // 당월
    const month1 = formatMonth(1); // 1개월 전
    const month5 = formatMonth(5); // 5개월 전 (최근 6개월 범위 내)
    const month7 = formatMonth(7); // 7개월 전 (범위 밖)

    mockScaleAlertDocs.push(
      {
        month: month0,
        errorCount: 3200,
        visitorCount: 1500,
        alertsSent: { "scale.errors_warn": "2026-09-06T10:00:00Z" },
      },
      {
        month: month1,
        errorCount: 4600,
        visitorCount: 2000,
        alertsSent: {
          "scale.errors_warn": "2026-08-05T10:00:00Z",
          "scale.errors_sentry_review": "2026-08-20T10:00:00Z",
        },
      },
      {
        month: month5,
        errorCount: 1000,
        visitorCount: 8500,
        alertsSent: { "scale.visitors_warn": "2026-04-15T10:00:00Z" },
      },
      {
        month: month7,
        errorCount: 5000,
        visitorCount: 9000,
        alertsSent: { "scale.errors_warn": "2026-02-10T10:00:00Z" },
      }
    );

    const caller = operationsRouter.createCaller(superAdminCtx);
    const res = await caller.scaleAlerts.list();

    // 7개월 전 데이터(month7)는 제외되어야 함
    const months = res.map((r) => r.month);
    expect(months).toContain(month0);
    expect(months).toContain(month1);
    expect(months).toContain(month5);
    expect(months).not.toContain(month7);

    // 반환 객체 필드 무결성 검증 (month, key, sentAt, count)
    const errorWarn = res.find((r) => r.month === month0 && r.key === "scale.errors_warn");
    expect(errorWarn).toBeDefined();
    expect(errorWarn?.count).toBe(3200);
    expect(errorWarn?.sentAt).toBe("2026-09-06T10:00:00Z");

    const visitorWarn = res.find((r) => r.month === month5 && r.key === "scale.visitors_warn");
    expect(visitorWarn).toBeDefined();
    expect(visitorWarn?.count).toBe(8500);
  });

  it("3. Firestore 조회 실패 시 TRPCError(INTERNAL_SERVER_ERROR)를 throw한다", async () => {
    mockFirestoreError = new Error("Firestore connection timeout");
    const caller = operationsRouter.createCaller(superAdminCtx);
    await expect(caller.scaleAlerts.list()).rejects.toThrow(TRPCError);
    await expect(caller.scaleAlerts.list()).rejects.toMatchObject({
      code: "INTERNAL_SERVER_ERROR",
      message: "Failed to fetch scale alerts",
    });
  });

  it("4. 비개발자(manager, president) 역할은 FORBIDDEN으로 거부된다", async () => {
    const mgrCaller = operationsRouter.createCaller({
      user: { id: "m-1", openId: "mgr-1", role: "manager", email: "mgr@coway.test" },
    } as any);
    await expect(mgrCaller.scaleAlerts.list()).rejects.toThrow(TRPCError);
    await expect(mgrCaller.scaleAlerts.list()).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "개발자(시스템 총괄) 권한이 필요합니다.",
    });

    const presCaller = operationsRouter.createCaller({
      user: { id: "p-1", openId: "pres-1", role: "president", email: "pres@coway.test" },
    } as any);
    await expect(presCaller.scaleAlerts.list()).rejects.toThrow(TRPCError);
    await expect(presCaller.scaleAlerts.list()).rejects.toMatchObject({
      code: "FORBIDDEN",
      message: "개발자(시스템 총괄) 권한이 필요합니다.",
    });
  });
});
