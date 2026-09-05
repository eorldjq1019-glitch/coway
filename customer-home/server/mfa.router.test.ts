import { describe, it, expect, beforeEach } from "vitest";
import { generateSecret, generateSync } from "otplib";
import { appRouter } from "./routers.js";
import { clearMemoryMfaStore, getUserMfa } from "./db/userMfa.js";
import { setMemoryLimit } from "./rateLimit.js";

describe("Security MFA Router (M47b)", () => {
  beforeEach(() => {
    clearMemoryMfaStore();
  });

  function makeManager(suffix: string) {
    return {
      id: `u_mgr_${suffix}`,
      openId: `mgr_${suffix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      email: `mgr_${suffix}@coway.test`,
      role: "manager" as const,
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    };
  }

  const agentUser = {
    id: "u_agt1",
    openId: "agt-001",
    email: "agent@coway.test",
    role: "agent" as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const superAdminUser = {
    id: "u_super1",
    openId: "super-001",
    email: "super@coway.test",
    role: "super_admin" as const,
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  function createCaller(user: any, headers: Record<string, string> = {}) {
    return appRouter.createCaller({
      user,
      req: {
        headers: { "x-test-enforce-mfa": "true", ...headers },
        cookies: {},
      },
      res: {
        cookie: () => {},
        clearCookie: () => {},
      },
    } as any);
  }

  it("(1) agent 역할은 securityMfa.enroll.start 호출 시 접근 거부(FORBIDDEN)된다", async () => {
    const caller = createCaller(agentUser);
    await expect(caller.securityMfa.enroll.start()).rejects.toThrow(/관리자만 MFA를 등록할 수 있습니다/);
  });

  it("(2) enroll.start 성공 시 secret, otpauthUrl, 8개 backupCodes를 반환하며 DB에 평문 시크릿이 저장되지 않는다", async () => {
    const manager = makeManager("t2");
    const caller = createCaller(manager);
    const startRes = await caller.securityMfa.enroll.start();

    expect(startRes.secret).toBeDefined();
    expect(startRes.otpauthUrl).toContain("otpauth://totp");
    expect(startRes.backupCodes).toHaveLength(8);

    // Verify DB record: secretEnc should exist, no plaintext secret field
    const dbRecord = await getUserMfa(manager.openId);
    expect(dbRecord).not.toBeNull();
    expect((dbRecord as any).secret).toBeUndefined();
    expect(dbRecord!.secretEnc.cipherText).toBeDefined();
    expect(dbRecord!.secretEnc.iv).toBeDefined();
    expect(dbRecord!.enabled).toBe(false);
  });

  it("(3) enroll.confirm 시 잘못된 코드는 실패하고, 올바른 TOTP 토큰으로 활성화된다", async () => {
    const manager = makeManager("t3");
    const caller = createCaller(manager);
    const startRes = await caller.securityMfa.enroll.start();

    // 잘못된 코드
    await expect(
      caller.securityMfa.enroll.confirm({ token: "000000" })
    ).rejects.toThrow(/인증번호가 일치하지 않습니다/);

    // 올바른 코드
    const validToken = generateSync({ secret: startRes.secret });
    const confirmRes = await caller.securityMfa.enroll.confirm({ token: validToken });
    expect(confirmRes.success).toBe(true);

    const dbRecord = await getUserMfa(manager.openId);
    expect(dbRecord!.enabled).toBe(true);
    expect(dbRecord!.verifiedAt).toBeDefined();
  });

  it("(4) challenge.verify: TOTP 및 백업코드로 검증 가능하며, 사용된 백업코드는 1회성으로 소진된다", async () => {
    const manager = makeManager("t4");
    const caller = createCaller(manager);
    const startRes = await caller.securityMfa.enroll.start();
    const validToken = generateSync({ secret: startRes.secret });
    await caller.securityMfa.enroll.confirm({ token: validToken });

    // 1) TOTP 정상 통과
    const challengeRes = await caller.securityMfa.challenge.verify({ token: validToken });
    expect(challengeRes.success).toBe(true);

    // 2) 백업코드 첫 1회 사용 성공
    const backupCode = startRes.backupCodes[0]!;
    const backupRes = await caller.securityMfa.challenge.verify({ token: backupCode });
    expect(backupRes.success).toBe(true);

    // 3) 동일 백업코드 2회째 재사용 시 실패 (1회성 소진)
    await expect(
      caller.securityMfa.challenge.verify({ token: backupCode })
    ).rejects.toThrow(/인증번호 또는 백업 코드가 일치하지 않습니다/);
  });

  it("(5) 레이트리밋: 5회 초과 시도 시 차단된다", async () => {
    const manager = makeManager("t5");
    const caller = createCaller(manager);
    await caller.securityMfa.enroll.start();

    // Consume remaining 4 calls
    for (let i = 0; i < 4; i++) {
      await expect(caller.securityMfa.enroll.confirm({ token: "999999" })).rejects.toThrow();
    }
    // 6th call rate limited
    await expect(
      caller.securityMfa.enroll.confirm({ token: "999999" })
    ).rejects.toThrow(/요청이 너무 많습니다|요청 한도|Too many requests|과도한/i);
  });

  it("(6) disable: super_admin은 다른 관리자의 MFA를 리셋할 수 있으나 본인 리셋은 거부된다", async () => {
    const manager = makeManager("t6");
    const mgrCaller = createCaller(manager);
    const startRes = await mgrCaller.securityMfa.enroll.start();
    await mgrCaller.securityMfa.enroll.confirm({
      token: generateSync({ secret: startRes.secret }),
    });

    const superCaller = createCaller(superAdminUser);

    // 본인 리셋 불가
    await expect(
      superCaller.securityMfa.disable({ targetOpenId: "super-001", reason: "자가 리셋 시도" })
    ).rejects.toThrow(/본인의 MFA는 직접 비활성화할 수 없습니다/);

    // 다른 관리자 리셋 성공
    const disableRes = await superCaller.securityMfa.disable({
      targetOpenId: manager.openId,
      reason: "단말기 분실로 인한 리셋",
    });
    expect(disableRes.success).toBe(true);

    const checkRecord = await getUserMfa(manager.openId);
    expect(checkRecord).toBeNull();
  });
});
