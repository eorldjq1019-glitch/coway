import { describe, it, expect, vi, beforeEach } from "vitest";
import { clearMemo } from "./readMemo.js";

const mockNotifications: Array<{ recipientId: string; type: string; title: string; message: string }> = [];
const mockAlertDocs = new Map<string, any>();
let mockClientErrors: Array<{ id: string; count: number; lastSeenAt?: string; createdAt?: string }> = [];
let mockDailyStats: Array<{ date: string; uniqueVisitors?: number }> = [];
let mockConsultations: Array<{ id: string; createdAt?: string }> = [];

vi.mock("../_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("./admin.notifications.js", () => ({
  createOperatorNotification: vi.fn(async (input: any) => {
    mockNotifications.push(input);
  }),
}));

const cronLeasesMap = new Map<string, any>();

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    getAll: vi.fn(async (...refs: any[]) => {
      return refs.map((ref) => {
        const docId = ref.id;
        const found = mockDailyStats.find((d) => d.date === docId);
        return {
          exists: Boolean(found),
          id: docId,
          data: () => found,
        };
      });
    }),
    runTransaction: vi.fn(async (updateFn: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn(async (ref: any) => ref.get()),
        set: vi.fn(async (ref: any, data: any, opts?: any) => ref.set(data, opts)),
        update: vi.fn(async (ref: any, data: any) => ref.update?.(data)),
        create: vi.fn(async (ref: any, data: any) => (ref.create ? ref.create(data) : ref.set(data))),
        delete: vi.fn(async (ref: any) => ref.delete?.()),
      };
      return await updateFn(tx);
    }),
    collection: vi.fn((colName: string) => {
      if (colName === "cron_leases") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => ({
              exists: cronLeasesMap.has(docId),
              data: () => cronLeasesMap.get(docId),
            })),
            set: vi.fn(async (data: any) => {
              cronLeasesMap.set(docId, data);
            }),
            delete: vi.fn(async () => {
              cronLeasesMap.delete(docId);
            }),
          })),
        };
      }
      if (colName === "operatorNotifications") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => ({ exists: false })),
            create: vi.fn(async (data: any) => {
              mockNotifications.push(data);
            }),
            set: vi.fn(async (data: any) => {
              mockNotifications.push(data);
            }),
          })),
        };
      }
      if (colName === "scaleAlerts") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => ({
              exists: mockAlertDocs.has(docId),
              data: () => mockAlertDocs.get(docId),
            })),
            set: vi.fn(async (data: any, options?: any) => {
              const prev = mockAlertDocs.get(docId) || {};
              if (options?.merge) {
                const merged = { ...prev, ...data };
                if (prev.alertsSent || data.alertsSent) {
                  merged.alertsSent = { ...(prev.alertsSent || {}), ...(data.alertsSent || {}) };
                }
                mockAlertDocs.set(docId, merged);
              } else {
                mockAlertDocs.set(docId, data);
              }
            }),
          })),
        };
      }
      if (colName === "clientErrors") {
        const q: any = {
          whereArgs: [] as any[],
          where: vi.fn((...args: any[]) => { q.whereArgs.push(args); return q; }),
          limit: vi.fn(() => q),
          get: vi.fn(async () => {
            const filtered = mockClientErrors.filter((e) => {
              const lastSeenWhere = q.whereArgs.find((a: any[]) => a[0] === "lastSeenAt");
              if (lastSeenWhere && lastSeenWhere[1] === ">=") {
                if (!e.lastSeenAt) return false;
                const filterDate = lastSeenWhere[2]?.toDate ? lastSeenWhere[2].toDate() : new Date(lastSeenWhere[2]);
                const docDate = new Date(e.lastSeenAt);
                if (docDate < filterDate) return false;
              }
              return true;
            });
            return {
              docs: filtered.map((e) => ({
                id: e.id,
                data: () => ({
                  count: e.count,
                  lastSeenAt: e.lastSeenAt ? { toDate: () => new Date(e.lastSeenAt!) } : undefined,
                  createdAt: e.createdAt ? { toDate: () => new Date(e.createdAt!) } : undefined,
                }),
              })),
            };
          }),
        };
        return q;
      }
      if (colName === "dailyStats") {
        const q: any = {
          get: vi.fn(async () => ({
            docs: mockDailyStats.map((d) => ({ id: d.date, data: () => d })),
          })),
          limit: vi.fn(() => q),
          doc: vi.fn((docId: string) => ({
            id: docId,
            get: vi.fn(async () => {
              const found = mockDailyStats.find((d) => d.date === docId);
              return { exists: Boolean(found), id: docId, data: () => found };
            }),
          })),
        };
        return q;
      }
      if (colName === "consultationRequests") {
        const q: any = {
          get: vi.fn(async () => ({
            docs: mockConsultations.map((c) => ({
              id: c.id,
              data: () => ({
                createdAt: c.createdAt ? { toDate: () => new Date(c.createdAt!) } : undefined,
              }),
            })),
          })),
          limit: vi.fn(() => q),
        };
        return q;
      }
      const defaultQ: any = {
        get: vi.fn(async () => ({ docs: [] })),
        limit: vi.fn(() => defaultQ),
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })), set: vi.fn() })),
      };
      return defaultQ;
    }),
  },
}));

