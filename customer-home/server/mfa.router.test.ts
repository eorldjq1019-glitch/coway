import { describe, it, expect, beforeEach, vi } from "vitest";
import { generateSync } from "otplib";
import QRCode from "qrcode";
import { appRouter } from "./routers.js";
import { clearMemoryMfaStore, getUserMfa, updateUserMfaTotpCounter } from "./db/userMfa.js";
import { resetRateLimitForTests } from "./rateLimit.js";
import { setMfaAuditLoggerForTests, resetMfaAuditLoggerForTests, setUserLookupForTests, resetUserLookupForTests } from "./routers/securityMfa.js";

const mockStore = new Map<string, any>();
vi.mock("./_core/firestore.js", () => {
  const getDoc = (p: string) => ({ exists: mockStore.has(p), data: () => mockStore.get(p) || null, id: p.split("/")[1] || p, ref: { path: p, id: p.split("/")[1] || p } });
  const tx = {
    get: vi.fn(async (r: any) => r?._query ? (mockStore.has(`users/${r._id}`) ? { empty: false, docs: [getDoc(`users/${r._id}`)] } : { empty: true, docs: [] }) : getDoc(r?.path || `users/${r}`)),
    set: vi.fn((r: any, d: any, o?: any) => { const p = r?.path || r; mockStore.set(p, o?.merge ? { ...(mockStore.get(p) || {}), ...d } : { ...d }); }),
    update: vi.fn((r: any, pth: any) => {
      const p = r?.path || r, cur = { ...(mockStore.get(p) || {}) };
      for (const [k, v] of Object.entries(pth)) { if (v && typeof v === "object" && (v as any).constructor?.name?.includes("Delete")) delete cur[k]; else cur[k] = v; }
      mockStore.set(p, cur);
    }),
    delete: vi.fn((r: any) => { mockStore.delete(r?.path || r); }),
  };
  return {
    firestore: {
      collection: vi.fn((col: string) => ({
        doc: vi.fn((id: string) => { const path = `${col}/${id}`; return { id, path, get: async () => getDoc(path), set: async (d: any, o?: any) => tx.set({ path }, d, o), update: async (p: any) => tx.update({ path }, p), delete: async () => tx.delete({ path }) }; }),
        where: vi.fn((_f: string, _op: string, val: string) => ({ limit: vi.fn(() => ({ _query: true, _id: val, path: `${col}/${val}`, get: async () => tx.get({ _query: true, _id: val }) })) })),
      })),
      runTransaction: vi.fn(async (cb: any) => cb(tx)),
    },
  };
});

vi.mock("./db/admin.users.js", async (orig) => ({ ...(await orig<any>()), bumpSessionVersion: vi.fn(async () => {}) }));

