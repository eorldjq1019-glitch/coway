import { describe, it, expect, vi, beforeEach } from "vitest";
import { FieldValue } from "firebase-admin/firestore";

const mockAuthSecrets = new Map<string, any>();
const mockUsers = new Map<string, any>();
vi.mock("../_core/env.js", async (orig) => ({ ...(await orig<any>()), isTest: () => false }));

vi.mock("../_core/firestore.js", () => {
  const makeDoc = (store: Map<string, any>, colName: string, id: string) => ({
    id, ref: { id, path: `${colName}/${id}` }, exists: store.has(id), data: () => store.get(id),
  });
  return {
    firestore: {
      collection: (colName: string) => {
        const store = colName === "authSecrets" ? mockAuthSecrets : mockUsers;
        return {
          doc: (id: string) => ({
            id, path: `${colName}/${id}`,
            get: async () => makeDoc(store, colName, id),
            set: async (val: any) => { store.set(id, val); },
            update: async (val: any) => { store.set(id, { ...store.get(id), ...val }); },
            delete: async () => { store.delete(id); },
          }),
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
            const store = ref?.path?.startsWith("authSecrets") ? mockAuthSecrets : mockUsers;
            store.set(ref.id, data);
          },
          update: (ref: any, data: any) => {
            hasWritten = true;
            const store = ref?.path?.startsWith("authSecrets") ? mockAuthSecrets : mockUsers;
            const curr = store.get(ref.id) || {};
            for (const [k, v] of Object.entries(data)) {
              if (v && typeof v === "object" && (v.constructor?.name?.includes("Delete") || (v as any).isEqual?.(FieldValue.delete()))) delete curr[k];
              else curr[k] = v;
            }
            store.set(ref.id, curr);
          },
        };
        return cb(tx);
      },
    },
  };
});

import { validateMfaSlot, getUserMfa, readAuthSecretsRecord, type MfaSlot } from "./authSecrets.js";
import { saveUserMfaEnrollment, updateUserMfaTotpCounter, consumeUserBackupCode, replaceUserBackupCodes, disableUserMfa } from "./userMfa.js";

