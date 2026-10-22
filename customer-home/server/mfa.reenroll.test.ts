import { describe, it, expect, vi, beforeEach } from "vitest";
import { generateSync } from "otplib";
import { generateTotpSecret, generateBackupCodes } from "./_core/mfa.js";
import { encryptSensitiveData } from "./_core/sensitiveEnvelope.js";
import { TRPCError } from "@trpc/server";

const mockAuthSecrets = new Map<string, any>();
const mockUsers = new Map<string, any>();
let txQueue = Promise.resolve();

vi.mock("./_core/env.js", async (orig) => ({ ...(await orig<any>()), isTest: () => false }));

vi.mock("./_core/firestore.js", () => {
  const makeDoc = (store: Map<string, any>, colName: string, id: string) => ({
    id,
    path: `${colName}/${id}`,
    ref: { id, path: `${colName}/${id}` },
    exists: store.has(id),
    data: () => (store.has(id) ? JSON.parse(JSON.stringify(store.get(id))) : null),
  });

  return {
    firestore: {
      collection: (colName: string) => {
        const store = colName === "authSecrets" ? mockAuthSecrets : mockUsers;
        return {
          doc: (id: string) => ({ id, path: `${colName}/${id}`, get: async () => makeDoc(store, colName, id) }),
          where: (f: string, _op: string, val: any) => ({
            limit: () => ({
              get: async () => {
                const docs = Array.from(store.entries()).filter(([_, d]) => d[f] === val).map(([id]) => makeDoc(store, colName, id));
                return { empty: docs.length === 0, docs };
              },
            }),
          }),
        };
      },
      runTransaction: async (cb: any) => {
        return new Promise((resolve, reject) => {
          txQueue = txQueue.then(async () => {
            const writes: Array<() => void> = [];
            let hasWritten = false;
            const tx = {
              get: async (target: any) => {
                if (hasWritten) throw new Error("Firestore transactions require all reads to be executed before all writes");
                if (typeof target?.get === "function") return target.get();
                const col = target?.path?.startsWith("authSecrets") ? mockAuthSecrets : mockUsers;
                const cName = target?.path?.startsWith("authSecrets") ? "authSecrets" : "users";
                return makeDoc(col, cName, target.id);
              },
              set: (ref: any, data: any) => {
                hasWritten = true;
                writes.push(() => {
                  const store = ref?.path?.startsWith("authSecrets") ? mockAuthSecrets : mockUsers;
                  store.set(ref.id, JSON.parse(JSON.stringify(data)));
                });
              },
              update: (ref: any, data: any) => {
                hasWritten = true;
                writes.push(() => {
                  const store = ref?.path?.startsWith("authSecrets") ? mockAuthSecrets : mockUsers;
                  const curr = store.get(ref.id) || {};
                  for (const [k, v] of Object.entries(data)) {
                    if (v && typeof v === "object" && ((v as any).constructor?.name?.includes("Delete"))) delete curr[k];
                    else curr[k] = v;
                  }
                  store.set(ref.id, curr);
                });
              },
            };
            try {
              const res = await cb(tx);
              for (const w of writes) w();
              resolve(res);
            } catch (err) {
              reject(err);
            }
          });
        });
      },
    },
  };
});

import {
  startReenrollmentAtomic,
  confirmPendingMfaAtomic,
  type MfaSlot,
} from "./db/authSecrets.js";
import { verifyAndConsumeMfaTokenAtomic } from "./db/userMfa.js";

