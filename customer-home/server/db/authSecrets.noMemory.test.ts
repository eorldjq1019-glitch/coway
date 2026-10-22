import { describe, it, expect, vi, beforeEach } from "vitest";
import { FieldValue } from "firebase-admin/firestore";
import { generateTotpSecret, generateBackupCodes } from "../_core/mfa.js";
import { encryptSensitiveData } from "../_core/sensitiveEnvelope.js";
import { generateSync } from "otplib";

const mockAuthSecrets = new Map<string, any>();
const mockUsers = new Map<string, any>();
let failOnCommit = false;

vi.mock("../_core/env.js", async (orig) => ({
  ...(await orig<any>()),
  isTest: () => false,
}));

vi.mock("../_core/firestore.js", () => {
  const makeDoc = (store: Map<string, any>, colName: string, id: string) => ({
    id,
    ref: { id, path: `${colName}/${id}` },
    exists: store.has(id),
    data: () => store.get(id),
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
            set: async (val: any) => { store.set(id, val); },
            update: async (val: any) => { store.set(id, { ...store.get(id), ...val }); },
            delete: async () => { store.delete(id); },
          }),
          where: (f: string, _op: string, val: any) => ({
            limit: () => ({
              get: async () => {
                const docs = Array.from(store.entries())
                  .filter(([_, d]) => d[f] === val)
                  .map(([id]) => makeDoc(store, colName, id));
                return { empty: docs.length === 0, docs };
              },
            }),
          }),
        };
      },
      runTransaction: async (cb: any) => {
        let hasWritten = false;
        const pendingWrites: Array<() => void> = [];
        const tx = {
          get: async (target: any) => {
            if (hasWritten) throw new Error("Firestore transactions require all reads before writes");
            if (typeof target?.get === "function") return target.get();
            const col = target?.path?.startsWith("authSecrets") ? mockAuthSecrets : mockUsers;
            const cName = target?.path?.startsWith("authSecrets") ? "authSecrets" : "users";
            return makeDoc(col, cName, target.id);
          },
          set: (ref: any, data: any) => {
            hasWritten = true;
            pendingWrites.push(() => {
              const store = ref?.path?.startsWith("authSecrets") ? mockAuthSecrets : mockUsers;
              store.set(ref.id, data);
            });
          },
          update: (ref: any, data: any) => {
            hasWritten = true;
            pendingWrites.push(() => {
              const store = ref?.path?.startsWith("authSecrets") ? mockAuthSecrets : mockUsers;
              const curr = store.get(ref.id) || {};
              for (const [k, v] of Object.entries(data)) {
                if (v && typeof v === "object" && (v.constructor?.name?.includes("Delete") || (v as any).isEqual?.(FieldValue.delete()))) {
                  delete curr[k];
                } else {
                  curr[k] = v;
                }
              }
              store.set(ref.id, curr);
            });
          },
        };
        const res = await cb(tx);
        if (failOnCommit) throw new Error("Simulated transaction commit failure");
        for (const write of pendingWrites) write();
        return res;
      },
    },
  };
});

import {
  memorySecretsStore,
  clearMemoryMfaStore,
  getUserMfa,
  readAuthSecretsRecord,
  confirmPendingMfaAtomic,
  startReenrollmentAtomic,
  regenerateBackupCodesAtomic,
  updateActiveSlotAtomic,
  verifyAndConsumeMfaTokenAtomicCore,
  disableUserMfa,
  type MfaSlot,
} from "./authSecrets.js";
import { firestore } from "../_core/firestore.js";

describe("authSecrets noMemory test (운영 경로 메모리 배제)", () => {
  const { secret: rawSecret } = generateTotpSecret("nomem@coway.kr", "Coway");
  const enc = encryptSensitiveData(rawSecret);
  const { hashedBackupCodes } = generateBackupCodes(4);
  const baseSlot: MfaSlot = {
    secretEnc: { cipherText: enc.cipherText, iv: enc.iv, authTag: enc.authTag },
    backupCodeHashes: [...hashedBackupCodes],
    lastTotpCounter: 10,
  };

  beforeEach(() => {
    process.env.SENSITIVE_ENVELOPE_KEY = "12345678901234567890123456789012";
    mockAuthSecrets.clear();
    mockUsers.clear();
    clearMemoryMfaStore();
    failOnCommit = false;
  });

  it("(a) 트랜잭션 커밋 실패 시 같은 사용자 조회는 DB 기준 기존 값 유지되고 메모리 영향 0", async () => {
    const openId = "u_commit_fail";
    mockAuthSecrets.set(openId, { active: { ...baseSlot }, pending: null, updatedAt: new Date() });
    mockUsers.set(openId, { openId, mfaEnabled: true });

    failOnCommit = true;
    await expect(updateActiveSlotAtomic(openId, { lastTotpCounter: 99 })).rejects.toThrow("Simulated transaction commit failure");

    const userMfa = await getUserMfa(openId);
    expect(userMfa?.lastTotpCounter).toBe(10);
    expect(memorySecretsStore.has(openId)).toBe(false);
    expect(memorySecretsStore.size).toBe(0);
  });

  it("(b) Firestore 경로 함수 전부 호출 뒤 memorySecretsStore.size === 0 유지", async () => {
    const openId = "u_full_flow";
    mockUsers.set(openId, { openId, mfaEnabled: false });

    await startReenrollmentAtomic(openId, undefined, { ...baseSlot });
    expect(memorySecretsStore.size).toBe(0);

    const token1 = generateSync({ secret: rawSecret });
    const confirmRes = await confirmPendingMfaAtomic(openId, token1);
    expect(confirmRes.success).toBe(true);
    expect(memorySecretsStore.size).toBe(0);

    const record = await getUserMfa(openId);
    expect(record?.enabled).toBe(true);
    expect(memorySecretsStore.size).toBe(0);

    const authRec = await readAuthSecretsRecord(openId);
    expect(authRec.active).not.toBeNull();
    expect(memorySecretsStore.size).toBe(0);

    await updateActiveSlotAtomic(openId, { lastTotpCounter: undefined });
    expect(memorySecretsStore.size).toBe(0);

    const { backupCodes: newRawCodes, hashedBackupCodes: newHashedCodes } = generateBackupCodes(2);
    const regenRes = await regenerateBackupCodesAtomic(openId, token1, newHashedCodes);
    expect(regenRes.success).toBe(true);
    expect(memorySecretsStore.size).toBe(0);

    await firestore.runTransaction(async (tx: any) => {
      const vRes = await verifyAndConsumeMfaTokenAtomicCore(openId, newRawCodes[0], tx);
      expect(vRes.success).toBe(true);
      expect(vRes.usedBackup).toBe(true);
    });
    expect(memorySecretsStore.size).toBe(0);

    await disableUserMfa(openId);
    expect(memorySecretsStore.size).toBe(0);
  });
});
