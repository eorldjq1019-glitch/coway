import { describe, it, expect, beforeEach, vi } from "vitest";

vi.hoisted(() => {
  process.env.SENSITIVE_ENVELOPE_KEY = "12345678901234567890123456789012";
  process.env.JWT_SECRET = "test-secret-at-least-32-chars-long-here-12345";
});

let serialize = true, txQueue = Promise.resolve();
export let txUpdateCalls: { ref: any; patch: any }[] = [];
let firestoreUserData: any = null, firestoreUserDocId = "target-user-mfa-1";

export function setPassThroughMode(val: boolean) { serialize = !val; }

const createMockTx = () => {
  const snapshotData = firestoreUserData ? JSON.parse(JSON.stringify(firestoreUserData)) : null;
  const pendingUpdates: { ref: any; patch: any }[] = [];
  let hasWritten = false;
  return {
    tx: {
      get: vi.fn(async (target: any) => {
        if (hasWritten) throw new Error("Firestore transactions require all reads to be executed before all writes");
        const id = target?._docId || target?.id || firestoreUserDocId;
        const isAuth = target?.path?.startsWith("authSecrets") || target?._col === "authSecrets";
        const ref = { id, path: isAuth ? `authSecrets/${id}` : `users/${id}` };
        const data = isAuth
          ? (snapshotData?.active || snapshotData?.pending ? snapshotData : null)
          : (snapshotData?.openId || snapshotData?.mfa ? snapshotData : { openId: id, mfaEnabled: true });
        const docSnap = { exists: Boolean(data), data: () => data, ref, id };
        return target?._isQuery ? { empty: !data, docs: data ? [docSnap] : [] } : docSnap;
      }),
      set: vi.fn((ref: any, patch: any) => { hasWritten = true; pendingUpdates.push({ ref, patch }); }),
      update: vi.fn((ref: any, patch: any) => { hasWritten = true; pendingUpdates.push({ ref, patch }); }),
    },
    commit: () => {
      for (const { ref, patch } of pendingUpdates) {
        txUpdateCalls.push({ ref, patch });
        if (firestoreUserData?.active && (ref?.path?.startsWith("authSecrets") || patch.active)) {
          if (patch.active?.backupCodeHashes) firestoreUserData.active.backupCodeHashes = [...patch.active.backupCodeHashes];
          if (patch.active?.lastTotpCounter !== undefined) firestoreUserData.active.lastTotpCounter = patch.active.lastTotpCounter;
        } else if (firestoreUserData?.mfa) {
          if (patch["mfa.backupCodeHashes"]) firestoreUserData.mfa.backupCodeHashes = [...patch["mfa.backupCodeHashes"]];
          if (patch["mfa.lastTotpCounter"] !== undefined) firestoreUserData.mfa.lastTotpCounter = patch["mfa.lastTotpCounter"];
        }
      }
    },
  };
};

vi.mock("./db/admin.users.js", async (orig) => ({ ...(await orig<any>()), bumpSessionVersion: vi.fn(async () => {}) }));
vi.mock("./_core/firestore.js", () => {
  const makeDocRef = (col: string, id: string) => ({ id, path: `${col}/${id}`, _docId: id, _col: col });
  return {
    firestore: {
      collection: vi.fn((colName: string) => ({
        doc: vi.fn((id: string) => makeDocRef(colName, id)),
        where: vi.fn((_f: string, _op: string, val: string) => ({
          limit: vi.fn(() => ({ _isQuery: true, _openId: val, _docId: firestoreUserDocId, _col: colName, path: `${colName}/${firestoreUserDocId}` })),
        })),
      })),
      runTransaction: vi.fn(async (cb: any) => {
        if (!serialize) { const { tx, commit } = createMockTx(); const res = await cb(tx); commit(); return res; }
        return new Promise((resolve, reject) => {
          txQueue = txQueue.then(async () => {
            const { tx, commit } = createMockTx();
            try { const res = await cb(tx); commit(); resolve(res); } catch (err) { reject(err); }
          });
        });
      }),
    },
  };
});

import { clearMemoryMfaStore, setMemoryMfaRecord } from "./db/userMfa.js";
import { generateSync } from "otplib";
import { generateTotpSecret, generateBackupCodes } from "./_core/mfa.js";
import { encryptSensitiveData } from "./_core/sensitiveEnvelope.js";
import { securityMfaRouter, setUserLookupForTests, resetUserLookupForTests } from "./routers/securityMfa.js";
import { router } from "./_core/trpc.js";

const testRouter = router({ securityMfa: securityMfaRouter });

