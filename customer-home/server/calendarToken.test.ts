import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";

vi.mock("./db/admin.users.js", () => ({
  getUserByOpenId: vi.fn(async (openId: string) => {
    if (openId === "user-branch1") return { openId: "user-branch1", branchId: "branch-1", role: "agent" };
    if (openId === "user-branch2") return { openId: "user-branch2", branchId: "branch-2", role: "agent" };
    return null;
  }),
}));

vi.mock("./db/appointments.js", () => ({
  generateIcsFeed: vi.fn(async (agentId: string) => {
    if (agentId === "") return "BEGIN:VCALENDAR\nSUMMARY:ALL_EVENTS\nEND:VCALENDAR";
    return `BEGIN:VCALENDAR\nSUMMARY:SINGLE_AGENT_${agentId}\nEND:VCALENDAR`;
  }),
}));

vi.mock("./_core/env.js", () => ({
  ENV: {
    calendarFeedSecret: "test-secret-key-for-calendar-feed-123456",
  },
}));

import { issueCalendarTokenPolicy, calendarTokenInputSchema } from "./db/calendarTokenPolicy.js";

describe("calendarToken — 캘린더 토큰 정책 및 검증", () => {
  beforeEach(() => {});

  it("expiresInHours 상한 (721시간) 및 하한 (0시간) 검증 실패", () => {
    expect(() => calendarTokenInputSchema.parse({ assigneeId: "user-branch1", expiresInHours: 721 })).toThrow();
    expect(() => calendarTokenInputSchema.parse({ assigneeId: "user-branch1", expiresInHours: 0 })).toThrow();
    expect(calendarTokenInputSchema.parse({ assigneeId: "user-branch1", expiresInHours: 168 }).expiresInHours).toBe(168);
  });

  it("소속 지점이 없는 계정 (branchId 없음) 은 캘린더 링크 생성 거부 (FORBIDDEN)", async () => {
    const callerNoBranch = { role: "manager", branchId: null, openId: "mgr-no-branch" };
    await expect(issueCalendarTokenPolicy(callerNoBranch, { assigneeId: "user-branch1", expiresInHours: 168 })).rejects.toThrowError(
      expect.objectContaining({ code: "FORBIDDEN" })
    );
  });

  it("manager 의 'all' 요청은 거부 (FORBIDDEN)", async () => {
    const callerManager = { role: "manager", branchId: "branch-1", openId: "mgr-b1" };
    await expect(issueCalendarTokenPolicy(callerManager, { assigneeId: "all", expiresInHours: 168 })).rejects.toThrowError(
      expect.objectContaining({ code: "FORBIDDEN" })
    );
  });

  it("다른 지점 담당자 요청은 거부 (FORBIDDEN)", async () => {
    const callerManager = { role: "manager", branchId: "branch-1", openId: "mgr-b1" };
    await expect(issueCalendarTokenPolicy(callerManager, { assigneeId: "user-branch2", expiresInHours: 168 })).rejects.toThrowError(
      expect.objectContaining({ code: "FORBIDDEN" })
    );
  });

  it("없는 사용자 요청은 NOT_FOUND", async () => {
    const callerManager = { role: "manager", branchId: "branch-1", openId: "mgr-b1" };
    await expect(issueCalendarTokenPolicy(callerManager, { assigneeId: "user-nonexistent", expiresInHours: 168 })).rejects.toThrowError(
      expect.objectContaining({ code: "NOT_FOUND" })
    );
  });

  it("같은 지점 담당자 요청은 정상 통과", async () => {
    const callerManager = { role: "manager", branchId: "branch-1", openId: "mgr-b1" };
    const res = await issueCalendarTokenPolicy(callerManager, { assigneeId: "user-branch1", expiresInHours: 24 });
    expect(res).toHaveProperty("token");
    expect(res).toHaveProperty("url");
    expect(res.token.startsWith("user-branch1.")).toBe(true);
  });

  it("president 의 'all' 요청은 정상 통과", async () => {
    const callerPresident = { role: "president", branchId: null, openId: "pres-1" };
    const res = await issueCalendarTokenPolicy(callerPresident, { assigneeId: "all", expiresInHours: 168 });
    expect(res).toHaveProperty("token");
    expect(res.token.startsWith("all.")).toBe(true);
  });
});
