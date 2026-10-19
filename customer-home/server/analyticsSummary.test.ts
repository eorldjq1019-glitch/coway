import { describe, expect, it, vi } from "vitest";
import { computeAnalyticsSummary, loadAnalyticsSummary } from "./db/analyticsSummary.js";

vi.mock("./_core/firestore.js", () => ({ firestore: {} }));
vi.mock("./_core/env.js", () => ({
  ENV: { supabaseUrl: "", supabaseServiceRoleKey: "" },
}));

const mockEventsMeta = vi.fn();
vi.mock("./db/analyticsEvents.js", () => ({
  getAnalyticsEventsWithMeta: (params: any) => mockEventsMeta(params),
}));

describe("analyticsSummary 추출 모듈 검증", () => {
  it("동일 이벤트 픽스처로 computeAnalyticsSummary 결과 검증 (쇼룸 단계 제외)", () => {
    const baseTs = new Date("2026-10-15T09:00:00+09:00").getTime();
    const events = [
      { sid: "sid_1", ts: baseTs, type: "page_view", name: "home", ua_class: "desktop", props: { utm_source: "naver" } },
      { sid: "sid_1", ts: baseTs + 1000, type: "scene_view", name: "living", ua_class: "desktop", props: { scene: "living", dwellMs: 5000 } },
      { sid: "sid_1", ts: baseTs + 2000, type: "step", name: "product_sheet", ua_class: "desktop", props: {} },
      { sid: "sid_1", ts: baseTs + 3000, type: "step", name: "consult_open", ua_class: "desktop", props: {} },
      { sid: "sid_1", ts: baseTs + 4000, type: "step", name: "consult_submit", ua_class: "desktop", props: {} },
      { sid: "sid_2", ts: baseTs, type: "page_view", name: "home", ua_class: "mobile", props: { referrer: "https://coway.com" } },
    ];

    const customerSummary = computeAnalyticsSummary(events, "customer");
    expect(customerSummary.totalEvents).toBe(6);
    expect(customerSummary.uniqueVisitors).toBe(2);
    expect(customerSummary.sources.utm).toBe(1);
    expect(customerSummary.sources.referral).toBe(1);
    expect(customerSummary.devices.desktop).toBe(5);
    expect(customerSummary.devices.mobile).toBe(1);

    // 고객 퍼널에서 showroom 이 없고 4단계인지 검증
    const customerFunnelStages = customerSummary.funnel.map((f) => f.stage);
    expect(customerFunnelStages).toEqual(["page_view", "product_sheet", "consult_open", "consult_submit"]);
    expect(customerFunnelStages).not.toContain("showroom");

    const partnersSummary = computeAnalyticsSummary(events, "partners");
    expect(partnersSummary.funnel.map((f) => f.stage)).toEqual(["page_view", "apply_start", "apply_submit"]);
  });

  it("loadAnalyticsSummary: 상한 초과 시 truncated 플래그 전달", async () => {
    mockEventsMeta.mockResolvedValueOnce({
      events: [{ sid: "sid_1", ts: Date.now(), type: "page_view", name: "home", props: {} }],
      truncated: true,
    });

    const res = await loadAnalyticsSummary({ app: "customer", fromTs: 1000, toTs: 2000 });
    expect(res.truncated).toBe(true);
    expect(res.uniqueVisitors).toBe(1);
  });
});
