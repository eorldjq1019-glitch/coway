import { describe, expect, it, vi, beforeEach } from "vitest";

const getAllSpy = vi.fn();
const whereSpy = vi.fn();

const mockUserDocs: Array<{ id: string; openId?: string; name?: string; email?: string }> = [
  { id: "u-doc-1", openId: "openid-1", name: "홍길동", email: "hong@example.com" },
  { id: "u-doc-2", openId: "openid-2", email: "kim@example.com" },
  { id: "u-doc-3", openId: "openid-3" },
  { id: "u-doc-4", openId: "openid-4", name: "이순신" },
];

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      if (colName === "users") {
        return {
          doc: (uid: string) => ({ id: uid }),
          where: (field: string, op: string, values: string[]) => {
            whereSpy(field, op, values);
            return {
              limit: (lim: number) => ({
                get: async () => {
                  const matched = mockUserDocs.filter(
                    (u) => field === "openId" && typeof u.openId === "string" && values.includes(u.openId)
                  );
                  return {
                    docs: matched.slice(0, lim).map((u) => ({
                      id: u.id,
                      data: () => u,
                    })),
                  };
                },
              }),
            };
          },
        };
      }
      return {};
    },
    getAll: async (...refs: Array<{ id: string }>) => {
      getAllSpy(...refs);
      return refs.map((r) => {
        const found = mockUserDocs.find((u) => u.id === r.id);
        return {
          id: r.id,
          exists: Boolean(found),
          data: () => found,
        };
      });
    },
  },
}));

import { buildUserNameMap } from "./db/userNameLookup.js";

describe("userNameLookup - buildUserNameMap 검증", () => {
  beforeEach(() => {
    getAllSpy.mockClear();
    whereSpy.mockClear();
  });

  it("문서 id로 찾으면 id와 openId 둘 다 키로 같은 표시 이름을 매핑한다", async () => {
    const map = await buildUserNameMap(["u-doc-1"]);
    expect(map.get("u-doc-1")).toBe("홍길동");
    expect(map.get("openid-1")).toBe("홍길동");
    expect(getAllSpy).toHaveBeenCalledTimes(1);
    expect(whereSpy).not.toHaveBeenCalled();
  });

  it("문서 id로 못 찾은 openId는 2단계 where openId in 쿼리로 찾아 openId 키로 이름을 매핑한다", async () => {
    const map = await buildUserNameMap(["openid-4"]);
    expect(map.get("openid-4")).toBe("이순신");
    expect(getAllSpy).toHaveBeenCalledTimes(1);
    expect(whereSpy).toHaveBeenCalledTimes(1);
  });

  it("이름이 없으면 이메일, 이메일도 없으면 문서 id를 표시 이름으로 폴백한다", async () => {
    const map = await buildUserNameMap(["u-doc-2", "u-doc-3"]);
    expect(map.get("u-doc-2")).toBe("kim@example.com");
    expect(map.get("openid-2")).toBe("kim@example.com");
    expect(map.get("u-doc-3")).toBe("u-doc-3");
    expect(map.get("openid-3")).toBe("u-doc-3");
  });

  it("빈 배열이면 getAll과 where 어느 것도 호출하지 않는다", async () => {
    const map1 = await buildUserNameMap([]);
    expect(map1.size).toBe(0);
    expect(getAllSpy).not.toHaveBeenCalled();
    expect(whereSpy).not.toHaveBeenCalled();

    const map2 = await buildUserNameMap(["", "   "]);
    expect(map2.size).toBe(0);
    expect(getAllSpy).not.toHaveBeenCalled();
    expect(whereSpy).not.toHaveBeenCalled();
  });

  it("31개 이상의 못 찾은 id는 30개씩 두 번에 나눠 조회한다", async () => {
    const missingIds = Array.from({ length: 35 }, (_, i) => `unknown-open-${i}`);
    await buildUserNameMap(missingIds);
    expect(getAllSpy).toHaveBeenCalledTimes(1);
    expect(whereSpy).toHaveBeenCalledTimes(2);
    expect(whereSpy).toHaveBeenNthCalledWith(1, "openId", "in", missingIds.slice(0, 30));
    expect(whereSpy).toHaveBeenNthCalledWith(2, "openId", "in", missingIds.slice(30));
  });

  it("nameOnly: true 이고 users 문서에 name 없이 email 만 있으면 맵에 그 id 가 없다 (문서 id 조회)", async () => {
    const map = await buildUserNameMap(["u-doc-2"], { nameOnly: true });
    expect(map.has("u-doc-2")).toBe(false);
    expect(map.get("u-doc-2")).toBeUndefined();
  });

  it("nameOnly: true 이고 users 문서에 name 없이 email 만 있으면 맵에 그 id 가 없다 (openId 2단계 조회)", async () => {
    const map = await buildUserNameMap(["openid-2"], { nameOnly: true });
    expect(map.has("openid-2")).toBe(false);
    expect(map.get("openid-2")).toBeUndefined();
  });

  it("nameOnly: true 이고 name 이 있으면 정상 매핑한다", async () => {
    const map = await buildUserNameMap(["u-doc-1", "openid-4"], { nameOnly: true });
    expect(map.get("u-doc-1")).toBe("홍길동");
    expect(map.get("openid-1")).toBe("홍길동");
    expect(map.get("openid-4")).toBe("이순신");
  });

  it("options 없이 name 없고 email 만 있으면 기존대로 이메일이 이름으로 매핑된다 (회귀 방지)", async () => {
    const map = await buildUserNameMap(["u-doc-2"]);
    expect(map.get("u-doc-2")).toBe("kim@example.com");
    expect(map.get("openid-2")).toBe("kim@example.com");
  });
});
