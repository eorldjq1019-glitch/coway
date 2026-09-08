import { describe, it, expect, vi, beforeEach } from "vitest";

/**
 * 승인 센터에서 승인·거절을 눌러도 대기자가 목록에 그대로 남던 문제의 회귀 테스트.
 *
 * 두 가지 원인이 있었다.
 * 1) `openId` 필드가 없는 옛 사용자 문서. 화면은 문서 ID를 openId로 대신 보내는데
 *    `getUserByOpenId`는 필드로만 찾아서 "존재하지 않는 사용자"로 끝났다.
 * 2) 같은 사람의 문서가 둘(중복 이메일). `limit(1)`이라 한 쪽만 바뀌고
 *    나머지가 계속 pending으로 남아 목록에 다시 나타났다.
 */

type Doc = Record<string, any>;
const store = new Map<string, Doc>();
const updates: Array<{ id: string; patch: Doc }> = [];

function makeDoc(id: string) {
  return {
    id,
    data: () => store.get(id),
    ref: {
      update: vi.fn(async (patch: Doc) => {
        updates.push({ id, patch });
        store.set(id, { ...store.get(id), ...patch });
      }),
    },
  };
}

/** where/limit을 실제로 지키는 목. 기존 목은 필터를 무시해서 이 버그를 못 잡는다. */
function makeQuery(filters: Array<[string, any]>, lim: number | null) {
  return {
    where: (field: string, _op: string, value: any) => makeQuery([...filters, [field, value]], lim),
    limit: (n: number) => makeQuery(filters, n),
    get: async () => {
      let ids = Array.from(store.keys()).filter((id) =>
        filters.every(([field, value]) => store.get(id)?.[field] === value),
      );
      if (lim !== null) ids = ids.slice(0, lim);
      const docs = ids.map(makeDoc);
      return { empty: docs.length === 0, docs, size: docs.length };
    },
  };
}

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => {
      if (name !== "users") {
        return { ...makeQuery([], null), doc: () => ({ get: async () => ({ exists: false }) }), add: vi.fn() };
      }
      return {
        ...makeQuery([], null),
        doc: (id: string) => ({
          get: async () => ({ exists: store.has(id), id, data: () => store.get(id), ref: makeDoc(id).ref }),
          set: vi.fn(),
          ref: makeDoc(id).ref,
          update: makeDoc(id).ref.update,
        }),
      };
    },
  },
}));

vi.mock("./_core/env.js", () => ({ ENV: { ownerOpenId: null, isProduction: false } }));

const { getUserByOpenId, updateUserRole, listUsers } = await import("./db/admin.users.js");

beforeEach(() => {
  store.clear();
  updates.length = 0;
  (listUsers as any).clearCache();
});

describe("승인 센터: 승인·거절이 목록에서 사라지지 않던 문제", () => {
  it("1. openId 필드가 없는 옛 문서도 문서 ID로 찾아낸다", async () => {
    // 화면은 openId가 없으면 문서 ID를 대신 보낸다(toPublicUser의 폴백).
    store.set("uid-legacy", { email: "1515@gmail.com", role: "pending", name: null });

    const found = await getUserByOpenId("uid-legacy");
    expect(found).toBeDefined();
    expect(found?.email).toBe("1515@gmail.com");
  });

  it("2. openId 필드가 없는 문서도 권한이 실제로 바뀐다", async () => {
    store.set("uid-legacy", { email: "1515@gmail.com", role: "pending" });

    await updateUserRole("uid-legacy", "agent");
    expect(store.get("uid-legacy")?.role).toBe("agent");
  });

  it("3. 같은 사람 문서가 둘이면 둘 다 바꾼다 (중복 이메일 계정)", async () => {
    // 고객앱과 파트너스앱이 같은 users 컬렉션을 쓰면서 한 사람에 문서가 둘 생길 수 있다.
    store.set("doc-a", { openId: "uid-dup", email: "1515@gmail.com", role: "pending" });
    store.set("doc-b", { openId: "uid-dup", email: "1515@gmail.com", role: "pending" });

    await updateUserRole("uid-dup", "agent");

    // 하나만 바꾸면 나머지가 계속 "승인 대기"로 목록에 남는다.
    expect(store.get("doc-a")?.role).toBe("agent");
    expect(store.get("doc-b")?.role).toBe("agent");
  });

  it("4. 거절도 마찬가지로 문서 전부에 적용된다", async () => {
    store.set("doc-a", { openId: "uid-dup", role: "pending" });
    store.set("doc-b", { openId: "uid-dup", role: "pending" });

    await updateUserRole("uid-dup", "rejected");

    expect(store.get("doc-a")?.role).toBe("rejected");
    expect(store.get("doc-b")?.role).toBe("rejected");
  });

  it("5. 개발자 계정 보호는 그대로 유지된다", async () => {
    store.set("uid-dev", { openId: "uid-dev", role: "super_admin" });
    await expect(updateUserRole("uid-dev", "agent")).rejects.toThrow("개발자");
  });

  it("6. 문서가 둘인데 한쪽이 개발자면 아무것도 바꾸지 않는다", async () => {
    store.set("doc-a", { openId: "uid-dup", role: "pending" });
    store.set("doc-b", { openId: "uid-dup", role: "super_admin" });

    await expect(updateUserRole("uid-dup", "agent")).rejects.toThrow("개발자");
    expect(store.get("doc-a")?.role).toBe("pending");
  });

  it("7. 없는 사용자는 여전히 실패한다", async () => {
    await expect(updateUserRole("uid-missing", "agent")).rejects.toThrow("User not found");
    expect(await getUserByOpenId("uid-missing")).toBeUndefined();
  });
});
