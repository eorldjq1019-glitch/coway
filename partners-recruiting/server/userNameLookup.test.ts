import { describe, it, expect, vi, beforeEach } from "vitest";
import { USERS } from "../shared/collections.js";

type MockUserDoc = { id: string; name?: string; openId?: string };

const { store, mockFirestore, spies } = vi.hoisted(() => {
  const store: Record<string, MockUserDoc[]> = {};
  const spies = {
    docGet: vi.fn(),
    whereGet: vi.fn(),
  };

  const mockFirestore = {
    collection: (colName: string) => ({
      doc: (docId: string) => ({
        get: async () => {
          spies.docGet(docId);
          const found = (store[colName] ?? []).find((d) => d.id === docId);
          return {
            exists: Boolean(found),
            id: docId,
            data: () => (found ? { name: found.name, openId: found.openId } : undefined),
          };
        },
      }),
      where: (field: string, op: string, val: unknown) => ({
        limit: (_n: number) => ({
          get: async () => {
            spies.whereGet(field, op, val);
            let docs = store[colName] ?? [];
            if (op === "==") docs = docs.filter((d) => (d as Record<string, unknown>)[field] === val);
            return {
              empty: docs.length === 0,
              docs: docs.map((d) => ({
                id: d.id,
                data: () => ({ name: d.name, openId: d.openId }),
              })),
            };
          },
        }),
      }),
    }),
  };

  return { store, mockFirestore, spies };
});

vi.mock("./_core/firestore.js", () => ({ firestore: mockFirestore }));

import { lookupUserName } from "./db/userNameLookup.js";

describe("lookupUserName", () => {
  beforeEach(() => {
    store[USERS] = [];
    spies.docGet.mockClear();
    spies.whereGet.mockClear();
  });

  it("case 1: 문서 id로 찾으면 그 이름 반환 (openId 쿼리는 호출되지 않음)", async () => {
    store[USERS] = [
      { id: "doc-user-1", name: "김상담", openId: "openid-kim" },
    ];
    const name = await lookupUserName("doc-user-1");
    expect(name).toBe("김상담");
    expect(spies.docGet).toHaveBeenCalledWith("doc-user-1");
    expect(spies.whereGet).not.toHaveBeenCalled();
  });

  it("case 2: 문서 id로 없고 openId로 찾으면 그 이름 반환", async () => {
    store[USERS] = [
      { id: "doc-different-id", name: "이담당", openId: "openid-lee" },
    ];
    const name = await lookupUserName("openid-lee");
    expect(name).toBe("이담당");
    expect(spies.docGet).toHaveBeenCalledWith("openid-lee");
    expect(spies.whereGet).toHaveBeenCalledWith("openId", "==", "openid-lee");
  });

  it("case 3: 둘 다 없으면 null 반환", async () => {
    store[USERS] = [
      { id: "doc-existing", name: "박직원", openId: "openid-park" },
    ];
    const name = await lookupUserName("non-existent-user");
    expect(name).toBeNull();
    expect(spies.docGet).toHaveBeenCalledWith("non-existent-user");
    expect(spies.whereGet).toHaveBeenCalledWith("openId", "==", "non-existent-user");
  });

  it("case 4: null·undefined·'' 은 쿼리 없이 null 반환", async () => {
    expect(await lookupUserName(null)).toBeNull();
    expect(await lookupUserName(undefined)).toBeNull();
    expect(await lookupUserName("")).toBeNull();
    expect(spies.docGet).not.toHaveBeenCalled();
    expect(spies.whereGet).not.toHaveBeenCalled();
  });
});