describe("COWAY-FIX-B (3) MFA Atomic Transaction & Disable Protection", () => {
  const targetOpenId = "target-user-mfa-1";
  const { secret } = generateTotpSecret("user@coway.kr", "Coway");
  const enc = encryptSensitiveData(secret);
  const { backupCodes, hashedBackupCodes } = generateBackupCodes(6);

  beforeEach(() => {
    clearMemoryMfaStore();
    resetUserLookupForTests();
    txQueue = Promise.resolve();
    txUpdateCalls = [];
    firestoreUserData = null;
    firestoreUserDocId = "target-user-mfa-1";
    serialize = true;
  });

  const setupEnabledUser = () => {
    const slotData = { secretEnc: { cipherText: enc.cipherText, iv: enc.iv, authTag: enc.authTag }, enabled: true, backupCodeHashes: [...hashedBackupCodes], updatedAt: new Date(), lastTotpCounter: undefined };
    firestoreUserData = { active: slotData, pending: null, updatedAt: new Date() };
    setMemoryMfaRecord(targetOpenId, slotData); txUpdateCalls = [];
  };

  const createCaller = (role = "manager") =>
    testRouter.createCaller({ user: { openId: targetOpenId, role, mfaVerified: true }, mfaVerified: true, req: { headers: {} } } as any);

  it("호출부 1 (challenge.verify): 동일 백업코드 동시 2건 제출 시 runTransaction 직렬화로 1 성공 1 실패한다", async () => {
    setupEnabledUser();
    const caller = createCaller(), code = backupCodes[0];
    const results = await Promise.allSettled([caller.securityMfa.challenge.verify({ token: code }), caller.securityMfa.challenge.verify({ token: code })]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(txUpdateCalls).toHaveLength(2);
    expect(txUpdateCalls[0].ref.path).toBe(`authSecrets/${targetOpenId}`); expect(txUpdateCalls[1].ref.path).toBe(`users/${targetOpenId}`);
  });

  it("호출부 1 (challenge.verify): 동일 TOTP 토큰 동시 2건 제출 시 runTransaction 직렬화로 1 성공 1 실패한다", async () => {
    setupEnabledUser();
    const caller = createCaller(), token = generateSync({ secret });
    const results = await Promise.allSettled([caller.securityMfa.challenge.verify({ token }), caller.securityMfa.challenge.verify({ token })]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(txUpdateCalls).toHaveLength(2);
    expect(txUpdateCalls[0].ref.path).toBe(`authSecrets/${targetOpenId}`); expect(txUpdateCalls[1].ref.path).toBe(`users/${targetOpenId}`);
  });

  it("호출부 2 (enroll.start 재등록): 동일 백업코드 동시 2건 제출 시 runTransaction 직렬화로 1 성공 1 실패한다", async () => {
    setupEnabledUser();
    const caller = createCaller(), code = backupCodes[1];
    const results = await Promise.allSettled([caller.securityMfa.enroll.start({ currentToken: code }), caller.securityMfa.enroll.start({ currentToken: code })]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(txUpdateCalls).toHaveLength(2);
    expect(txUpdateCalls[0].ref.path).toBe(`authSecrets/${targetOpenId}`); expect(txUpdateCalls[1].ref.path).toBe(`users/${targetOpenId}`);
  });

  it("호출부 3 (regenerateBackupCodes): 동일 TOTP 토큰 동시 2건 제출 시 runTransaction 직렬화로 1 성공 1 실패한다", async () => {
    setupEnabledUser();
    const caller = createCaller(), token = generateSync({ secret });
    const results = await Promise.allSettled([caller.securityMfa.regenerateBackupCodes({ token }), caller.securityMfa.regenerateBackupCodes({ token })]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    expect(results.filter((r) => r.status === "rejected")).toHaveLength(1);
    expect(txUpdateCalls).toHaveLength(2);
    expect(txUpdateCalls[0].ref.path).toBe(`authSecrets/${targetOpenId}`); expect(txUpdateCalls[1].ref.path).toBe(`users/${targetOpenId}`);
  });

  it("MFA 미검증 상태에서는 disable 호출 시 FORBIDDEN 차단된다", async () => {
    setUserLookupForTests(async (oid) => ({ id: oid, openId: oid, role: "manager", name: "팀장", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() } as any));
    const callerNoMfa = testRouter.createCaller({ user: { openId: "pres-1", role: "president", mfaVerified: false }, mfaVerified: false, req: { headers: {} } } as any);
    await expect(callerNoMfa.securityMfa.disable({ targetOpenId: "mgr-1", reason: "단말기 분실 재설정" })).rejects.toThrow(/2단계 인증\(MFA\)이 필요합니다/);
  });

  it("자기 MFA 꺼진 president가 disable(target) 호출 시 FORBIDDEN 차단된다", async () => {
    setUserLookupForTests(async (oid) => ({ id: oid, openId: oid, role: "manager", name: "팀장", createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date() } as any));
    const presCallerNoMfa = testRouter.createCaller({ user: { openId: "pres-off-1", role: "president", mfaEnabled: false }, mfaVerified: false, req: { headers: {} } } as any);
    await expect(presCallerNoMfa.securityMfa.disable({ targetOpenId: "mgr-1", reason: "팀장 단말 분실 리셋" })).rejects.toThrow(/2단계 인증\(MFA\)이 필요합니다/);
  });

  it("president는 manager 이하만 초기화 가능하며 다른 president/super_admin 초기화는 차단된다", async () => {
    const usersMap: Record<string, any> = { "target-mgr": { id: "target-mgr", openId: "target-mgr", role: "manager" }, "target-pres": { id: "target-pres", openId: "target-pres", role: "president" }, "target-super": { id: "target-super", openId: "target-super", role: "super_admin" } };
    setUserLookupForTests(async (oid) => usersMap[oid] || null);
    const presCaller = testRouter.createCaller({ user: { openId: "pres-caller", role: "president", mfaVerified: true }, req: { headers: {} } } as any);
    const okMgr = await presCaller.securityMfa.disable({ targetOpenId: "target-mgr", reason: "팀장 MFA 초기화" });
    expect(okMgr.success).toBe(true);
    await expect(presCaller.securityMfa.disable({ targetOpenId: "target-pres", reason: "타 사장 초기화 시도" })).rejects.toThrow(/팀장\(manager\) 이하/);
    await expect(presCaller.securityMfa.disable({ targetOpenId: "target-super", reason: "개발자 초기화 시도" })).rejects.toThrow();
  });

  it("super_admin은 president 이하만 초기화 가능하며 다른 super_admin 초기화는 차단된다", async () => {
    const usersMap: Record<string, any> = { "target-pres": { id: "target-pres", openId: "target-pres", role: "president" }, "target-super2": { id: "target-super2", openId: "target-super2", role: "super_admin" } };
    setUserLookupForTests(async (oid) => usersMap[oid] || null);
    const superCaller = testRouter.createCaller({ user: { openId: "super-caller", role: "super_admin", mfaVerified: true }, req: { headers: {} } } as any);
    const okPres = await superCaller.securityMfa.disable({ targetOpenId: "target-pres", reason: "사장 MFA 초기화" });
    expect(okPres.success).toBe(true);
    await expect(superCaller.securityMfa.disable({ targetOpenId: "target-super2", reason: "타 최고관리자 초기화 시도" })).rejects.toThrow(/최고 관리자\(super_admin\)의 MFA는 초기화할 수 없습니다/);
  });

  it("branch_manager는 enroll 등록이 정상 허용된다", async () => {
    const bmCaller = testRouter.createCaller({ user: { openId: "bm-user-1", role: "branch_manager", mfaEnabled: false }, req: { headers: {} } } as any);
    const res = await bmCaller.securityMfa.enroll.start();
    expect(res.secret).toBeDefined();
    expect(res.backupCodes).toHaveLength(8);
  });

  it("(B_5 이월) 문서ID 'legacy-1'·openId 필드=uid 인 사용자로 verify 성공", async () => {
    const legacyOpenId = "uid-legacy-42";
    firestoreUserDocId = "legacy-1";
    const mfaData = { secretEnc: { cipherText: enc.cipherText, iv: enc.iv, authTag: enc.authTag }, enabled: true, backupCodeHashes: [...hashedBackupCodes], updatedAt: new Date() };
    firestoreUserData = { openId: legacyOpenId, mfa: mfaData };
    setMemoryMfaRecord(legacyOpenId, mfaData);

    const caller = testRouter.createCaller({ user: { openId: legacyOpenId, role: "manager", mfaVerified: true }, mfaVerified: true, req: { headers: {} } } as any);
    const token = generateSync({ secret });
    const res = await caller.securityMfa.challenge.verify({ token });
    expect(res.success).toBe(true);
    expect(txUpdateCalls).toHaveLength(2);
    expect(txUpdateCalls[0].ref.path).toBe(`authSecrets/${legacyOpenId}`);
    expect(txUpdateCalls[1].ref.path).toBe(`users/legacy-1`);
  });
});
