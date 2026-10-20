import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { firestore } from "./_core/firestore.js";
import {
  loadOpsDashboardData,
  _resetOpsDashboardCacheForTests,
} from "./db/opsDashboardLoad.js";
import {
  getConversionFunnelStats,
  _resetConversionFunnelCacheForTests,
} from "./db/catalogStats.js";
import { NOTIFICATION_LIMITS } from "./db/notifications.js";

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn(),
  },
}));

let consultGetCalls = 0;
let collectionSpy: any;

const docMock: any = {
  get: vi.fn(async () => ({ exists: true, id: "doc-1", data: () => ({}) })),
  set: vi.fn(async () => {}),
  update: vi.fn(async () => {}),
  delete: vi.fn(async () => {}),
};

const createMockQuery = () => {
  const q: any = {
    doc: vi.fn(() => docMock),
    where: vi.fn(() => q),
    orderBy: vi.fn(() => q),
    limit: vi.fn(() => q),
    count: vi.fn(() => ({
      get: vi.fn(async () => ({ data: () => ({ count: 10 }) })),
    })),
    get: vi.fn(async () => {
      consultGetCalls += 1;
      return {
        docs: [
          {
            id: "lead-1",
            data: () => ({
              leadStage: "new",
              createdAt: new Date(),
              planJson: { productIds: ["prod-1"] },
            }),
          },
        ],
      };
    }),
  };
  return q;
};

describe("READ1: 서버 읽기 줄이기 캐시 및 알림 limit 검증 (read1.cache.test)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    consultGetCalls = 0;
    _resetOpsDashboardCacheForTests();
    _resetConversionFunnelCacheForTests();

    collectionSpy = vi.spyOn(firestore, "collection").mockImplementation((name: string): any => {
      if (name === "consultationRequests") return createMockQuery();
      if (name === "users") {
        return {
          where: vi.fn().mockReturnThis(),
          get: vi.fn(async () => ({ docs: [] })),
        };
      }
      if (name === "products") {
        return {
          where: vi.fn().mockReturnThis(),
          get: vi.fn(async () => ({ docs: [] })),
        };
      }
      if (name === "markerClickEvents") return createMockQuery();
      if (name === "sharedRentalPlans") {
        return {
          where: vi.fn().mockReturnThis(),
          count: vi.fn(() => ({
            get: vi.fn(async () => ({ data: () => ({ count: 5 }) })),
          })),
        };
      }
      if (name === "analytics_events") {
        return {
          where: vi.fn().mockReturnThis(),
          limit: vi.fn().mockReturnThis(),
          get: vi.fn(async () => ({ docs: [] })),
        };
      }
      return createMockQuery();
    });
  });

  afterEach(() => {
    collectionSpy?.mockRestore();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe("1. /insights opsDashboardLoad — 5분 메모리 캐시", () => {
    it("같은 (기간·지점) 입력은 5분 내 2회 호출 시 Firestore get 1회만 실행하고, 5분 뒤 2회째 실행하며, 다른 입력은 따로 조회한다", async () => {
      const params1 = {
        branchId: "gangnam",
        fromStr: "2026-10-01",
        toStr: "2026-10-15",
        loadAnalytics: false,
      };

      // 1회 호출: 캐시 미스 -> Firestore get 실행
      await loadOpsDashboardData(params1);
      expect(consultGetCalls).toBe(1);

      // 5분 안 (예: 2분 경과) 같은 입력으로 2회 호출: 캐시 히트 -> Firestore get 증가 없음 (1회 유지)
      vi.advanceTimersByTime(2 * 60 * 1000);
      await loadOpsDashboardData(params1);
      expect(consultGetCalls).toBe(1);

      // 다른 입력 (지점 다름): 별도 캐시 키 -> Firestore get 새로 실행 (2회로 증가)
      const paramsDiff = {
        ...params1,
        branchId: "seocho",
      };
      await loadOpsDashboardData(paramsDiff);
      expect(consultGetCalls).toBe(2);

      // 5분 초과 (추가 4분 경과, 총 6분 경과) -> params1 캐시 만료 후 재조회 시 Firestore get 2회째 실행 (총 3회)
      vi.advanceTimersByTime(4 * 60 * 1000);
      await loadOpsDashboardData(params1);
      expect(consultGetCalls).toBe(3);
    });
  });

  describe("2. /growth catalogStats — conversionFunnel 5분 메모리 캐시", () => {
    it("같은 기간 입력은 5분 내 2회 호출 시 Firestore get 1회만 실행하고, 5분 뒤 2회째 실행하며, 다른 기간은 따로 조회한다", async () => {
      consultGetCalls = 0;

      // 1회 호출: 'week'
      await getConversionFunnelStats("week");
      expect(consultGetCalls).toBe(1);

      // 5분 안 (예: 3분 경과) 같은 'week' 2회 호출 -> 캐시 히트 (Firestore get 1회 유지)
      vi.advanceTimersByTime(3 * 60 * 1000);
      await getConversionFunnelStats("week");
      expect(consultGetCalls).toBe(1);

      // 다른 입력 ('month') -> 별도 캐시 키이므로 Firestore 새로 조회 (총 2회)
      await getConversionFunnelStats("month");
      expect(consultGetCalls).toBe(2);

      // 5분 초과 (추가 3분 경과, 총 6분 경과) -> 'week' 캐시 만료로 Firestore 재조회 (총 3회)
      vi.advanceTimersByTime(3 * 60 * 1000);
      await getConversionFunnelStats("week");
      expect(consultGetCalls).toBe(3);
    });
  });

  describe("3. 알림 limit 값 단언 (notifications.ts)", () => {
    it("알림 쿼리 limit이 개인 30, 방송 30, 대표 50으로 설정되어 있다", () => {
      expect(NOTIFICATION_LIMITS.PERSONAL).toBe(30);
      expect(NOTIFICATION_LIMITS.BROADCAST).toBe(30);
      expect(NOTIFICATION_LIMITS.SUPER).toBe(50);
    });
  });
});
