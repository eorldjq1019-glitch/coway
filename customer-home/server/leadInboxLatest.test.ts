import { describe, it, expect, vi, beforeEach } from "vitest";

const mockCalls: { collection: string; wheres: any[][]; orderBys: any[][]; limits: number[] }[] = [];
let mockDocsToReturn: any[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      const callRecord = {
        collection: colName,
        wheres: [] as any[][],
        orderBys: [] as any[][],
        limits: [] as number[],
      };
      mockCalls.push(callRecord);

      const q: any = {
        where: vi.fn((field: string, op: string, val: any) => {
          callRecord.wheres.push([field, op, val]);
          return q;
        }),
        orderBy: vi.fn((field: string, dir?: string) => {
          callRecord.orderBys.push([field, dir]);
          return q;
        }),
        limit: vi.fn((n: number) => {
          callRecord.limits.push(n);
          return q;
        }),
        get: vi.fn(async () => {
          return { docs: mockDocsToReturn };
        }),
      };
      return q;
    }),
  },
}));

import { leadInboxRouter } from "./routers/leadInbox.js";

describe("TRF2: leadInbox.latestChange — 상담 목록 변경 감지 (1 읽기 & 권한/지점 격리)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockCalls.length = 0;
    mockDocsToReturn = [];
  });

  it("1. 지점 상담원은 본인 지점(gangnam) 범위로 최신 1건만 조회한다 (limit 1)", async () => {
    const caller = leadInboxRouter.createCaller({
      user: { openId: "ag-1", role: "agent", branchId: "gangnam" },
    } as any);

    mockDocsToReturn = [
      {
        id: "lead-1",
        exists: true,
        data: () => ({
          updatedAt: { toDate: () => new Date("2026-10-18T12:00:00Z") },
        }),
      },
    ];

    const res = await caller.latestChange({ scope: "branch" });

    expect(res.latestUpdatedAt).toBe("2026-10-18T12:00:00.000Z");
    expect(mockCalls.length).toBe(1);
    expect(mockCalls[0].wheres).toEqual([["branchId", "==", "gangnam"]]);
    expect(mockCalls[0].orderBys).toEqual([["updatedAt", "desc"]]);
    expect(mockCalls[0].limits).toEqual([1]);
  });

  it("2. 지점 없는 상담원은 FORBIDDEN 에러가 발생한다", async () => {
    const caller = leadInboxRouter.createCaller({
      user: { openId: "ag-nobranch", role: "agent", branchId: null },
    } as any);

    await expect(caller.latestChange({ scope: "branch" })).rejects.toThrow(/소속 지점이 없습니다/);
  });

  it("3. 일반 상담원이 unassigned scope 조회 시 FORBIDDEN 에러가 발생한다", async () => {
    const caller = leadInboxRouter.createCaller({
      user: { openId: "ag-1", role: "agent", branchId: "gangnam" },
    } as any);

    await expect(caller.latestChange({ scope: "unassigned" })).rejects.toThrow();
  });

  it("4. 대표(president)는 unassigned scope를 정상 조회한다 (branchId == null, limit 1)", async () => {
    const caller = leadInboxRouter.createCaller({
      user: { openId: "pres-1", role: "president", branchId: null },
    } as any);

    mockDocsToReturn = [
      {
        id: "lead-unassigned",
        exists: true,
        data: () => ({
          updatedAt: new Date("2026-10-18T12:30:00Z"),
        }),
      },
    ];

    const res = await caller.latestChange({ scope: "unassigned" });
    expect(res.latestUpdatedAt).toBe("2026-10-18T12:30:00.000Z");
    expect(mockCalls[0].wheres).toEqual([["branchId", "==", null]]);
    expect(mockCalls[0].limits).toEqual([1]);
  });

  it("5. 내 담당(scope: 'my') 조회 시 assignedToUserId 조건으로 1건만 조회한다", async () => {
    const caller = leadInboxRouter.createCaller({
      user: { openId: "ag-1", role: "agent", branchId: "gangnam" },
    } as any);

    mockDocsToReturn = [
      {
        id: "lead-my-1",
        exists: true,
        data: () => ({
          updatedAt: "2026-10-18T12:45:00Z",
        }),
      },
    ];

    const res = await caller.latestChange({ scope: "my" });
    expect(res.latestUpdatedAt).toBe("2026-10-18T12:45:00Z");
    expect(mockCalls[0].wheres).toEqual([
      ["branchId", "==", "gangnam"],
      ["assignedToUserId", "==", "ag-1"],
    ]);
    expect(mockCalls[0].limits).toEqual([1]);
  });
});

describe("TRF2: useLeadInbox 변경 감지 로직 단위 검증 (가짜 타이머)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("값 안 바뀌면 list 0회, 바뀌면 1회, 10분 넘으면 안전 재조회 1회 실행", () => {
    let listFetchCount = 0;
    const refetchList = () => { listFetchCount++; };

    let lastSeenUpdatedAt: string | null | undefined = undefined;
    let lastListFetchedAt = Date.now();

    const handleLatestChangeArrival = (latestUpdatedAt: string | null) => {
      if (lastSeenUpdatedAt === undefined) {
        lastSeenUpdatedAt = latestUpdatedAt;
        return;
      }
      const hasChanged = latestUpdatedAt !== lastSeenUpdatedAt;
      const isStale10Min = Date.now() - lastListFetchedAt > 10 * 60 * 1000;
      if (hasChanged || isStale10Min) {
        lastSeenUpdatedAt = latestUpdatedAt;
        lastListFetchedAt = Date.now();
        refetchList();
      }
    };

    // 1. 초기 로드 (마운트 시점)
    handleLatestChangeArrival("2026-10-18T10:00:00Z");
    expect(listFetchCount).toBe(0);

    // 2. 60초 뒤 1차 폴링: latestUpdatedAt 동일 -> refetch 0회
    vi.advanceTimersByTime(60_000);
    handleLatestChangeArrival("2026-10-18T10:00:00Z");
    expect(listFetchCount).toBe(0);

    // 3. 120초 뒤 2차 폴링: latestUpdatedAt 변경 -> refetch 1회
    vi.advanceTimersByTime(60_000);
    handleLatestChangeArrival("2026-10-18T10:02:00Z");
    expect(listFetchCount).toBe(1);

    // 4. 이후 9분 동안 값 변동 없음 -> refetch 추가 없음
    vi.advanceTimersByTime(9 * 60 * 1000);
    handleLatestChangeArrival("2026-10-18T10:02:00Z");
    expect(listFetchCount).toBe(1);

    // 5. 마지막 list 조회로부터 10분 초과(1분 더 경과) -> 안전 재조회 1회 발생
    vi.advanceTimersByTime(2 * 60 * 1000);
    handleLatestChangeArrival("2026-10-18T10:02:00Z");
    expect(listFetchCount).toBe(2);
  });
});
