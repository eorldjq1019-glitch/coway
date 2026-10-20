import { describe, expect, it, vi, beforeEach } from "vitest";

const mockSpecialCodes = [
  { id: "VIP2026", data: () => ({ label: "VIP 임직원 특판", active: true }) },
  { id: "SPRING", data: () => ({ label: "봄맞이 할인", active: true }) },
];

let mockAnalyticsEvents: any[] = [];
let mockConsultations: any[] = [];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => {
      if (col === "specialCodes") {
        return {
          get: vi.fn().mockResolvedValue({ docs: mockSpecialCodes }),
        };
      }
      if (col === "analytics_events") {
        return {
          get: vi.fn().mockResolvedValue({
            docs: mockAnalyticsEvents.map((e, idx) => ({
              id: `ev-${idx}`,
              data: () => e,
            })),
          }),
        };
      }
      if (col === "consultationRequests") {
        return {
          get: vi.fn().mockResolvedValue({
            docs: mockConsultations.map((c, idx) => ({
              id: `lead-${idx}`,
              data: () => c,
            })),
          }),
        };
      }
      return {
        get: vi.fn().mockResolvedValue({ docs: [] }),
      };
    }),
  },
}));

import { getSpecialCodeStats } from "./db/specialCodeStats.js";
import { clearMemo } from "./db/readMemo.js";

describe("M20: 특판 코드 성과 집계 검증 (specialCodeStats.test.ts)", () => {
  beforeEach(() => {
    clearMemo();
    vi.clearAllMocks();
    mockAnalyticsEvents = [
      { name: "special_enter", properties: { code: "VIP2026" }, timestamp: "2026-03-01T10:00:00Z" },
      { name: "special_enter", properties: { code: "VIP2026" }, timestamp: "2026-03-02T10:00:00Z" },
      { name: "special_enter", properties: { code: "VIP2026" }, timestamp: "2026-03-05T10:00:00Z" },
      { name: "special_enter", properties: { code: "SPRING" }, timestamp: "2026-03-03T10:00:00Z" },
    ];

    mockConsultations = [
      { specialCode: "VIP2026", leadStage: "won", createdAt: "2026-03-02T11:00:00Z" },
      { specialCode: "VIP2026", leadStage: "consulting", createdAt: "2026-03-03T11:00:00Z" },
      { specialCode: "SPRING", leadStage: "consulting", createdAt: "2026-03-04T11:00:00Z" },
    ];
  });

  it("1. 코드별 집계: 유입수, 상담수, 계약수가 정상 집계된다", async () => {
    const stats = await getSpecialCodeStats();
    const vip = stats.find((s) => s.code === "VIP2026");
    expect(vip).toBeDefined();
    expect(vip?.inflowCount).toBe(3);
    expect(vip?.consultationCount).toBe(2);
    expect(vip?.contractCount).toBe(1);
    expect(vip?.consultationRate).toBe(66.7); // 2 / 3 * 100
    expect(vip?.contractRate).toBe(50); // 1 / 2 * 100

    const spring = stats.find((s) => s.code === "SPRING");
    expect(spring?.inflowCount).toBe(1);
    expect(spring?.consultationCount).toBe(1);
    expect(spring?.contractCount).toBe(0);
  });

  it("2. 기간 경계: 지정된 기간 밖의 유입 및 상담은 집계에서 제외된다", async () => {
    const from = new Date("2026-03-02T00:00:00Z");
    const to = new Date("2026-03-03T23:59:59Z");

    const stats = await getSpecialCodeStats(from, to);
    const vip = stats.find((s) => s.code === "VIP2026");
    expect(vip?.inflowCount).toBe(1);
    expect(vip?.consultationCount).toBe(2);
  });

  it("3. 데이터가 없는 특판 코드도 0건으로 정상 반환된다", async () => {
    mockAnalyticsEvents = [];
    mockConsultations = [];

    const stats = await getSpecialCodeStats();
    expect(stats.length).toBeGreaterThanOrEqual(2);
    const vip = stats.find((s) => s.code === "VIP2026");
    expect(vip?.inflowCount).toBe(0);
    expect(vip?.consultationCount).toBe(0);
    expect(vip?.contractCount).toBe(0);
    expect(vip?.consultationRate).toBe(0);
  });

  it("4. DEF1: props.code 로 저장된 이벤트도 정상 유입으로 집계된다", async () => {
    mockAnalyticsEvents = [
      { name: "special_enter", props: { code: "PROPS_CODE" }, timestamp: "2026-03-02T10:00:00Z" },
    ];
    mockConsultations = [];
    const stats = await getSpecialCodeStats();
    const item = stats.find((s) => s.code === "PROPS_CODE");
    expect(item).toBeDefined();
    expect(item?.inflowCount).toBe(1);
  });

  it("5. DEF1: contract-sent·install-scheduled·installed·submitted-to-hq 단계도 계약으로 센다", async () => {
    mockAnalyticsEvents = [];
    mockConsultations = [
      { specialCode: "VIP2026", leadStage: "contract-sent", createdAt: "2026-03-02T11:00:00Z" },
      { specialCode: "VIP2026", leadStage: "install-scheduled", createdAt: "2026-03-02T12:00:00Z" },
      { specialCode: "VIP2026", leadStage: "installed", createdAt: "2026-03-02T13:00:00Z" },
      { specialCode: "VIP2026", leadStage: "submitted-to-hq", createdAt: "2026-03-02T14:00:00Z" },
    ];
    const stats = await getSpecialCodeStats();
    const vip = stats.find((s) => s.code === "VIP2026");
    expect(vip?.consultationCount).toBe(4);
    expect(vip?.contractCount).toBe(4);
  });
});