import {
  runScaleThresholdChecks,
  getScaleStatus,
  getMonthErrorCount,
  getMonthVisitorCount,
  SCALE_KEYS,
  ERROR_GAUGE_LIMIT,
  VISITOR_GAUGE_LIMIT,
} from "./scaleThresholds.js";

describe("Scale Thresholds Alert Engine", () => {
  beforeEach(() => {
    clearMemo();
    cronLeasesMap.clear();
    mockNotifications.length = 0;
    mockAlertDocs.clear();
    mockClientErrors = [];
    mockDailyStats = [];
    mockConsultations = [];
    vi.clearAllMocks();
  });

  function makeFullMonthStats(monthKey: string, daysInMonth: number, overrides: Record<string, number> = {}) {
    return Array.from({ length: daysInMonth }, (_, i) => {
      const date = `${monthKey}-${String(i + 1).padStart(2, "0")}`;
      return { date, uniqueVisitors: overrides[date] ?? 0 };
    });
  }

  it("1. 임계 미만: 오류 2,999건 및 방문자 7,999명 시 알림 0건 발송", async () => {
    mockClientErrors = [{ id: "err-1", count: 2999, lastSeenAt: "2026-09-05T12:00:00+09:00" }];
    mockDailyStats = makeFullMonthStats("2026-09", 30, { "2026-09-05": 7999 });

    const result = await runScaleThresholdChecks("2026-09");
    expect(result.errors).toBe(2999);
    expect(result.visitors).toBe(7999);
    expect(result.alertsSent).toHaveLength(0);
    expect(mockNotifications).toHaveLength(0);
  });

  it("2. 3,000 도달: scale.errors_warn 알림 1건 발송 (president 대상)", async () => {
    mockClientErrors = [{ id: "err-1", count: 3000, lastSeenAt: "2026-09-06T12:00:00+09:00" }];

    const result = await runScaleThresholdChecks("2026-09");
    expect(result.alertsSent).toEqual([SCALE_KEYS.ERRORS_WARN]);
    expect(mockNotifications).toHaveLength(1);
    expect(mockNotifications[0].recipientId).toBe("president");
    expect(mockNotifications[0].type).toBe("scale.errors_warn");
    expect(mockNotifications[0].title).toContain("3,000");
  });

  it("3. 같은 달 재실행: 이미 발송된 키는 0건 발송 (월 1회 멱등성 보장)", async () => {
    mockClientErrors = [{ id: "err-1", count: 3000, lastSeenAt: "2026-09-06T12:00:00+09:00" }];
    await runScaleThresholdChecks("2026-09");
    expect(mockNotifications).toHaveLength(1);

    // 재실행 (오류 수치 증가 3,200건)
    mockClientErrors = [{ id: "err-1", count: 3200, lastSeenAt: "2026-09-07T12:00:00+09:00" }];
    const secondRun = await runScaleThresholdChecks("2026-09");
    expect(secondRun.alertsSent).toHaveLength(0);
    expect(mockNotifications).toHaveLength(1);
  });

  it("4. 다음 달 리셋: 새 달(2026-10)에는 임계 도달 시 다시 발송", async () => {
    mockClientErrors = [{ id: "err-1", count: 3000, lastSeenAt: "2026-09-06T12:00:00+09:00" }];
    await runScaleThresholdChecks("2026-09");
    expect(mockNotifications).toHaveLength(1);

    // 다음 달 2026-10 오류 데이터 설정
    mockClientErrors = [{ id: "err-2", count: 3100, lastSeenAt: "2026-10-02T12:00:00+09:00" }];
    const nextMonthRun = await runScaleThresholdChecks("2026-10");
    expect(nextMonthRun.alertsSent).toEqual([SCALE_KEYS.ERRORS_WARN]);
    expect(mockNotifications).toHaveLength(2);
    expect(mockNotifications[1].title).toContain("3,100");
  });

  it("5. 4,500 도달 시 두 번째 키: scale.errors_sentry_review 발송 및 문구 검증", async () => {
    mockClientErrors = [{ id: "err-1", count: 3000, lastSeenAt: "2026-09-06T12:00:00+09:00" }];
    await runScaleThresholdChecks("2026-09");
    expect(mockNotifications).toHaveLength(1);

    // 4,500건 도달
    clearMemo();
    mockClientErrors = [{ id: "err-1", count: 4500, lastSeenAt: "2026-09-10T12:00:00+09:00" }];
    const sentryRun = await runScaleThresholdChecks("2026-09");
    expect(sentryRun.alertsSent).toEqual([SCALE_KEYS.ERRORS_SENTRY_REVIEW]);
    expect(mockNotifications).toHaveLength(2);
    const sentryNotif = mockNotifications[1];
    expect(sentryNotif.type).toBe("scale.errors_sentry_review");
    expect(sentryNotif.title).toContain("4,500");
    expect(sentryNotif.title).toContain("Sentry 전환 검토");
  });

  it("6. uniqueVisitors 없으면 null 반환 및 상담 건수 대체 없음 (알림 건너뜀), 8000 도달 시 scale.visitors_warn 발송", async () => {
    // dailyStats에 uniqueVisitors가 없는 경우 null 반환 및 상담 건수로 대체하지 않음
    mockDailyStats = [{ date: "2026-09-01" }]; // no uniqueVisitors
    mockConsultations = Array.from({ length: 8000 }, (_, i) => ({
      id: `c-${i}`,
      createdAt: "2026-09-02T10:00:00+09:00",
    }));

    const result = await runScaleThresholdChecks("2026-09");
    expect(result.visitors).toBe(0);
    expect(result.alertsSent).not.toContain(SCALE_KEYS.VISITORS_WARN);
    expect(mockNotifications).toHaveLength(0);

    // uniqueVisitors가 8,000명 존재 시 scale.visitors_warn 정상 발송
    clearMemo();
    mockDailyStats = makeFullMonthStats("2026-09", 30, { "2026-09-01": 8000 });
    const warnResult = await runScaleThresholdChecks("2026-09");
    expect(warnResult.visitors).toBe(8000);
    expect(warnResult.alertsSent).toContain(SCALE_KEYS.VISITORS_WARN);
    expect(mockNotifications).toHaveLength(1);
    expect(mockNotifications[0].title).toContain("8,000");
  });

  it("7. getScaleStatus: 게이지 상한(5,000 / 10,000) 및 현재 상태 정상 반환", async () => {
    mockClientErrors = [{ id: "err-1", count: 120, lastSeenAt: "2026-09-01T00:00:00+09:00" }];
    mockDailyStats = makeFullMonthStats("2026-09", 30, { "2026-09-01": 550 });

    const status = await getScaleStatus("2026-09");
    expect(status.errorLimit).toBe(ERROR_GAUGE_LIMIT);
    expect(status.visitorLimit).toBe(VISITOR_GAUGE_LIMIT);
    expect(status.errorLimit).toBe(5000);
    expect(status.visitorLimit).toBe(10000);
    expect(status.monthErrors).toBe(120);
    expect(status.monthVisitors).toBe(550);
  });

  it("8. clientErrors 월 필터: createdAt 전월이라도 lastSeenAt 이달이면 포함, lastSeenAt 전월이면 제외, lastSeenAt 없는 문서는 제외", async () => {
    mockClientErrors = [
      { id: "err-1", count: 4000, createdAt: "2026-08-15T12:00:00+09:00", lastSeenAt: "2026-09-02T12:00:00+09:00" },
      { id: "err-2", count: 2000, createdAt: "2026-08-01T12:00:00+09:00", lastSeenAt: "2026-08-31T23:59:59+09:00" },
      { id: "err-3", count: 999, createdAt: "2026-09-05T12:00:00+09:00" },
    ];
    const errorCount = await getMonthErrorCount("2026-09");
    expect(errorCount).not.toBe(4999);
    expect(errorCount).toBe(4000);
  });

  it("9. 어제까지 날짜 중 값 없음·capped·error가 하나라도 있으면 getMonthVisitorCount가 null 및 missingDays 반환", async () => {
    // 1) 하루 누락
    mockDailyStats = makeFullMonthStats("2026-09", 30).filter((d) => d.date !== "2026-09-10");
    const resMissing = await getMonthVisitorCount("2026-09");
    expect(resMissing.value).toBeNull();
    expect(resMissing.missingDays).toContain("2026-09-10");

    // 2) 하루 capped
    clearMemo();
    mockDailyStats = makeFullMonthStats("2026-09", 30).map((d) =>
      d.date === "2026-09-15" ? { ...d, uniqueVisitorsCapped: true } : d
    );
    const resCapped = await getMonthVisitorCount("2026-09");
    expect(resCapped.value).toBeNull();
    expect(resCapped.missingDays).toContain("2026-09-15");

    // 3) 하루 error
    clearMemo();
    mockDailyStats = makeFullMonthStats("2026-09", 30).map((d) =>
      d.date === "2026-09-20" ? { date: d.date, visitorsStatus: "error" as const } : d
    );
    const resError = await getMonthVisitorCount("2026-09");
    expect(resError.value).toBeNull();
    expect(resError.missingDays).toContain("2026-09-20");
  });
});
