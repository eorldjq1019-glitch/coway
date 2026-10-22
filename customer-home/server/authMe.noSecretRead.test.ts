import { describe, it, expect, beforeEach, vi } from "vitest";

let authSecretsCallCount = 0;

vi.mock("./_core/env.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./_core/env.js")>();
  return {
    ...actual,
    isTest: () => false,
  };
});

vi.mock("./_core/firestore.js", () => {
  const fakeDoc = {
    exists: false,
    data: () => null,
    ref: { path: "users/mock", id: "mock" },
  };
  return {
    firestore: {
      collection: vi.fn((colName: string) => {
        if (colName === "authSecrets") {
          authSecretsCallCount++;
        }
        return {
          doc: vi.fn(() => ({
            get: vi.fn(async () => fakeDoc),
            set: vi.fn(async () => {}),
            update: vi.fn(async () => {}),
            delete: vi.fn(async () => {}),
          })),
          where: vi.fn(() => ({
            limit: vi.fn(() => ({
              get: vi.fn(async () => ({ empty: true, docs: [] })),
            })),
          })),
        };
      }),
      runTransaction: vi.fn(async (cb: any) => cb({
        get: vi.fn(async () => fakeDoc),
        set: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      })),
    },
  };
});

import { appRouter } from "./routers.js";

function createCaller(user: any) {
  return appRouter.createCaller({
    user,
    req: { headers: {}, cookies: {} },
    res: { cookie: () => {}, clearCookie: () => {} },
  } as any);
}

describe("DS5R: auth.me does not read authSecrets doc and derives MFA status from user fields", () => {
  beforeEach(() => {
    authSecretsCallCount = 0;
  });

  it("(a) 활성 MFA 사용자 (users.mfaEnabled: true, mfaBackupRemaining: 5) -> authSecrets 0회 읽기, mfaEnabled: true, backupCodesRemaining: 5", async () => {
    const userA = {
      id: "u_a",
      openId: "open_a",
      role: "manager" as const,
      mfaEnabled: true,
      mfaBackupRemaining: 5,
    };
    const caller = createCaller(userA);
    const me = await caller.auth.me();

    expect(authSecretsCallCount).toBe(0);
    expect(me?.mfaEnabled).toBe(true);
    expect(me?.backupCodesRemaining).toBe(5);
  });

  it("(b) 옛 사용자 (users.mfa 객체에 enabled: true, backupCodeHashes 3개, mfaEnabled 없음) -> authSecrets 0회 읽기, mfaEnabled: true, backupCodesRemaining: 3", async () => {
    const userB = {
      id: "u_b",
      openId: "open_b",
      role: "manager" as const,
      mfa: {
        enabled: true,
        backupCodeHashes: ["hash1", "hash2", "hash3"],
      },
    };
    const caller = createCaller(userB);
    const me = await caller.auth.me();

    expect(authSecretsCallCount).toBe(0);
    expect(me?.mfaEnabled).toBe(true);
    expect(me?.backupCodesRemaining).toBe(3);
  });

  it("(c) MFA 없는 사용자 -> authSecrets 0회 읽기, mfaEnabled: false, backupCodesRemaining: 0", async () => {
    const userC = {
      id: "u_c",
      openId: "open_c",
      role: "agent" as const,
    };
    const caller = createCaller(userC);
    const me = await caller.auth.me();

    expect(authSecretsCallCount).toBe(0);
    expect(me?.mfaEnabled).toBe(false);
    expect(me?.backupCodesRemaining).toBe(0);
  });

  it("(d) 활성인데 mfaBackupRemaining 필드 없는 사용자 -> authSecrets 0회 읽기, mfaEnabled: true, backupCodesRemaining: null", async () => {
    const userD = {
      id: "u_d",
      openId: "open_d",
      role: "manager" as const,
      mfaEnabled: true,
    };
    const caller = createCaller(userD);
    const me = await caller.auth.me();

    expect(authSecretsCallCount).toBe(0);
    expect(me?.mfaEnabled).toBe(true);
    expect(me?.backupCodesRemaining).toBeNull();
  });
});
