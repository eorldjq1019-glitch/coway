import { describe, it, expect, vi, beforeEach } from "vitest";

const mockConfigDoc = new Map<string, any>();

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "systemConfigs") {
        return {
          doc: vi.fn((docId: string) => ({
            get: vi.fn(async () => ({
              exists: mockConfigDoc.has(docId),
              data: () => mockConfigDoc.get(docId),
            })),
            set: vi.fn(async (data: any) => {
              mockConfigDoc.set(docId, data);
            }),
          })),
        };
      }
      return {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })), set: vi.fn() })),
      };
    }),
  },
}));

import {
  getKstNextResetDays,
  getScaleThresholds,
  DEFAULT_SCALE_THRESHOLDS,
} from "./db/scaleThresholds.js";

describe("Scale Thresholds Reset & Config Engine", () => {
  beforeEach(() => {
    mockConfigDoc.clear();
    vi.clearAllMocks();
  });

  describe("초기화 D일 계산 (월말 경계 및 KST 기준)", () => {
    it("1. 9월 30일 23:59:59 KST (월말 경계): 다음 초기화까지 1일 반환", () => {
      const refDate = new Date("2026-09-30T23:59:59+09:00");
      const days = getKstNextResetDays(refDate);
      expect(days).toBe(1);
    });

    it("2. 9월 30일 00:00:00 KST: 다음 초기화까지 1일 반환", () => {
      const refDate = new Date("2026-09-30T00:00:00+09:00");
      const days = getKstNextResetDays(refDate);
      expect(days).toBe(1);
    });

    it("3. 9월 1일 00:00:01 KST: 다음 초기화까지 30일 반환", () => {
      const refDate = new Date("2026-09-01T00:00:01+09:00");
      const days = getKstNextResetDays(refDate);
      expect(days).toBe(30);
    });

    it("4. 12월 31일 23:59:59 KST (연말/연도 변경 경계): 다음 초기화까지 1일 반환", () => {
      const refDate = new Date("2026-12-31T23:59:59+09:00");
      const days = getKstNextResetDays(refDate);
      expect(days).toBe(1);
    });

    it("5. 윤년 2월 29일 23:59:59 KST: 다음 초기화까지 1일 반환", () => {
      const refDate = new Date("2024-02-29T23:59:59+09:00");
      const days = getKstNextResetDays(refDate);
      expect(days).toBe(1);
    });

    it("6. 평년 2월 28일 23:59:59 KST: 다음 초기화까지 1일 반환", () => {
      const refDate = new Date("2026-02-28T23:59:59+09:00");
      const days = getKstNextResetDays(refDate);
      expect(days).toBe(1);
    });
  });

  describe("getScaleThresholds (기본값 및 Firestore 설정 조회)", () => {
    it("1. Firestore 문서가 없을 때 코드 기본값 반환", async () => {
      const thresholds = await getScaleThresholds();
      expect(thresholds).toEqual(DEFAULT_SCALE_THRESHOLDS);
      expect(thresholds.errorsWarn).toBe(3000);
      expect(thresholds.errorsSentry).toBe(4500);
      expect(thresholds.visitorsWarn).toBe(8000);
      expect(thresholds.errorsMax).toBe(5000);
      expect(thresholds.visitorsMax).toBe(10000);
    });

    it("2. Firestore 문서가 존재할 때 커스텀 임계치 반환", async () => {
      mockConfigDoc.set("scaleThresholds", {
        errorsWarn: 2500,
        errorsSentry: 4000,
        visitorsWarn: 7000,
        errorsMax: 6000,
        visitorsMax: 12000,
      });

      const thresholds = await getScaleThresholds();
      expect(thresholds.errorsWarn).toBe(2500);
      expect(thresholds.errorsSentry).toBe(4000);
      expect(thresholds.visitorsWarn).toBe(7000);
      expect(thresholds.errorsMax).toBe(6000);
      expect(thresholds.visitorsMax).toBe(12000);
    });
  });
});
