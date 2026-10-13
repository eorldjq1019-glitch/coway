import { describe, it, expect, beforeEach, vi } from "vitest";
import { appRouter } from "./routers.js";
import { clearMemoryMfaStore } from "./db/userMfa.js";
import { resetRateLimitForTests } from "./rateLimit.js";
import { setMfaAuditLoggerForTests, setUserLookupForTests, resetUserLookupForTests, resetMfaAuditLoggerForTests } from "./routers/securityMfa.js";
import { bumpSessionVersion } from "./db/admin.users.js";

vi.mock("./db/admin.users.js", async (orig) => ({ ...(await orig<any>()), bumpSessionVersion: vi.fn(async () => {}) }));

const now = new Date();
const target = { id: "u_t", openId: "target-001", email: "t@coway.test", role: "manager" as const, createdAt: now, updatedAt: now, lastSignedIn: now };
const superAdmin = { id: "u_s", openId: "super-001", email: "s@coway.test", role: "super_admin" as const, mfaVerified: true, createdAt: now, updatedAt: now, lastSignedIn: now };
const agent = { id: "u_a", openId: "agt-001", email: "a@coway.test", role: "agent" as const, mfaVerified: true, createdAt: now, updatedAt: now, lastSignedIn: now };

function callerOf(user: any) {
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}`;
  return appRouter.createCaller({ user, req: { headers: { "x-test-enforce-mfa": "true", "x-forwarded-for": ip }, cookies: {} }, res: { cookie: () => {}, clearCookie: () => {} } } as any);
}

describe("OTP 초기화 시 기존 로그인 세션 끊기", () => {
  beforeEach(() => {
    clearMemoryMfaStore();
    resetRateLimitForTests();
    resetMfaAuditLoggerForTests();
    vi.mocked(bumpSessionVersion).mockClear();
    setMfaAuditLoggerForTests(async () => {});
    setUserLookupForTests(async (openId: string) => (openId === target.openId ? (target as any) : openId === superAdmin.openId ? (superAdmin as any) : openId === agent.openId ? (agent as any) : undefined));
  });

  it("disable 성공 → bumpSessionVersion 대상 openId 로 1회", async () => {
    const res = await callerOf(superAdmin).securityMfa.disable({ targetOpenId: target.openId, reason: "단말기 분실로 인한 리셋" });
    expect(res.success).toBe(true);
    expect(bumpSessionVersion).toHaveBeenCalledTimes(1);
    expect(bumpSessionVersion).toHaveBeenCalledWith(target.openId);
  });

  it("권한 없어 거부되면 bumpSessionVersion 0회", async () => {
    await expect(callerOf(agent).securityMfa.disable({ targetOpenId: target.openId, reason: "권한 없는 시도" })).rejects.toThrow();
    expect(bumpSessionVersion).not.toHaveBeenCalled();
    resetUserLookupForTests();
  });
});
