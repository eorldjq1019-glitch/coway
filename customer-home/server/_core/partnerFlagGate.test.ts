import { describe, it, expect, vi, beforeEach } from "vitest";

const { state, listSpy } = vi.hoisted(() => {
  const state = { flags: [] as { key: string; isEnabled: boolean; disabledMessage?: string }[], state: "fresh" as "fresh" | "stale" | "failed" };
  return { state, listSpy: vi.fn(async () => ({ flags: state.flags, state: state.state })) };
});
vi.mock("../db/featureFlags.js", async (orig) => ({ ...(await orig<Record<string, unknown>>()), listFeatureFlagsWithState: listSpy }));

import { appRouter } from "../routers.js";
import { PARTNER_FLAG_PROCEDURES, PARTNER_FLAG_EXEMPT, PARTNER_FLAG_ROUTERS, enforcePartnerFlag, PARTNER_FLAG_TIMEOUT_MS } from "./partnerFlagGate.js";

beforeEach(() => { listSpy.mockClear(); state.flags = []; state.state = "fresh"; });

describe("FLAGGATE1 partnerFlagGate", () => {
  it("1. 막을 경로·예외 경로가 모두 appRouter 에 실제로 있다", () => {
    const procs = (appRouter as any)._def.procedures;
    const missing = [...PARTNER_FLAG_PROCEDURES, ...PARTNER_FLAG_EXEMPT].filter((p) => !procs[p]);
    expect(missing).toEqual([]);
  });
  it("2. 파트너 라우터의 모든 프로시저는 막을 경로나 예외 중 정확히 한 곳에 있다(새 프로시저 드리프트 방지)", () => {
    const procs = Object.keys((appRouter as any)._def.procedures);
    const under = procs.filter((p) => PARTNER_FLAG_ROUTERS.some((r) => p.startsWith(r + ".")));
    const unclassified = under.filter((p) => !PARTNER_FLAG_PROCEDURES.has(p) && !PARTNER_FLAG_EXEMPT.includes(p));
    const both = PARTNER_FLAG_EXEMPT.filter((p) => PARTNER_FLAG_PROCEDURES.has(p));
    expect(unclassified).toEqual([]);
    expect(both).toEqual([]);
  });
  it("3. partner_recruiting 꺼짐 → 막을 경로는 FORBIDDEN", async () => {
    state.flags = [{ key: "partner_recruiting", isEnabled: false }];
    await expect(enforcePartnerFlag("partnerAdmin.leads")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(enforcePartnerFlag("partnerSettlement.listForMonth")).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(enforcePartnerFlag("promoLink.create")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
  it("4. partner_recruiting 꺼짐이어도 공용·포털 경로는 통과하고 스위치를 읽지도 않는다", async () => {
    state.flags = [{ key: "partner_recruiting", isEnabled: false }];
    for (const p of ["partnerAdmin.searchPartners", "partnerAdmin.settings", "partnerAdmin.saveCommission", "reward.approve", "reward.getForLead", "partnerPortal.summary", "leadInbox.list"]) {
      await expect(enforcePartnerFlag(p)).resolves.toBeUndefined();
    }
    expect(listSpy).not.toHaveBeenCalled();
  });
  it("5. partner_recruiting 켜짐 → 통과", async () => {
    state.flags = [{ key: "partner_recruiting", isEnabled: true }];
    await expect(enforcePartnerFlag("partnerAdmin.leads")).resolves.toBeUndefined();
  });
  it("6. 스위치 조회 실패(state failed) → 통과(Fail-Open)", async () => {
    state.state = "failed";
    await expect(enforcePartnerFlag("partnerAdmin.leads")).resolves.toBeUndefined();
  });
  it("7. 꺼짐 문구는 disabledMessage 가 아니라 관리자용 고정 문구", async () => {
    state.flags = [{ key: "partner_recruiting", isEnabled: false, disabledMessage: "신규 파트너스 모집이 일시 마감되었습니다." }];
    await expect(enforcePartnerFlag("partnerAdmin.leads")).rejects.toMatchObject({ message: "개발자 화면에서 꺼진 기능입니다(파트너 모집). 켜려면 개발자에게 요청하세요." });
  });
  it("8. 스위치 조회가 1초 안에 안 오면 통과(Fail-Open, maintenanceGate 와 같은 상한)", async () => {
    vi.useFakeTimers();
    try {
      state.flags = [{ key: "partner_recruiting", isEnabled: false }];
      listSpy.mockImplementationOnce(() => new Promise(() => {}));
      const p = enforcePartnerFlag("partnerAdmin.leads");
      await vi.advanceTimersByTimeAsync(PARTNER_FLAG_TIMEOUT_MS);
      await expect(p).resolves.toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });
});
