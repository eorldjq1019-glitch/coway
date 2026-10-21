import { describe, it, expect, vi, beforeEach } from "vitest";
import { FieldValue } from "firebase-admin/firestore";
import { generateSync } from "otplib";
import { generateTotpSecret } from "../_core/mfa.js";
import { encryptSensitiveData } from "../_core/sensitiveEnvelope.js";

const mockAuthSecrets = new Map<string, any>();
const mockUsers = new Map<string, any>();
let txWriteCount = 0;
let txQueue = Promise.resolve();

vi.mock("../_core/firestore.js", () => {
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
          doc: (id: string) => ({
            id,
            path: `${colName}/${id}`,
            get: async () => makeDoc(store, colName, id),
          }),
          where: (field: string, _op: string, val: any) => ({
            limit: () => ({
              get: async () => {
                const docs = Array.from(store.entries()).filter(([_, d]) => d[field] === val).map(([id]) => makeDoc(store, colName, id));
                return { empty: docs.length === 0, docs };
              },
            }),
          }),
        };
      },
      runTransaction: async (cb: any) => {
        return new Promise((resolve, reject) => {
          txQueue = txQueue.then(async () => {
            const pendingWrites: Array<() => void> = [];
            const tx = {
              get: async (target: any) => {
                if (typeof target?.get === "function") return target.get();
                const col = target?.path?.startsWith("authSecrets") ? mockAuthSecrets : mockUsers;
                const cName = target?.path?.startsWith("authSecrets") ? "authSecrets" : "users";
                return makeDoc(col, cName, target.id);
              },
              set: (ref: any, data: any) => {
                pendingWrites.push(() => {
                  txWriteCount++;
                  const store = ref?.path?.startsWith("authSecrets") ? mockAuthSecrets : mockUsers;
                  store.set(ref.id, JSON.parse(JSON.stringify(data)));
                });
              },
              update: (ref: any, data: any) => {
                pendingWrites.push(() => {
                  txWriteCount++;
                  const store = ref?.path?.startsWith("authSecrets") ? mockAuthSecrets : mockUsers;
                  const curr = store.get(ref.id) || {};
                  for (const [k, v] of Object.entries(data)) {
                    if (v && typeof v === "object" && ((v as any).constructor?.name?.includes("Delete") || (v as any).isEqual?.(FieldValue.delete()))) delete curr[k];
                    else curr[k] = v;
                  }
                  store.set(ref.id, curr);
                });
              },
            };
            try {
              const res = await cb(tx);
              for (const write of pendingWrites) write();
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
  setForceFirestoreForTests,
  verifyAndConsumeMfaTokenAtomic,
  confirmPendingMfaAtomic,
  type MfaSlot,
} from "./authSecrets.js";

describe("authSecrets.atomic", () => {
  const { secret: secretKey } = generateTotpSecret("user@coway.kr", "Coway");
  process.env.SENSITIVE_ENVELOPE_KEY = "12345678901234567890123456789012";
  const enc = encryptSensitiveData(secretKey);

  beforeEach(() => {
    mockAuthSecrets.clear();
    mockUsers.clear();
    txWriteCount = 0;
    txQueue = Promise.resolve();
    setForceFirestoreForTests(true);
  });

  it("verifyAndConsumeMfaTokenAtomic: 레거시 사용자 트랜잭션 내 이관 및 소비", async () => {
    mockUsers.set("u_leg", {
      openId: "u_leg",
      mfa: { secretEnc: enc, backupCodeHashes: ["b1"], enabled: true },
      mfaEnabled: true,
    });

    const token = generateSync({ secret: secretKey });
    const res = await verifyAndConsumeMfaTokenAtomic("u_leg", token);
    expect(res.success).toBe(true);

    const s = mockAuthSecrets.get("u_leg");
    expect(s?.active?.secretEnc).toEqual(enc);
    expect(mockUsers.get("u_leg").mfa).toBeUndefined();
  });

  it("verifyAndConsumeMfaTokenAtomic: 동일 토큰 2회차 거부", async () => {
    mockAuthSecrets.set("u_repeat", {
      active: { secretEnc: enc, backupCodeHashes: ["b1"], lastTotpCounter: undefined },
      pending: null,
    });

    const token = generateSync({ secret: secretKey });
    await verifyAndConsumeMfaTokenAtomic("u_repeat", token);
    await expect(verifyAndConsumeMfaTokenAtomic("u_repeat", token)).rejects.toThrow(/이미 사용된 인증번호입니다/);
  });

  it("verifyAndConsumeMfaTokenAtomic: 공백 토큰, 형식오류, MFA 미활성 -> 거부 + 쓰기 0회", async () => {
    mockAuthSecrets.set("u_bad_format", {
      active: { secretEnc: { cipherText: "" }, backupCodeHashes: [] },
      pending: null,
    });
    mockAuthSecrets.set("u_not_active", {
      active: null,
      pending: { secretEnc: enc, backupCodeHashes: ["b1"] },
    });

    txWriteCount = 0;
    await expect(verifyAndConsumeMfaTokenAtomic("u_bad_format", "   ")).rejects.toThrow();
    expect(txWriteCount).toBe(0);

    await expect(verifyAndConsumeMfaTokenAtomic("u_bad_format", "123456")).rejects.toThrow(/MFA가 활성화되어 있지 않습니다/);
    expect(txWriteCount).toBe(0);

    await expect(verifyAndConsumeMfaTokenAtomic("u_not_active", "123456")).rejects.toThrow(/MFA가 활성화되어 있지 않습니다/);
    expect(txWriteCount).toBe(0);
  });

  it("confirmPendingMfaAtomic: 동일 토큰 동시 2건 제출 시 정확히 1건 성공 1건 거부", async () => {
    mockAuthSecrets.set("u_concurrent", {
      active: null,
      pending: { secretEnc: enc, backupCodeHashes: ["b1"] },
    });
    mockUsers.set("u_concurrent", { openId: "u_concurrent", mfaEnabled: false });

    const token = generateSync({ secret: secretKey });
    const results = await Promise.allSettled([
      confirmPendingMfaAtomic("u_concurrent", token),
      confirmPendingMfaAtomic("u_concurrent", token),
    ]);

    const fulfilled = results.filter((r) => r.status === "fulfilled");
    const rejected = results.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const s = mockAuthSecrets.get("u_concurrent");
    expect(s.active).toBeDefined();
    expect(s.pending).toBeNull();
    expect(mockUsers.get("u_concurrent").mfaEnabled).toBe(true);
  });
});
