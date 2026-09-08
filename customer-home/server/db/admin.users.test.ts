import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUsersStore = new Map<string, any>();

vi.mock("../_core/firestore.js", () => {
  return {
    firestore: {
      collection: vi.fn((colName: string) => {
        if (colName === "users") {
          const createQuery = (filters: Array<{ field: string; op: string; val: any }> = []) => ({
            where: vi.fn((field: string, op: string, val: any) => {
              return createQuery([...filters, { field, op, val }]);
            }),
            limit: vi.fn(() => createQuery(filters)),
            orderBy: vi.fn(() => createQuery(filters)),
            get: vi.fn(async () => {
              let entries = Array.from(mockUsersStore.entries());
              for (const f of filters) {
                if (f.op === "==") {
                  entries = entries.filter(([_, d]) => d[f.field] === f.val);
                } else if (f.op === "in" && Array.isArray(f.val)) {
                  entries = entries.filter(([_, d]) => f.val.includes(d[f.field]));
                }
              }
              const docs = entries.map(([id, data]) => ({
                id,
                data: () => data,
                ref: {
                  update: vi.fn(async (updateData: any) => {
                    const current = mockUsersStore.get(id) || {};
                    mockUsersStore.set(id, { ...current, ...updateData });
                  }),
                },
              }));
              return { empty: docs.length === 0, docs, size: docs.length };
            }),
          });

          return {
            ...createQuery(),
            doc: vi.fn((docId: string) => ({
              get: vi.fn(async () => ({
                exists: mockUsersStore.has(docId),
                id: docId,
                data: () => mockUsersStore.get(docId),
              })),
              set: vi.fn(async (data: any, options?: { merge?: boolean }) => {
                if (options?.merge && mockUsersStore.has(docId)) {
                  mockUsersStore.set(docId, { ...mockUsersStore.get(docId), ...data });
                } else {
                  mockUsersStore.set(docId, { ...data });
                }
              }),
              update: vi.fn(async (data: any) => {
                const current = mockUsersStore.get(docId) || {};
                mockUsersStore.set(docId, { ...current, ...data });
              }),
            })),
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

import { upsertUser, listUsers } from "./admin.users.js";

describe("admin.users upsert and duplicate detection", () => {
  beforeEach(() => {
    mockUsersStore.clear();
    listUsers.clearCache();
  });

  it("ensures exactly 1 doc exists when upsertUser is called twice with the same openId", async () => {
    await upsertUser({
      openId: "kakao:12345",
      name: "홍길동",
      email: "gildong@example.com",
      role: "agent",
    });

    expect(mockUsersStore.size).toBe(1);
    expect(mockUsersStore.has("kakao:12345")).toBe(true);
    expect(mockUsersStore.get("kakao:12345").name).toBe("홍길동");

    await upsertUser({
      openId: "kakao:12345",
      name: "홍길동(수정)",
      email: "gildong@example.com",
      role: "manager",
    });

    expect(mockUsersStore.size).toBe(1);
    expect(mockUsersStore.has("kakao:12345")).toBe(true);
    expect(mockUsersStore.get("kakao:12345").name).toBe("홍길동(수정)");
    expect(mockUsersStore.get("kakao:12345").role).toBe("manager");
  });

  it("throws error when openId is missing", async () => {
    await expect(upsertUser({ openId: "" } as any)).rejects.toThrow(
      "User openId is required for upsert"
    );
  });

  it("detects duplicate emails across different openIds in listUsers", async () => {
    mockUsersStore.set("kakao:1", {
      openId: "kakao:1",
      name: "User 1",
      email: "dup@example.com",
      role: "agent",
      createdAt: { toDate: () => new Date() },
      updatedAt: { toDate: () => new Date() },
      lastSignedIn: { toDate: () => new Date() },
    });
    mockUsersStore.set("kakao:2", {
      openId: "kakao:2",
      name: "User 2",
      email: "dup@example.com",
      role: "manager",
      createdAt: { toDate: () => new Date() },
      updatedAt: { toDate: () => new Date() },
      lastSignedIn: { toDate: () => new Date() },
    });
    mockUsersStore.set("kakao:3", {
      openId: "kakao:3",
      name: "User 3",
      email: "unique@example.com",
      role: "agent",
      createdAt: { toDate: () => new Date() },
      updatedAt: { toDate: () => new Date() },
      lastSignedIn: { toDate: () => new Date() },
    });

    const users = await listUsers();
    const dup1 = users.find((u) => u.openId === "kakao:1");
    const dup2 = users.find((u) => u.openId === "kakao:2");
    const uniq = users.find((u) => u.openId === "kakao:3");

    expect(dup1?.duplicateEmail).toBe(true);
    expect(dup2?.duplicateEmail).toBe(true);
    expect(uniq?.duplicateEmail).toBe(false);
  });
});
