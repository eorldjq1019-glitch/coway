import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUsersStore = new Map<string, any>();
const mockConsultationsStore = new Map<string, any>();
const mockAuditLogsStore = new Map<string, any>();

vi.mock("../_core/firestore.js", () => {
  return {
    firestore: {
      batch: vi.fn(() => ({
        update: vi.fn((ref: any, data: any) => {
          if (ref?.update) ref.update(data);
        }),
        commit: vi.fn(async () => {}),
      })),
      collection: vi.fn((colName: string) => {
        const getStore = () => {
          if (colName === "users") return mockUsersStore;
          if (colName === "consultationRequests") return mockConsultationsStore;
          if (colName === "auditLogs") return mockAuditLogsStore;
          return new Map<string, any>();
        };

        const createQuery = (filters: Array<{ field: string; op: string; val: any }> = []) => ({
          where: vi.fn((field: string, op: string, val: any) => {
            return createQuery([...filters, { field, op, val }]);
          }),
          limit: vi.fn(() => createQuery(filters)),
          orderBy: vi.fn(() => createQuery(filters)),
          get: vi.fn(async () => {
            const store = getStore();
            let entries = Array.from(store.entries());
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
                id,
                update: vi.fn(async (updateData: any) => {
                  const current = store.get(id) || {};
                  store.set(id, { ...current, ...updateData });
                }),
                delete: vi.fn(async () => {
                  store.delete(id);
                }),
              },
            }));
            return { empty: docs.length === 0, docs, size: docs.length };
          }),
        });

        return {
          ...createQuery(),
          doc: vi.fn((docId: string) => {
            const store = getStore();
            const docRef = {
              id: docId,
              get: vi.fn(async () => ({
                exists: store.has(docId),
                id: docId,
                ref: docRef,
                data: () => store.get(docId),
              })),
              set: vi.fn(async (data: any, options?: { merge?: boolean }) => {
                if (options?.merge && store.has(docId)) {
                  store.set(docId, { ...store.get(docId), ...data });
                } else {
                  store.set(docId, { ...data });
                }
              }),
              update: vi.fn(async (data: any) => {
                const current = store.get(docId) || {};
                store.set(docId, { ...current, ...data });
              }),
              delete: vi.fn(async () => {
                store.delete(docId);
              }),
            };
            return docRef;
          }),
        };
      }),
    },
  };
});

import { upsertUser, listUsers, purgeUser, mergeDuplicateUsers, bumpSessionVersion } from "./admin.users.js";

describe("admin.users upsert and duplicate detection", () => {
  beforeEach(() => {
    mockUsersStore.clear();
    mockConsultationsStore.clear();
    mockAuditLogsStore.clear();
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

  it("hard_delete가 openId 필드 없는 옛 문서(문서 ID로만 존재)도 지운다", async () => {
    mockUsersStore.set("legacy_doc_user", {
      name: "옛날직원",
      email: "legacy@example.com",
      role: "agent",
      createdAt: { toDate: () => new Date() },
      updatedAt: { toDate: () => new Date() },
      lastSignedIn: { toDate: () => new Date() },
    });

    expect(mockUsersStore.has("legacy_doc_user")).toBe(true);
    await purgeUser("legacy_doc_user", "hard_delete");
    expect(mockUsersStore.has("legacy_doc_user")).toBe(false);
  });

  it("anonymize 후 listUsers에 이름·이메일이 남지 않는다", async () => {
    mockUsersStore.set("active_staff", {
      openId: "active_staff",
      name: "김민수",
      email: "minsu@coway.test",
      phone: "010-1234-5678",
      role: "agent",
      createdAt: { toDate: () => new Date() },
      updatedAt: { toDate: () => new Date() },
      lastSignedIn: { toDate: () => new Date() },
    });

    await purgeUser("active_staff", "anonymize");
    const users = await listUsers(true, true);
    const target = users.find((u) => u.openId === "active_staff");
    expect(target).toBeDefined();
    expect(target?.name).toBe("***");
    expect(target?.email).toBeNull();
    expect(target?.phone).toBeNull();
    expect(target?.role).toBe("resigned");
  });

  it("mergeDuplicateUsers가 assigneeId를 옮긴다", async () => {
    mockUsersStore.set("keep_open_id", {
      openId: "keep_open_id",
      email: "dup@coway.test",
      name: null,
      phone: null,
      role: "agent",
      createdAt: { toDate: () => new Date() },
      updatedAt: { toDate: () => new Date() },
      lastSignedIn: { toDate: () => new Date() },
    });
    mockUsersStore.set("drop_open_id", {
      openId: "drop_open_id",
      email: "dup@coway.test",
      name: "이이름",
      phone: "010-8888-9999",
      branchId: "branch_gangnam",
      role: "agent",
      createdAt: { toDate: () => new Date() },
      updatedAt: { toDate: () => new Date() },
      lastSignedIn: { toDate: () => new Date() },
    });

    mockConsultationsStore.set("req_101", {
      id: "req_101",
      assigneeId: "drop_open_id",
      customerName: "박고객",
    });

    await mergeDuplicateUsers("keep_open_id", "drop_open_id");

    expect(mockConsultationsStore.get("req_101")?.assigneeId).toBe("keep_open_id");
    expect(mockUsersStore.has("drop_open_id")).toBe(false);
    const keepDoc = mockUsersStore.get("keep_open_id");
    expect(keepDoc?.name).toBe("이이름");
    expect(keepDoc?.phone).toBe("010-8888-9999");
    expect(keepDoc?.branchId).toBe("branch_gangnam");
  });

  describe("bumpSessionVersion", () => {
    it("(a) 없는 사용자 -> rejects.toMatchObject({ code: 'NOT_FOUND' }) 및 update 0회", async () => {
      await expect(bumpSessionVersion("non_existent_user")).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
      expect(mockUsersStore.has("non_existent_user")).toBe(false);
    });

    it("(b) 있는 사용자 sessionVersion:3 -> 반환 4, update 인자에 sessionVersion:4 및 sessionInvalidatedAt 포함", async () => {
      mockUsersStore.set("target_user", {
        openId: "target_user",
        sessionVersion: 3,
        role: "agent",
      });
      const nextVer = await bumpSessionVersion("target_user");
      expect(nextVer).toBe(4);
      const updated = mockUsersStore.get("target_user");
      expect(updated.sessionVersion).toBe(4);
      expect(typeof updated.sessionInvalidatedAt).toBe("number");
    });
  });
});