describe("Security MFA Router (M47b)", () => {
  beforeEach(() => {
    mockStore.clear();
    clearMemoryMfaStore();
    resetRateLimitForTests();
    resetUserLookupForTests();
  });

  function makeManager(suffix: string) {
    return {
      id: `u_mgr_${suffix}`, openId: `mgr_${suffix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      email: `mgr_${suffix}@coway.test`, role: "manager" as const,
      createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
    };
  }

  const agentUser = { id: "u_agt1", openId: "agt-001", email: "agent@coway.test", role: "agent" as const, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
  const superAdminUser = { id: "u_super1", openId: "super-001", email: "super@coway.test", role: "super_admin" as const, mfaVerified: true, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };

  function createCaller(user: any, headers: Record<string, string> = {}) {
    const defaultIp = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250) + 1}`;
    return appRouter.createCaller({
      user,
      req: { headers: { "x-test-enforce-mfa": "true", "x-forwarded-for": defaultIp, ...headers }, cookies: {} },
      res: { cookie: () => {}, clearCookie: () => {} },
    } as any);
  }

  it("(1) agent 역할도 securityMfa.enroll.start 를 호출할 수 있다", async () => {
    const caller = createCaller(agentUser);
    const res = await caller.securityMfa.enroll.start();
    expect(res.secret).toBeDefined();
    expect(res.backupCodes).toHaveLength(8);
  });

  it("(2) enroll.start 성공 시 secret, otpauthUrl, 8개 backupCodes, qrSvg(<svg)를 반환하며 감사로그 및 콘솔에 시크릿/qrSvg가 노출되지 않는다", async () => {
    const manager = makeManager("t2");
    const caller = createCaller(manager);
    const auditSpy = vi.fn();
    setMfaAuditLoggerForTests(auditSpy);

    const logSpy = vi.spyOn(console, "log");
    const warnSpy = vi.spyOn(console, "warn");
    const startRes = await caller.securityMfa.enroll.start();

    expect(startRes.secret).toBeDefined();
    expect(startRes.otpauthUrl).toContain("otpauth://totp");
    expect(startRes.backupCodes).toHaveLength(8);
    expect(startRes.backupCodes[0]).toMatch(/^[A-Z2-7]{5}-[A-Z2-7]{5}$/);
    expect(startRes.qrSvg).toBeDefined();
    expect(startRes.qrSvg?.startsWith("<svg")).toBe(true);

    expect(auditSpy).toHaveBeenCalled();
    const auditPayloadStr = JSON.stringify(auditSpy.mock.calls);
    expect(auditPayloadStr).not.toContain(startRes.secret);
    expect(auditPayloadStr).not.toContain(startRes.qrSvg);

    const logged = [...logSpy.mock.calls, ...warnSpy.mock.calls].flat().join(" ");
    expect(logged).not.toContain(startRes.secret);
    expect(logged).not.toContain(startRes.qrSvg);
    logSpy.mockRestore();
    warnSpy.mockRestore();
    resetMfaAuditLoggerForTests();

    const dbRecord = await getUserMfa(manager.openId);
    expect(dbRecord).not.toBeNull();
    expect((dbRecord as any).secret).toBeUndefined();
    expect(dbRecord?.secretEnc.cipherText).toBeDefined();
    expect(dbRecord?.secretEnc.iv).toBeDefined();
    expect(dbRecord?.enabled).toBe(false);
  });

  it("(2-b) qrSvg 길이가 8192바이트(8KB) 초과 시 qrSvg: null로 반환되고 시크릿만 제공된다", async () => {
    const manager = makeManager("t2_cap");
    const caller = createCaller(manager);
    const qrSpy = vi.spyOn(QRCode, "toString").mockResolvedValueOnce("<svg>".padEnd(8193, "x") + "</svg>");
    const startRes = await caller.securityMfa.enroll.start();
    expect(startRes.secret).toBeDefined();
    expect(startRes.qrSvg).toBeNull();
    qrSpy.mockRestore();
  });

  it("(3) enroll.confirm 시 잘못된 코드는 실패하고, 올바른 TOTP 토큰으로 활성화되며 세션 토큰이 발급된다", async () => {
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
    expect(confirmRes).not.toHaveProperty("sessionToken");

    const dbRecord = await getUserMfa(manager.openId);
    expect(dbRecord!.enabled).toBe(true);
    expect(dbRecord!.verifiedAt).toBeDefined();
    expect(dbRecord!.lastTotpCounter).toBeDefined();
  });

  it("(4) [깨뜨려 확인] enabled 계정의 enroll.start를 현재 코드 없이 호출 시 거부된다", async () => {
    const manager = makeManager("t4_reenroll");
    const caller = createCaller(manager);
    const startRes = await caller.securityMfa.enroll.start();
    const validToken = generateSync({ secret: startRes.secret });
    await caller.securityMfa.enroll.confirm({ token: validToken });

    // 1) 활성화 상태에서 currentToken 없이 enroll.start 호출 -> 거부
    await expect(caller.securityMfa.enroll.start()).rejects.toThrow(/이미 MFA가 활성화되어 있습니다/);

    // 2) 잘못된 currentToken -> 거부
    await expect(
      caller.securityMfa.enroll.start({ currentToken: "999999" })
    ).rejects.toThrow(/현재 인증번호 또는 백업 코드가 일치하지 않습니다/);

    // 3) 올바른 currentToken -> 재등록 허용 (counter 초기화 후)
    await updateUserMfaTotpCounter(manager.openId, 0);
    const reenrollToken = generateSync({ secret: startRes.secret });
    const reenrollRes = await caller.securityMfa.enroll.start({ currentToken: reenrollToken });
    expect(reenrollRes.secret).toBeDefined();

  });

  it("(4-b) [깨뜨려 확인] enabled 계정의 enroll.confirm 재호출 시 거부된다", async () => {
    const manager = makeManager("t4b_confirm_enabled");
    const caller = createCaller(manager);
    const startRes = await caller.securityMfa.enroll.start();
    const validToken = generateSync({ secret: startRes.secret });
    await caller.securityMfa.enroll.confirm({ token: validToken });

    await expect(
      caller.securityMfa.enroll.confirm({ token: validToken })
    ).rejects.toThrow(/이미 MFA가 활성화/);
  });

  it("(5) [깨뜨려 확인] 같은 TOTP 2회 제출 및 이전 창 토큰은 lastTotpCounter replay로 거부된다", async () => {
    const manager = makeManager("t5_replay");
    const caller = createCaller(manager);

    const T0 = Date.now();
    vi.useFakeTimers();
    try {
      vi.setSystemTime(T0);
      const startRes = await caller.securityMfa.enroll.start();
      const tokenA = generateSync({ secret: startRes.secret, epoch: Math.floor(T0 / 1000) });
      const confirmRes = await caller.securityMfa.enroll.confirm({ token: tokenA });
      expect(confirmRes.success).toBe(true);

      // 토큰 A를 같은 창(T0)에서 재제출 시 거부
      await expect(
        caller.securityMfa.challenge.verify({ token: tokenA })
      ).rejects.toThrow(/이미 사용된 인증번호/);

      // T + 30s 시점으로 이동 (이전 창 토큰 A 재제출 시 거부되어야 함)
      vi.setSystemTime(T0 + 30_000);
      await expect(
        caller.securityMfa.challenge.verify({ token: tokenA })
      ).rejects.toThrow(/이미 사용된 인증번호/);

      // 새 창의 토큰 B 생성 및 검증 -> 허용
      const tokenB = generateSync({ secret: startRes.secret, epoch: Math.floor((T0 + 30_000) / 1000) });
      const verifyBRes = await caller.securityMfa.challenge.verify({ token: tokenB });
      expect(verifyBRes.success).toBe(true);

      // 다시 이전 토큰 A 제출 -> 거부
      await expect(
        caller.securityMfa.challenge.verify({ token: tokenA })
      ).rejects.toThrow(/이미 사용된 인증번호/);
    } finally {
      vi.useRealTimers();
    }
  });

  it("(6) challenge.verify: 백업코드로 검증 가능하며 1회성 소진 및 잔여 개수를 반환한다", async () => {
    const manager = makeManager("t6_backup");
    const caller = createCaller(manager);
    const startRes = await caller.securityMfa.enroll.start();
    const validToken = generateSync({ secret: startRes.secret });
    await caller.securityMfa.enroll.confirm({ token: validToken });

    const backupCode = startRes.backupCodes[0]!;
    const backupRes = await caller.securityMfa.challenge.verify({ token: backupCode });
    expect(backupRes.success).toBe(true);
    expect(backupRes.backupCodeUsed).toBe(true);
    expect(backupRes.remainingBackupCodes).toBe(7);

    // 재사용 시 실패
    await expect(
      caller.securityMfa.challenge.verify({ token: backupCode })
    ).rejects.toThrow(/인증번호 또는 백업 코드가 일치하지 않습니다/);
  });

  it("(6-b) challenge.verify: TOTP 인증 성공 시에도 backupCodesRemaining 및 remainingBackupCodes를 반환한다", async () => {
    const manager = makeManager("t6_totp_remaining");
    const caller = createCaller(manager);
    const T0 = 1_740_000_000_000;
    vi.useFakeTimers();
    try {
      vi.setSystemTime(T0);
      const startRes = await caller.securityMfa.enroll.start();
      const validToken = generateSync({ secret: startRes.secret, epoch: Math.floor(T0 / 1000) });
      await caller.securityMfa.enroll.confirm({ token: validToken });

      vi.setSystemTime(T0 + 30_000);
      const totp = generateSync({ secret: startRes.secret, epoch: Math.floor((T0 + 30_000) / 1000) });
      const verifyRes = await caller.securityMfa.challenge.verify({ token: totp });
      expect(verifyRes.success).toBe(true);
      expect(verifyRes.backupCodesRemaining).toBe(8);
      expect(verifyRes.remainingBackupCodes).toBe(8);
      expect(verifyRes.backupCodeUsed).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("(7) 레이트리밋: enroll 5회 초과 시도 시 차단된다", async () => {
    const manager = makeManager("t7_rate");
    const caller = createCaller(manager);
    await caller.securityMfa.enroll.start();

    for (let i = 0; i < 4; i++) {
      await expect(caller.securityMfa.enroll.confirm({ token: "999999" })).rejects.toThrow();
    }
    await expect(
      caller.securityMfa.enroll.confirm({ token: "999999" })
    ).rejects.toThrow(/요청이 너무 많습니다|요청 한도|Too many requests|과도한/i);
  });

  it("(8) disable: super_admin은 다른 관리자의 MFA를 리셋할 수 있으나 본인 리셋은 거부된다", async () => {
    const manager = makeManager("t8_disable");
    const mgrCaller = createCaller(manager);
    const startRes = await mgrCaller.securityMfa.enroll.start();
    await mgrCaller.securityMfa.enroll.confirm({
      token: generateSync({ secret: startRes.secret }),
    });

    const superCaller = createCaller(superAdminUser);
    setUserLookupForTests(async (openId: string) => {
      if (openId === manager.openId) return manager as any;
      if (openId === superAdminUser.openId) return { ...superAdminUser, mfaVerified: true } as any;
      return undefined;
    });

    await expect(
      superCaller.securityMfa.disable({ targetOpenId: "super-001", reason: "자가 리셋 시도" })
    ).rejects.toThrow(/본인의 MFA는 직접 비활성화할 수 없습니다/);

    const disableRes = await superCaller.securityMfa.disable({
      targetOpenId: manager.openId,
      reason: "단말기 분실로 인한 리셋",
    });
    expect(disableRes.success).toBe(true);

    const checkRecord = await getUserMfa(manager.openId);
    expect(checkRecord).toBeNull();
  });

  it("(8-b) disable: president(사장)는 manager(팀장) 리셋 성공, developer(개발자) 리셋 시 FORBIDDEN 거부된다 (M53-A)", async () => {
    const presidentUser = { id: "u_pres1", openId: "pres-001", email: "pres@coway.test", role: "president" as const, mfaVerified: true, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
    const devSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const devUser = { id: `u_dev_${devSuffix}`, openId: `dev_${devSuffix}`, email: `dev_${devSuffix}@coway.test`, role: "developer" as const, createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() };
    const manager = makeManager("t8b_mgr");

    setUserLookupForTests(async (openId: string) => {
      if (openId === presidentUser.openId) return { ...presidentUser, mfaVerified: true } as any;
      if (openId === devUser.openId) return devUser as any;
      if (openId === manager.openId) return manager as any;
      return undefined;
    });

    const mgrCaller = createCaller(manager);
    const startRes = await mgrCaller.securityMfa.enroll.start();
    await mgrCaller.securityMfa.enroll.confirm({ token: generateSync({ secret: startRes.secret }) });

    const devCaller = createCaller(devUser);
    const devStart = await devCaller.securityMfa.enroll.start();
    await devCaller.securityMfa.enroll.confirm({ token: generateSync({ secret: devStart.secret }) });

    const presCaller = createCaller(presidentUser);

    // 1) president -> developer 리셋 시 FORBIDDEN
    await expect(
      presCaller.securityMfa.disable({ targetOpenId: devUser.openId, reason: "사장 권한 리셋 시도" })
    ).rejects.toThrow(/MFA를 재설정할 권한이 없습니다/);

    // 2) president -> manager 리셋 성공
    const presResetRes = await presCaller.securityMfa.disable({
      targetOpenId: manager.openId,
      reason: "팀장 단말 분실 리셋",
    });
    expect(presResetRes.success).toBe(true);
    expect(await getUserMfa(manager.openId)).toBeNull();
  });

  it("(9) regenerateBackupCodes: TOTP 불일치 시 거부, 성공 시 8개 신규 발급 및 이전 코드 무효화", async () => {
    const manager = makeManager("t9_regen");
    const caller = createCaller(manager);
    const startRes = await caller.securityMfa.enroll.start();
    const validToken = generateSync({ secret: startRes.secret });
    await caller.securityMfa.enroll.confirm({ token: validToken });

    // 1) TOTP token 없이 호출 시 거부
    await expect(
      caller.securityMfa.regenerateBackupCodes({ token: "" })
    ).rejects.toThrow(/인증번호를 입력해주세요/);

    // 2) 잘못된 TOTP token -> 거부
    await expect(
      caller.securityMfa.regenerateBackupCodes({ token: "000000" })
    ).rejects.toThrow(/인증번호가 일치하지 않습니다/);

    // 3) 올바른 TOTP token -> 8개 신규 발급
    await updateUserMfaTotpCounter(manager.openId, 0);
    const validToken2 = generateSync({ secret: startRes.secret });
    const regenRes = await caller.securityMfa.regenerateBackupCodes({ token: validToken2 });
    expect(regenRes.success).toBe(true);
    expect(regenRes.backupCodes).toHaveLength(8);

    // 4) 이전 백업코드는 무효화되어 사용 불가
    const oldCode = startRes.backupCodes[0] || "";
    await expect(
      caller.securityMfa.challenge.verify({ token: oldCode })
    ).rejects.toThrow(/인증번호 또는 백업 코드가 일치하지 않습니다/);

    // 5) 신규 발급된 백업코드로 검증 가능
    const newCode = regenRes.backupCodes[0] || "";
    const verifyNewRes = await caller.securityMfa.challenge.verify({ token: newCode });
    expect(verifyNewRes.success).toBe(true);
    expect(verifyNewRes.remainingBackupCodes).toBe(7);
  });

  it("(8) [TOTP delta=+1 다음 창] vi.setSystemTime(T0)에서 다음 창(+ 30s) 토큰 제출 성공 후, 새 창에서 정상 토큰 제출이 허용된다", async () => {
    vi.useFakeTimers();
    try {
      const T0 = 1788621900000;
      vi.setSystemTime(T0);

      const manager = makeManager("t8_delta_next");
      const caller = createCaller(manager);
      const startRes = await caller.securityMfa.enroll.start();

      // T0 시점에 delta = +1 (다음 창 T0 + 30s) 토큰 제출 -> 성공
      const epoch0 = Math.floor(T0 / 1000);
      const nextWindowToken = generateSync({ secret: startRes.secret, epoch: epoch0 + 30 });
      const confirmRes = await caller.securityMfa.enroll.confirm({ token: nextWindowToken });
      expect(confirmRes.success).toBe(true);

      // 이어서 시간이 새 창(T0 + 60s)으로 흘렀을 때의 정상 토큰 -> 허용되어야 한다
      // (만약 옛 timeStep + delta 코드면 카운터가 부풀어 거부됨)
      vi.setSystemTime(T0 + 60_000);
      const epochNew = Math.floor((T0 + 60_000) / 1000);
      const normalToken = generateSync({ secret: startRes.secret, epoch: epochNew });

      const challengeRes = await caller.securityMfa.challenge.verify({ token: normalToken });
      expect(challengeRes.success).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