describe("authSecrets reading and writing", () => {
  const encA = { cipherText: "cipherA", iv: "ivA", authTag: "tagA" };
  const encB = { cipherText: "cipherB", iv: "ivB", authTag: "tagB" };
  const slotA: MfaSlot = { secretEnc: encA, backupCodeHashes: ["h1", "h2"], lastTotpCounter: 10 };

  beforeEach(() => {
    process.env.SENSITIVE_ENVELOPE_KEY = "12345678901234567890123456789012";
    mockAuthSecrets.clear();
    mockUsers.clear();
  });

  it("(a) 새 문서 active 만 -> 새 active 반환", async () => {
    mockAuthSecrets.set("u1", { active: slotA, pending: null, updatedAt: new Date() });
    const m = await getUserMfa("u1");
    expect(m?.enabled).toBe(true); expect(m?.secretEnc.cipherText).toBe("cipherA");
  });

  it("(b) 새 문서 없음·옛 mfa enabled:true -> 옛 값으로 active 반환", async () => {
    mockUsers.set("u2", { openId: "u2", mfa: { ...slotA, enabled: true }, mfaEnabled: true });
    const m = await getUserMfa("u2");
    expect(m?.enabled).toBe(true); expect(m?.secretEnc.cipherText).toBe("cipherA");
  });

  it("(c) 새·옛 둘 다(다름) -> 새 우선", async () => {
    mockAuthSecrets.set("u3", { active: slotA, pending: null });
    mockUsers.set("u3", { openId: "u3", mfa: { secretEnc: encB, enabled: true, backupCodeHashes: ["hb"] } });
    const m = await getUserMfa("u3");
    expect(m?.secretEnc.cipherText).toBe("cipherA");
  });

  it("(d) 둘 다 없음 -> null", async () => {
    expect(await getUserMfa("u4")).toBeNull();
  });

  it("(e) 옛 mfa=null -> null", async () => {
    mockUsers.set("u5", { openId: "u5", mfa: null, mfaEnabled: false });
    expect(await getUserMfa("u5")).toBeNull();
  });

  it("(f) users 를 doc ID 로만 찾는 사용자 -> 레거시 대체 성공", async () => {
    mockUsers.set("u6_doc_id", { mfa: { ...slotA, enabled: true } });
    const m = await getUserMfa("u6_doc_id");
    expect(m?.enabled).toBe(true); expect(m?.secretEnc.cipherText).toBe("cipherA");
  });

  it("(g) 새 문서 active 형식 오류 + 정상 옛 필드 -> 거부(대체 안 함)", async () => {
    mockAuthSecrets.set("u7", { active: { secretEnc: { cipherText: "" } }, pending: null });
    mockUsers.set("u7", { openId: "u7", mfa: { ...slotA, enabled: true } });
    expect(await getUserMfa("u7")).toBeNull();
  });

  it("(h) {mfaEnabled:false, mfa:{enabled:true}} -> 활성", async () => {
    mockUsers.set("u8", { openId: "u8", mfaEnabled: false, mfa: { ...slotA, enabled: true } });
    const m = await getUserMfa("u8");
    expect(m?.enabled).toBe(true);
  });

  it("(i) lastTotpCounter NaN·-1·1.5·'3' 각각 -> 거부", () => {
    for (const bad of [NaN, -1, 1.5, "3"]) {
      expect(validateMfaSlot({ secretEnc: encA, backupCodeHashes: ["h"], lastTotpCounter: bad }, "active", "test")).toBe(false);
    }
  });

  it("(j) backupCodeHashes [null]·['']·문자열 -> 거부", () => {
    for (const bad of [[null], [""], "hash-string"]) {
      expect(validateMfaSlot({ secretEnc: encA, backupCodeHashes: bad }, "active", "test")).toBe(false);
    }
  });

  it("(k) cipherText ''·공백 -> 거부", () => {
    for (const bad of ["", "   "]) {
      expect(validateMfaSlot({ secretEnc: { cipherText: bad, iv: "iv", authTag: "tag" }, backupCodeHashes: ["h"] }, "active", "test")).toBe(false);
    }
  });

  it("(l) active 정상 + pending 손상 -> active 정상, pendingInvalid", async () => {
    mockAuthSecrets.set("u12", { active: slotA, pending: { secretEnc: { cipherText: "" } } });
    const r = await readAuthSecretsRecord("u12");
    expect(r.active).not.toBeNull();
    expect(r.pendingInvalid).toBe(true);
    const m = await getUserMfa("u12");
    expect(m?.enabled).toBe(true);
  });

  it("쓰기 함수: updateUserMfaTotpCounter 지연 이관 시 secretEnc 유실 0 및 users.mfa 삭제", async () => {
    mockUsers.set("u_write_1", { openId: "u_write_1", mfa: { ...slotA, enabled: true }, mfaEnabled: true });
    await updateUserMfaTotpCounter("u_write_1", 99);
    const s = mockAuthSecrets.get("u_write_1");
    expect(s.active.secretEnc).toEqual(encA);
    expect(s.active.lastTotpCounter).toBe(99);
    const u = mockUsers.get("u_write_1");
    expect(u.mfa).toBeUndefined(); expect(u.mfaEnabled).toBe(true);
  });

  it("쓰기 함수: enroll·confirm·backup 소비·backup 교체·disable 이 authSecrets 와 users 갱신", async () => {
    await saveUserMfaEnrollment("u_write_2", "JBSWY3DPEHPK3PXP", ["h1"]);
    expect(mockAuthSecrets.get("u_write_2")?.pending).toBeDefined();

    mockAuthSecrets.set("u_write_3", { active: slotA, pending: null });
    await consumeUserBackupCode("u_write_3", ["h2"]);
    expect(mockAuthSecrets.get("u_write_3")?.active.backupCodeHashes).toEqual(["h2"]);

    await replaceUserBackupCodes("u_write_3", ["new1", "new2"]);
    expect(mockAuthSecrets.get("u_write_3")?.active.backupCodeHashes).toEqual(["new1", "new2"]);

    await disableUserMfa("u_write_3");
    expect(mockAuthSecrets.get("u_write_3")?.active).toBeNull();
  });

  it("(f) users 를 doc ID 로만 찾는 사용자 쓰기 함수 트랜잭션 읽기-쓰기 순서 통과", async () => {
    mockUsers.set("doc_only_u", { mfa: { ...slotA, enabled: true } });
    await updateUserMfaTotpCounter("doc_only_u", 101);
    expect(mockAuthSecrets.get("doc_only_u")?.active.lastTotpCounter).toBe(101);
  });
});
