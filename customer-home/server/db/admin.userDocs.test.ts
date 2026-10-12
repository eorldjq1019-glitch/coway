import { describe, it, expect, vi, beforeEach } from "vitest";

const mockUsersStore = new Map<string, any>();

const docRefs = new Map<string, any>();
function getDocRef(docId: string) {
  if (docRefs.has(docId)) return docRefs.get(docId);
  const ref = {
    id: docId,
    get: vi.fn(async () => ({
      exists: mockUsersStore.has(docId),
      id: docId,
      data: () => mockUsersStore.get(docId),
      ref,
    })),
    delete: vi.fn(async () => {
      mockUsersStore.delete(docId);
    }),
  };
  docRefs.set(docId, ref);
  return ref;
}

vi.mock("../_core/firestore.js", () => {
  return {
    firestore: {
      runTransaction: vi.fn(async (fn: (tx: any) => Promise<any>) => {
        const tx = {
          get: vi.fn(async (target: any) => {
            if (typeof target.get === "function") {
              return target.get();
            }
            return target;
          }),
          delete: vi.fn((docRef: any) => {
            if (typeof docRef.delete === "function") {
              return docRef.delete();
            }
          }),
        };
        return fn(tx);
      }),
      collection: vi.fn((colName: string) => {
        if (colName !== "users") return { where: vi.fn(), doc: vi.fn() };
        return {
          where: vi.fn((field: string, op: string, val: any) => ({
            get: vi.fn(async () => {
              const entries = Array.from(mockUsersStore.entries()).filter(([_, d]) => d[field] === val);
              const docs = entries.map(([id, data]) => ({
                id,
                data: () => data,
                ref: getDocRef(id),
              }));
              return { empty: docs.length === 0, docs, size: docs.length };
            }),
          })),
          doc: vi.fn((docId: string) => getDocRef(docId)),
        };
      }),
    },
  };
});

import { removeDuplicateUserDoc } from "./admin.userDocs.js";
import { firestore } from "../_core/firestore.js";

describe("admin.userDocs: removeDuplicateUserDoc", () => {
  beforeEach(() => {
    mockUsersStore.clear();
    docRefs.clear();
    vi.clearAllMocks();
  });

  it("(a) 문서 2개(A: id=open-1, B: id=doc-x, 둘 다 openId=open-1)에서 dropDocId=doc-x -> delete 1회, 대상 doc-x, A는 delete·update 0회", async () => {
    mockUsersStore.set("open-1", { openId: "open-1", name: "기준문서", email: "user@coway.test" });
    mockUsersStore.set("doc-x", { openId: "open-1", name: "중복문서", email: "user@coway.test" });

    const deleteSpy = vi.spyOn(firestore.collection("users").doc("doc-x"), "delete");

    const result = await removeDuplicateUserDoc("open-1", "doc-x");

    expect(result.keptDocIds).toEqual(["open-1"]);
    expect(mockUsersStore.has("open-1")).toBe(true);
    expect(mockUsersStore.has("doc-x")).toBe(false);
    expect(deleteSpy).toHaveBeenCalledTimes(1);
  });

  it("(b) dropDocId=open-1 -> 거부 + delete 0회", async () => {
    mockUsersStore.set("open-1", { openId: "open-1", name: "기준문서", email: "user@coway.test" });
    mockUsersStore.set("doc-x", { openId: "open-1", name: "중복문서", email: "user@coway.test" });

    const deleteSpy = vi.spyOn(firestore.collection("users").doc("open-1"), "delete");

    await expect(removeDuplicateUserDoc("open-1", "open-1")).rejects.toThrow("로그인 ID와 일치하는 기준 문서는 삭제할 수 없습니다.");
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(mockUsersStore.has("open-1")).toBe(true);
    expect(mockUsersStore.has("doc-x")).toBe(true);
  });

  it("(c) 문서 1개뿐 -> 거부 + delete 0회", async () => {
    mockUsersStore.set("open-1", { openId: "open-1", name: "기준문서", email: "user@coway.test" });

    const deleteSpy = vi.spyOn(firestore.collection("users").doc("open-1"), "delete");

    await expect(removeDuplicateUserDoc("open-1", "open-1")).rejects.toThrow();
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(mockUsersStore.size).toBe(1);
  });

  it("(d) dropDocId가 다른 openId 문서 -> 거부 + delete 0회", async () => {
    mockUsersStore.set("open-1", { openId: "open-1", name: "기준문서1", email: "user@coway.test" });
    mockUsersStore.set("doc-x", { openId: "open-1", name: "중복문서1", email: "user@coway.test" });
    mockUsersStore.set("other-doc", { openId: "open-2", name: "다른계정문서", email: "other@coway.test" });

    const deleteSpy = vi.spyOn(firestore.collection("users").doc("other-doc"), "delete");

    await expect(removeDuplicateUserDoc("open-1", "other-doc")).rejects.toThrow("삭제할 문서가 해당 계정의 중복 문서 목록에 존재하지 않습니다.");
    expect(deleteSpy).not.toHaveBeenCalled();
    expect(mockUsersStore.has("other-doc")).toBe(true);
  });

  it("(i) 기준 문서 없이 doc-a·doc-b 두 개만 있을 때 removeDuplicateUserDoc('open-1','doc-a') 1회 실행 후 다시 ('open-1','doc-b') -> 두 번째는 '2개 미만' 거부, doc-b 남음", async () => {
    mockUsersStore.set("doc-a", { openId: "open-1", name: "임의문서A", email: "user@coway.test" });
    mockUsersStore.set("doc-b", { openId: "open-1", name: "임의문서B", email: "user@coway.test" });

    const res1 = await removeDuplicateUserDoc("open-1", "doc-a");
    expect(res1.keptDocIds).toEqual(["doc-b"]);
    expect(mockUsersStore.has("doc-a")).toBe(false);
    expect(mockUsersStore.has("doc-b")).toBe(true);

    const deleteSpyB = vi.spyOn(firestore.collection("users").doc("doc-b"), "delete");
    await expect(removeDuplicateUserDoc("open-1", "doc-b")).rejects.toThrow("정리할 중복 문서가 없습니다(문서가 2개 미만).");
    expect(deleteSpyB).not.toHaveBeenCalled();
    expect(mockUsersStore.has("doc-b")).toBe(true);
  });
});
