import { describe, expect, it, vi, beforeEach } from "vitest";
import { AnalyticsBatchSchema, hasPiiKeys } from "../shared/analytics.js";

// Mock firestore
const mockBatchSet = vi.fn();
const mockBatchCommit = vi.fn().mockResolvedValue(undefined);
const mockCollection = vi.fn().mockReturnValue({
  doc: () => ({}),
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    batch: () => ({
      set: mockBatchSet,
      commit: mockBatchCommit,
    }),
    collection: (name: string) => mockCollection(name),
  },
}));

vi.mock("./_core/env.js", () => ({
  ENV: {
    SUPABASE_URL: "",
    SUPABASE_SERVICE_ROLE_KEY: "",
  },
  getProcessEnv: () => ({ NODE_ENV: "test" } as NodeJS.ProcessEnv),
  isTest: () => true,
}));

import { saveAnalyticsBatch } from "./db/analyticsEvents.js";
import { classifyUserAgent, hashIp } from "./_core/track.js";

describe("M3: Visitor Analytics & Tracking Core Tests", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("1. 건수 제한(최대 50건) 및 페이로드 스키마 검증", () => {
    const validBatch = {
      app: "customer" as const,
      sid: "sid_test_valid_session_123",
      events: [
        { type: "page_view" as const, name: "home", ts: Date.now(), props: { utm_source: "google" } },
      ],
    };
    const validRes = AnalyticsBatchSchema.safeParse(validBatch);
    expect(validRes.success).toBe(true);

    // 51건 초과 시 검증 실패 확인
    const overFifty = Array.from({ length: 51 }).map((_, i) => ({
      type: "step" as const,
      name: `step_${i}`,
      ts: Date.now(),
      props: {},
    }));
    const invalidBatch = {
      app: "customer" as const,
      sid: "sid_test_valid_session_123",
      events: overFifty,
    };
    const invalidRes = AnalyticsBatchSchema.safeParse(invalidBatch);
    expect(invalidRes.success).toBe(false);
  });

  it("2. 개인정보 필드(phone, email, name, ssn 등) 포함 시 거부 검증", () => {
    // PII 포함 케이스
    expect(hasPiiKeys({ phone: "010-1234-5678" })).toBe(true);
    expect(hasPiiKeys({ customerEmail: "lead@example.com" })).toBe(true);
    expect(hasPiiKeys({ nested: { customerName: "홍길동" } })).toBe(true);
    expect(hasPiiKeys({ ssnNumber: "900101-1234567" })).toBe(true);

    // 비-PII 안전 케이스
    expect(hasPiiKeys({ scene: "kitchen", dwellMs: 4500, lang: "ko" })).toBe(false);
    expect(hasPiiKeys({ utm_campaign: "summer_rental", device: "mobile" })).toBe(false);
  });

  it("3. IP 해싱 및 UA 분류(익명성 보장) 검증", () => {
    const ip1 = hashIp("192.168.1.100");
    const ip2 = hashIp("192.168.1.100");
    const ip3 = hashIp("10.0.0.1");

    expect(ip1).toBe(ip2);
    expect(ip1).not.toBe(ip3);
    expect(ip1.length).toBe(64); // SHA-256 hex length

    expect(classifyUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)")).toBe("mobile");
    expect(classifyUserAgent("Googlebot/2.1 (+http://www.google.com/bot.html)")).toBe("bot");
    expect(classifyUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64)")).toBe("desktop");
  });

  it("4. Supabase 미설정 시 Firestore 폴백 배치 저장 검증", async () => {
    const batch = {
      app: "customer" as const,
      sid: "sid_fallback_test_001",
      events: [
        { type: "page_view" as const, name: "home", ts: Date.now(), props: {} },
        { type: "step" as const, name: "consult_open", ts: Date.now() + 1000, props: {} },
      ],
    };

    const res = await saveAnalyticsBatch(batch, {
      ipHash: "testhash",
      uaClass: "mobile",
    });

    expect(res.storage).toBe("firestore");
    expect(res.count).toBe(2);
    expect(mockBatchSet).toHaveBeenCalledTimes(2);
    expect(mockBatchCommit).toHaveBeenCalledTimes(1);
  });

  it("5. 퍼널 집계 산식 및 고유 세션 도달율 검증", () => {
    // 3명의 사용자 세션 시뮬레이션
    const events = [
      { sid: "sid_A", name: "page_view" },
      { sid: "sid_A", name: "showroom" },
      { sid: "sid_A", name: "consult_open" },
      { sid: "sid_A", name: "consult_submit" },
      { sid: "sid_B", name: "page_view" },
      { sid: "sid_B", name: "showroom" },
      { sid: "sid_C", name: "page_view" },
    ];

    const stepCounts: Record<string, Set<string>> = {
      page_view: new Set(),
      showroom: new Set(),
      consult_open: new Set(),
      consult_submit: new Set(),
    };

    for (const e of events) {
      stepCounts[e.name]?.add(e.sid);
    }

    const baseCount = stepCounts["page_view"].size; // 3명
    expect(baseCount).toBe(3);
    expect(stepCounts["showroom"].size).toBe(2);
    expect(stepCounts["consult_submit"].size).toBe(1);

    const submitRate = Math.round((stepCounts["consult_submit"].size / baseCount) * 100);
    expect(submitRate).toBe(33); // 1 / 3 = 33%
  });
});
