import { describe, expect, it } from "vitest";
import { ADMIN_BASE } from "../adminPath";
import { SCREEN_HELP } from "./screens";
import { getScreenHelp } from "./helpLogic";
import { NAV_GROUPS } from "../../components/admin/AdminNavAccordion";

describe("screensContent", () => {
  it("SCREEN_HELP 키가 정확히 25개이고 NAV_GROUPS 경로와 같다", () => {
    const screenKeys = Object.keys(SCREEN_HELP);
    expect(screenKeys).toHaveLength(25);
    expect(screenKeys).toContain("/role-permissions");

    const navRoutes = NAV_GROUPS.flatMap((group) =>
      group.items.map((item) =>
        item.href === ADMIN_BASE ? "/" : item.href.slice(ADMIN_BASE.length)
      )
    );
    expect([...navRoutes].sort()).toEqual([...screenKeys].sort());
  });

  it("모든 화면 항목의 tasks는 1개 이상이다", () => {
    for (const [route, screen] of Object.entries(SCREEN_HELP)) {
      expect(
        screen.tasks.length,
        `${route} 화면의 tasks는 1개 이상이어야 합니다`
      ).toBeGreaterThanOrEqual(1);
    }
  });

  it('/partner-hub tasks에 "운영 분석"과 "발송 준비 목록"이 포함된다', () => {
    const hub = SCREEN_HELP["/partner-hub"];
    expect(hub).toBeDefined();

    const taskTexts = hub.tasks.map((t) => t.text);
    expect(taskTexts.some((txt) => txt.includes("운영 분석"))).toBe(true);
    expect(taskTexts.some((txt) => txt.includes("발송 준비 목록"))).toBe(true);
  });

  it('/pricing-rules의 대표 전용 줄은 minRole이 "president"이다', () => {
    const pricing = SCREEN_HELP["/pricing-rules"];
    expect(pricing).toBeDefined();

    const presidentTasks = pricing.tasks.filter((t) => t.minRole === "president");
    expect(presidentTasks.length).toBeGreaterThanOrEqual(1);
  });

  it("getScreenHelp(ADMIN_BASE + '/inbox')가 내 상담 목록 도움말을 반환한다", () => {
    const inboxHelp = getScreenHelp(`${ADMIN_BASE}/inbox`);
    expect(inboxHelp).toBeDefined();
    expect(inboxHelp?.route).toBe("/inbox");
    expect(inboxHelp?.summary).toBe(SCREEN_HELP["/inbox"].summary);
  });

  it('/partner-hub 및 /insights의 역할별 minRole이 올바르게 설정되어 있다', () => {
    const hub = SCREEN_HELP["/partner-hub"];
    expect(hub).toBeDefined();

    const findTask = (prefix: string) => hub.tasks.find((t) => t.text.startsWith(prefix));
    expect(findTask("운영 분석")?.minRole).toBe("agent");
    expect(findTask("콘텐츠 스튜디오")?.minRole).toBe("agent");
    expect(findTask("추천 캠페인")?.minRole).toBe("agent");
    expect(findTask("발송 준비 목록")?.minRole).toBe("manager");

    const insights = SCREEN_HELP["/insights"];
    expect(insights).toBeDefined();
    expect(insights.tasks).toHaveLength(3);
    for (const task of insights.tasks) {
      expect(task.minRole).toBe("agent");
    }
  });
});
