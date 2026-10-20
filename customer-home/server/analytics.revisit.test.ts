import { describe, expect, it, vi } from "vitest";

const events: Array<{ sid: string; ts: number; type: string; name: string }> = [];

vi.mock("./_core/trpc.js", async () => {
  const { initTRPC } = await import("@trpc/server");
  const t = initTRPC.create();
  return { router: t.router, managerProcedure: t.procedure, presidentProcedure: t.procedure };
});
vi.mock("./db/analyticsEvents.js", () => ({
  getAnalyticsEvents: async () => events,
  getAnalyticsEventsWithMeta: async () => ({ events, truncated: false }),
}));

import { analyticsRouter } from "./routers/analytics.js";

const DAY = 86_400_000;
const T0 = Date.UTC(2026, 0, 10, 3);
const ev = (sid: string, ts: number) => ({ sid, ts, type: "page_view", name: "home" });


describe("재방문율 = 서로 다른 날짜 2개 이상 방문", () => {
  it("같은 sid 가 같은 날 이벤트 5개 → 0", async () => {
    events.length = 0;
    events.push(...[0, 1, 2, 3, 4].map((i) => ev("a", T0 + i * 1000)));
    const res = await analyticsRouter.createCaller({} as never).summary({ app: "customer", from: 1, to: 2 });
    expect(res.revisitRate).toBe(0);
  });

  it("한 sid 이틀 방문 + 다른 sid 하루 → 50", async () => {
    events.length = 0;
    events.push(ev("a", T0), ev("a", T0 + DAY), ev("b", T0));
    const res = await analyticsRouter.createCaller({} as never).summary({ app: "customer", from: 3, to: 4 });
    expect(res.revisitRate).toBe(50);
  });
});
