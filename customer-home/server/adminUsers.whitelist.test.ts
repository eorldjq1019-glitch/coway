import { describe, it, expect, vi, beforeEach } from "vitest";
import { appRouter } from "./routers.js";
import { listUsers } from "./db/admin.users.js";

const mockUsersStore = new Map<string, any>();

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: vi.fn((colName: string) => {
        if (colName === "users") {
          const makeQuery = () => ({
            where: vi.fn(() => makeQuery()),
            limit: vi.fn(() => makeQuery()),
            get: vi.fn(async () => {
              const docs = Array.from(mockUsersStore.entries()).map(([id, data]) => ({
                id,
                data: () => data,
              }));
              return { empty: docs.length === 0, docs };
            }),
          });
          return {
            doc: vi.fn((docId: string) => ({
              get: vi.fn(async () => ({
                exists: mockUsersStore.has(docId),
                id: docId,
                data: () => mockUsersStore.get(docId),
              })),
            })),
            where: vi.fn(() => makeQuery()),
            limit: vi.fn(() => makeQuery()),
            get: vi.fn(async () => {
              const docs = Array.from(mockUsersStore.entries()).map(([id, data]) => ({
                id,
                data: () => data,
              }));
              return { empty: docs.length === 0, docs };
            }),
          };
        }
        return {
          where: vi.fn(() => ({ get: vi.fn(async () => ({ empty: true, docs: [] })) })),
          doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })) })),
        };
      }),
    },
  };
});

describe("admin.listUsers Whitelist & MFA Secret Leaks Prevention", () => {
  beforeEach(() => {
    mockUsersStore.clear();
    (listUsers as any).clearCache();
  });

  it("1. mfa 필드가 있는 사용자 3명을 저장 후 listUsers() 응답 JSON에 secretEnc·backupCodeHashes·cipherText가 0건이어야 한다", async () => {
    mockUsersStore.set("u1", {
      openId: "user-pres",
      name: "대표관리자",
      email: "pres@coway.test",
      role: "president",
      phone: "010-1111-2222",
      branchId: "gangnam",
      createdAt: new Date("2026-09-01T00:00:00Z"),
      approvedAt: new Date("2026-09-01T01:00:00Z"),
      mfa: {
        secretEnc: { cipherText: "cipher-pres-secret", iv: "iv-pres", authTag: "tag-pres" },
        backupCodeHashes: ["hash-p1", "hash-p2"],
        lastTotpCounter: 1001,
        enabled: true,
      },
    });

    mockUsersStore.set("u2", {
      openId: "user-mgr",
      name: "지점관리자",
      email: "mgr@coway.test",
      role: "manager",
      phone: "010-3333-4444",
      branchId: "gangnam",
      createdAt: new Date("2026-09-02T00:00:00Z"),
      approvedAt: new Date("2026-09-02T01:00:00Z"),
      mfa: {
        secretEnc: { cipherText: "cipher-mgr-secret", iv: "iv-mgr", authTag: "tag-mgr" },
        backupCodeHashes: ["hash-m1"],
        lastTotpCounter: 2002,
        enabled: true,
      },
    });

    mockUsersStore.set("u3", {
      openId: "user-agent",
      name: "상담원",
      email: "agent@coway.test",
      role: "agent",
      phone: "010-5555-6666",
      branchId: "gangnam",
      createdAt: new Date("2026-09-03T00:00:00Z"),
      approvedAt: null,
      mfa: {
        secretEnc: { cipherText: "cipher-agent-secret", iv: "iv-agent", authTag: "tag-agent" },
        backupCodeHashes: ["hash-a1", "hash-a2", "hash-a3"],
        lastTotpCounter: 3003,
        enabled: true,
      },
    });

    // DB 직접 호출 검증
    const dbUsers = await listUsers(true);
    expect(dbUsers).toHaveLength(3);

    const dbJson = JSON.stringify(dbUsers);
    expect(dbJson).not.toContain("secretEnc");
    expect(dbJson).not.toContain("backupCodeHashes");
    expect(dbJson).not.toContain("cipherText");
    expect(dbJson).not.toContain("lastTotpCounter");

    // TRPC 라우터 엔드포인트 호출 검증
    const caller = appRouter.createCaller({
      user: { openId: "user-pres", role: "president", branchId: "gangnam" },
      req: { headers: {}, cookies: {} },
      res: { cookie: () => {}, clearCookie: () => {} },
    } as any);

    const trpcUsers = await caller.admin.listUsers();
    expect(trpcUsers).toHaveLength(3);

    const trpcJson = JSON.stringify(trpcUsers);
    expect(trpcJson).not.toContain("secretEnc");
    expect(trpcJson).not.toContain("backupCodeHashes");
    expect(trpcJson).not.toContain("cipherText");
    expect(trpcJson).not.toContain("lastTotpCounter");

    // 화이트리스트 필드는 온전히 보존되어야 함
    expect(trpcUsers[0]).toEqual(expect.objectContaining({
      openId: "user-pres",
      name: "대표관리자",
      email: "pres@coway.test",
      role: "president",
      phone: "010-1111-2222",
      branchId: "gangnam",
      mfaEnabled: true,
    }));
  });
});
