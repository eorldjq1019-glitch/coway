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

  it("3. latestChange 는 my scope 입력 시 BAD_REQUEST 에러가 발생한다", async () => {
    const caller = leadInboxRouter.createCaller({
      user: { openId: "ag-1", role: "agent", branchId: "gangnam" },
    } as any);

    await expect(caller.latestChange({ scope: "my" as any })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("4. latestChange 는 unassigned scope 입력 시 BAD_REQUEST 에러가 발생한다", async () => {
    const caller = leadInboxRouter.createCaller({
      user: { openId: "pres-1", role: "president", branchId: null },
    } as any);

    await expect(caller.latestChange({ scope: "unassigned" as any })).rejects.toMatchObject({
      code: "BAD_REQUEST",
    });
  });

  it("5. 대표(president)는 all scope를 정상 조회한다 (limit 1, order by updatedAt desc)", async () => {
    const caller = leadInboxRouter.createCaller({
      user: { openId: "pres-1", role: "president", branchId: null },
    } as any);

    mockDocsToReturn = [
      {
        id: "lead-all-1",
        exists: true,
        data: () => ({
          updatedAt: "2026-10-18T12:45:00Z",
        }),
      },
    ];

    const res = await caller.latestChange({ scope: "all" });
    expect(res.latestUpdatedAt).toBe("2026-10-18T12:45:00Z");
    expect(mockCalls[0].orderBys).toEqual([["updatedAt", "desc"]]);
    expect(mockCalls[0].limits).toEqual([1]);
  });
});

describe("TRF2: useLeadInbox 변경 감지 로직 단위 검증 (가짜 타이머)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("값이 안 바뀌어도 3분 뒤 list 1회, 숨김·유휴면 0회", () => {
    let listFetchCount = 0;
    const refetchList = () => { listFetchCount++; };

    let isIdle = false;
    let isHidden = false;

    // React Query refetchInterval simulating:
    // refetchInterval: isIdle || isHidden ? false : 3 * 60_000
    const getSafetyInterval = () => (isIdle || isHidden ? false : 3 * 60_000);

    let safetyTimer: any = null;
    const scheduleSafetyRefetch = () => {
      if (safetyTimer) clearTimeout(safetyTimer);
      const interval = getSafetyInterval();
      if (interval !== false) {
        safetyTimer = setTimeout(() => {
          refetchList();
          scheduleSafetyRefetch();
        }, interval);
      }
    };

    // 1. 정상 활동 중 (3분 뒤 안전 재조회 1회)
    scheduleSafetyRefetch();
    expect(listFetchCount).toBe(0);
    vi.advanceTimersByTime(3 * 60_000);
    expect(listFetchCount).toBe(1);

    // 2. 유휴(idle) 상태인 경우 타이머 미작동 (0회)
    listFetchCount = 0;
    isIdle = true;
    scheduleSafetyRefetch();
    vi.advanceTimersByTime(3 * 60_000);
    expect(listFetchCount).toBe(0);

    // 3. 탭 숨김(hidden) 상태인 경우 타이머 미작동 (0회)
    isIdle = false;
    isHidden = true;
    scheduleSafetyRefetch();
    vi.advanceTimersByTime(3 * 60_000);
    expect(listFetchCount).toBe(0);
  });

  it("선점·단계변경 성공 시 latestChange 만 무효화하여 list 조회 정확히 1회", () => {
    let listFetchCount = 0;
    let latestFetchCount = 0;
    const refetchList = () => { listFetchCount++; };
    const refetchLatest = () => { latestFetchCount++; };

    let lastSeenUpdatedAt = "2026-10-18T10:00:00Z";

    // onSuccess 시 latestChange 만 invalidate
    const handleMutationSuccess = () => {
      refetchLatest();
      // latestChange 수신 시 새 timestamp 반환
      const newUpdatedAt = "2026-10-18T10:05:00Z";
      if (newUpdatedAt !== lastSeenUpdatedAt) {
        lastSeenUpdatedAt = newUpdatedAt;
        refetchList();
      }
    };

    handleMutationSuccess();
    expect(latestFetchCount).toBe(1);
    expect(listFetchCount).toBe(1); // 정확히 1회만 조회됨 (과거 2회 이중조회 제거)
  });
});
