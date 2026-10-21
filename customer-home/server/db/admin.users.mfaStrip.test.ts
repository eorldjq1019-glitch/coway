import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUsersStore = new Map<string, any>();
const mockAuthSecretsStore = new Map<string, any>();

vi.mock("../_core/firestore.js", () => {
  return {
    firestore: {
      collection: vi.fn((colName: string) => {
        const store = colName === "authSecrets" ? mockAuthSecretsStore : mockUsersStore;
        return {
          doc: vi.fn((docId: string) => ({
            id: docId,
            get: vi.fn(async () => ({
              id: docId,
              exists: store.has(docId),
              data: () => store.get(docId),
              ref: {
                id: docId,
                delete: vi.fn(async () => { store.delete(docId); }),
                update: vi.fn(async (patch: any) => {
                  const curr = store.get(docId) || {};
                  store.set(docId, { ...curr, ...patch });
                }),
              },
            })),
            delete: vi.fn(async () => { store.delete(docId); }),
            update: vi.fn(async (patch: any) => {
              const curr = store.get(docId) || {};
              store.set(docId, { ...curr, ...patch });
            }),
          })),
          where: vi.fn((field: string, op: string, val: any) => ({
            limit: vi.fn(() => ({
              get: vi.fn(async () => {
                const entries = Array.from(store.entries()).filter(([_, d]) => d[field] === val);
                return {
                  empty: entries.length === 0,
                  docs: entries.map(([id, d]) => ({
                    id,
                    exists: true,
                    data: () => d,
                    ref: {
                      id,
                      delete: vi.fn(async () => { store.delete(id); }),
                      update: vi.fn(async (patch: any) => {
                        const curr = store.get(id) || {};
                        store.set(id, { ...curr, ...patch });
                      }),
                    },
                  })),
                };
              }),
            })),
            get: vi.fn(async () => {
              const entries = Array.from(store.entries()).filter(([_, d]) => d[field] === val);
              return {
                empty: entries.length === 0,
                docs: entries.map(([id, d]) => ({
                  id,
                  exists: true,
                  data: () => d,
                  ref: {
                    id,
                    delete: vi.fn(async () => { store.delete(id); }),
                    update: vi.fn(async (patch: any) => {
                      const curr = store.get(id) || {};
                      store.set(id, { ...curr, ...patch });
                    }),
                  },
                })),
              };
            }),
          })),
        };
      }),
    },
  };
});

import { getUserByOpenId, purgeUser } from "./admin.users.js";

describe("admin.users mfa strip & authSecrets purge", () => {
  beforeEach(() => {
    mockUsersStore.clear();
    mockAuthSecretsStore.clear();
  });

  it("getUserByOpenId removes mfa key and preserves sessionVersion: 2", async () => {
    mockUsersStore.set("u_strip_1", {
      openId: "user_strip_1",
      email: "strip@coway.test",
      role: "manager",
      sessionVersion: 2,
      createdAt: { toDate: () => new Date() },
      updatedAt: { toDate: () => new Date() },
      lastSignedIn: { toDate: () => new Date() },
      mfa: {
        secretEnc: { cipherText: "secret-cipher", iv: "iv-1", authTag: "tag-1" },
        enabled: true,
        backupCodeHashes: ["h1"],
      },
    });

    const user = await getUserByOpenId("user_strip_1");
    expect(user).toBeDefined();
    expect((user as any).mfa).toBeUndefined();
    expect(user?.sessionVersion).toBe(2);
    expect(user?.mfaEnabled).toBe(true);
  });

  it("(h) user with {mfaEnabled: false, mfa: {enabled: true}} returns mfaEnabled: true", async () => {
    mockUsersStore.set("u_h_1", {
      openId: "user_h_1",
      email: "h@coway.test",
      role: "manager",
      sessionVersion: 1,
      mfaEnabled: false,
      createdAt: { toDate: () => new Date() },
      updatedAt: { toDate: () => new Date() },
      lastSignedIn: { toDate: () => new Date() },
      mfa: {
        secretEnc: { cipherText: "secret-h", iv: "iv-h", authTag: "tag-h" },
        enabled: true,
        backupCodeHashes: ["h1"],
      },
    });

    const user = await getUserByOpenId("user_h_1");
    expect(user).toBeDefined();
    expect((user as any).mfa).toBeUndefined();
    expect(user?.mfaEnabled).toBe(true);
  });

  it("purgeUser in hard_delete mode deletes authSecrets doc", async () => {
    mockUsersStore.set("u_purge_hard", {
      openId: "user_purge_hard",
      email: "purge_hard@coway.test",
      role: "agent",
      createdAt: { toDate: () => new Date() },
      updatedAt: { toDate: () => new Date() },
      lastSignedIn: { toDate: () => new Date() },
    });
    mockAuthSecretsStore.set("user_purge_hard", {
      active: { secretEnc: { cipherText: "c", iv: "i", authTag: "t" }, backupCodeHashes: ["h"] },
    });

    expect(mockAuthSecretsStore.has("user_purge_hard")).toBe(true);
    expect(mockUsersStore.has("u_purge_hard")).toBe(true);

    await purgeUser("user_purge_hard", "hard_delete");
    expect(mockAuthSecretsStore.has("user_purge_hard")).toBe(false);
    expect(mockUsersStore.has("u_purge_hard")).toBe(false);
  });

  it("purgeUser in anonymize mode deletes authSecrets doc and deletes users.mfa", async () => {
    mockUsersStore.set("u_purge_anon", {
      openId: "user_purge_anon",
      email: "purge_anon@coway.test",
      role: "agent",
      mfa: { enabled: true },
      createdAt: { toDate: () => new Date() },
      updatedAt: { toDate: () => new Date() },
      lastSignedIn: { toDate: () => new Date() },
    });
    mockAuthSecretsStore.set("user_purge_anon", {
      active: { secretEnc: { cipherText: "c", iv: "i", authTag: "t" }, backupCodeHashes: ["h"] },
    });

    expect(mockAuthSecretsStore.has("user_purge_anon")).toBe(true);
    await purgeUser("user_purge_anon", "anonymize");
    expect(mockAuthSecretsStore.has("user_purge_anon")).toBe(false);

    const updatedUser = mockUsersStore.get("u_purge_anon");
    expect(updatedUser.isPurged).toBe(true);
    expect(updatedUser.name).toBe("***");
    expect(updatedUser.mfaEnabled).toBe(false);
  });
});