describe("mfa.reenroll atomic tests", () => {
  process.env.SENSITIVE_ENVELOPE_KEY = "12345678901234567890123456789012";
  const { secret: secretA } = generateTotpSecret("a@coway.kr", "Coway");
  const { secret: secretP } = generateTotpSecret("p@coway.kr", "Coway");
  const { secret: secretQ } = generateTotpSecret("q@coway.kr", "Coway");
  const { backupCodes: bCodesA, hashedBackupCodes: hCodesA } = generateBackupCodes(4);

  const encA = encryptSensitiveData(secretA);
  const encP = encryptSensitiveData(secretP);
  const encQ = encryptSensitiveData(secretQ);

  const slotA: MfaSlot = { secretEnc: encA, backupCodeHashes: hCodesA };
  const slotP: MfaSlot = { secretEnc: encP, backupCodeHashes: ["hP1"] };
  const slotQ: MfaSlot = { secretEnc: encQ, backupCodeHashes: ["hQ1"] };

  beforeEach(() => {
    mockAuthSecrets.clear();
    mockUsers.clear();
    txQueue = Promise.resolve();
  });

  it("active 있는 사용자의 재등록 시작 시 현재 토큰 검증 필수", async () => {
    mockAuthSecrets.set("u_re1", { active: slotA, pending: null });
    mockUsers.set("u_re1", { openId: "u_re1", mfaEnabled: true });

    await expect(startReenrollmentAtomic("u_re1", undefined, slotQ)).rejects.toThrow(/이미 MFA가 활성화되어 있습니다/);

    const tokenA = generateSync({ secret: secretA });
    const res = await startReenrollmentAtomic("u_re1", tokenA, slotQ);
    expect(res.success).toBe(true);
    expect(res.reenroll).toBe(true);

    const s = mockAuthSecrets.get("u_re1");
    expect(s.active.secretEnc).toEqual(encA);
    expect(s.pending.secretEnc).toEqual(encQ);

    const checkOld = await verifyAndConsumeMfaTokenAtomic("u_re1", bCodesA[0]);
    expect(checkOld.success).toBe(true);
  });

  it("대기 중 2번째 enroll.start: active 있으면 현재 토큰 필수, 없으면 덮어쓰기 허용", async () => {
    mockAuthSecrets.set("u_re2", { active: slotA, pending: slotP });
    await expect(startReenrollmentAtomic("u_re2", undefined, slotQ)).rejects.toThrow(/이미 MFA가 활성화되어 있습니다/);

    mockAuthSecrets.set("u_first", { active: null, pending: slotP });
    const res = await startReenrollmentAtomic("u_first", undefined, slotQ);
    expect(res.success).toBe(true);
    expect(res.reenroll).toBe(false);
    expect(mockAuthSecrets.get("u_first").pending.secretEnc).toEqual(encQ);
  });

  it("잘못된 토큰 confirm 시 active·pending 둘 다 그대로", async () => {
    mockAuthSecrets.set("u_re3", { active: slotA, pending: slotP });
    await expect(confirmPendingMfaAtomic("u_re3", "000000")).rejects.toThrow(/인증번호가 일치하지 않습니다/);

    const s = mockAuthSecrets.get("u_re3");
    expect(s.active.secretEnc).toEqual(encA);
    expect(s.pending.secretEnc).toEqual(encP);
  });

  it("재등록 시작과 기존 pending confirm 동시 경주(Promise.all) -> 원자적 순서 보장", async () => {
    mockAuthSecrets.set("u_race", { active: slotA, pending: slotP });
    mockUsers.set("u_race", { openId: "u_race", mfaEnabled: true });

    const tokenA = generateSync({ secret: secretA });
    const tokenP = generateSync({ secret: secretP });

    const results = await Promise.allSettled([
      confirmPendingMfaAtomic("u_race", tokenP),
      startReenrollmentAtomic("u_race", tokenA, slotQ),
    ]);

    const s = mockAuthSecrets.get("u_race");
    expect(s.active).toBeDefined();
    if (results[0].status === "fulfilled") {
      expect(s.active.secretEnc).toEqual(encP);
      expect(results[1].status).toBe("rejected");
    } else {
      expect(s.active.secretEnc).toEqual(encA);
      expect(s.pending.secretEnc).toEqual(encQ);
    }
  });
});
