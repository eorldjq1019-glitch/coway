import { describe, expect, it, vi, beforeEach } from "vitest";
import { appRouter } from "../routers.js";
import type { TrpcContext } from "../_core/context.js";
import type { User } from "../db.js";
import * as adminDb from "../db/admin.js";
import * as firebaseToken from "../firebaseToken.js";

vi.mock("../firebaseToken.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../firebaseToken.js")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

function makeContext(token: string): TrpcContext {
  return {
    user: null,
    req: { headers: { authorization: `Bearer ${token}` } } as unknown as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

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

describe("admin dedupe tests (admin.dedupe.test.ts)", () => {
  const presidentUser: User = {
    id: "u-pres", openId: "open-pres", email: "pres@coway.test", role: "president", branchId: "gangnam",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const otherPresidentUser: User = {
    id: "u-other-pres", openId: "open-other-pres", email: "otherpres@coway.test", role: "president", branchId: "gangnam",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const managerUser: User = {
    id: "u-mgr", openId: "open-mgr", email: "mgr@coway.test", role: "manager", branchId: "gangnam",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };
  const agentUser: User = {
    id: "u-agent", openId: "open-agent", email: "agent@coway.test", role: "agent", branchId: "gangnam",
    createdAt: new Date(), updatedAt: new Date(), lastSignedIn: new Date(),
  };

  const users: Record<string, User> = {
    "open-pres": presidentUser,
    "open-other-pres": otherPresidentUser,
    "open-mgr": managerUser,
    "open-agent": agentUser,
  };

  function callerAs(user: User) {
    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: user.openId,
      email: user.email ?? undefined,
      auth_time: Math.floor(Date.now() / 1000),
    } as never);
    return appRouter.createCaller(makeContext(user.openId));
  }

  beforeEach(() => {
    mockUsersStore.clear();
    docRefs.clear();
    vi.restoreAllMocks();
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId: string) => users[openId]);
  });

  it("(e) 대표가 keep=drop=같은 openId + dropDocId -> removeDuplicateUserDoc 1회(users/doc-x delete 1회, users/open-agent delete 0회), purgeUser·mergeDuplicateUsers 0회, 감사 로그 action user.doc_dedupe 1회", async () => {
    mockUsersStore.set("open-agent", { openId: "open-agent", name: "기준상담원", email: "agent@coway.test" });
    mockUsersStore.set("doc-x", { openId: "open-agent", name: "중복상담원", email: "agent@coway.test" });

    const auditSpy = vi.spyOn(adminDb, "createAuditLog").mockResolvedValue();
    const purgeSpy = vi.spyOn(adminDb, "purgeUser").mockResolvedValue();
    const mergeSpy = vi.spyOn(adminDb, "mergeDuplicateUsers").mockResolvedValue();

    const deleteAgentDocSpy = vi.spyOn(getDocRef("open-agent"), "delete");
    const deleteDocXSpy = vi.spyOn(getDocRef("doc-x"), "delete");

    const presCaller = callerAs(presidentUser);
    const res = await presCaller.admin.mergeDuplicateUsers({
      keepOpenId: "open-agent",
      dropOpenId: "open-agent",
      dropDocId: "doc-x",
    });

    expect(res.success).toBe(true);
    expect(deleteDocXSpy).toHaveBeenCalledTimes(1);
    expect(deleteAgentDocSpy).not.toHaveBeenCalled();
    expect(mockUsersStore.has("open-agent")).toBe(true);
    expect(mockUsersStore.has("doc-x")).toBe(false);

    expect(purgeSpy).not.toHaveBeenCalled();
    expect(mergeSpy).not.toHaveBeenCalled();
    expect(auditSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        action: "user.doc_dedupe",
        entityId: "open-agent",
        beforeJson: { dropDocId: "doc-x" },
        afterJson: { keptDocIds: ["open-agent"] },
      })
    );
  });

  it("(f) dropDocId 없이 keep=drop -> BAD_REQUEST + delete 0회", async () => {
    mockUsersStore.set("open-agent", { openId: "open-agent", name: "기준상담원", email: "agent@coway.test" });
    mockUsersStore.set("doc-x", { openId: "open-agent", name: "중복상담원", email: "agent@coway.test" });

    const deleteAgentDocSpy = vi.spyOn(getDocRef("open-agent"), "delete");
    const deleteDocXSpy = vi.spyOn(getDocRef("doc-x"), "delete");
    const presCaller = callerAs(presidentUser);

    await expect(
      presCaller.admin.mergeDuplicateUsers({
        keepOpenId: "open-agent",
        dropOpenId: "open-agent",
      })
    ).rejects.toThrow("동일한 계정은 병합할 수 없습니다.");

    expect(deleteDocXSpy).not.toHaveBeenCalled();
    expect(deleteAgentDocSpy).not.toHaveBeenCalled();
    expect(mockUsersStore.has("open-agent")).toBe(true);
    expect(mockUsersStore.has("doc-x")).toBe(true);
  });

  it("(g) 팀장 -> 권한 거부 + delete 0회", async () => {
    mockUsersStore.set("open-agent", { openId: "open-agent", name: "기준상담원", email: "agent@coway.test" });
    mockUsersStore.set("doc-x", { openId: "open-agent", name: "중복상담원", email: "agent@coway.test" });

    const deleteAgentDocSpy = vi.spyOn(getDocRef("open-agent"), "delete");
    const deleteDocXSpy = vi.spyOn(getDocRef("doc-x"), "delete");
    const managerCaller = callerAs(managerUser);

    await expect(
      managerCaller.admin.mergeDuplicateUsers({
        keepOpenId: "open-agent",
        dropOpenId: "open-agent",
        dropDocId: "doc-x",
      })
    ).rejects.toThrow("사장님(대표) 이상의 권한이 필요합니다.");

    expect(deleteDocXSpy).not.toHaveBeenCalled();
    expect(deleteAgentDocSpy).not.toHaveBeenCalled();
    expect(mockUsersStore.has("open-agent")).toBe(true);
    expect(mockUsersStore.has("doc-x")).toBe(true);
  });

  it("(h) 대상 계정이 대표(동급) -> FORBIDDEN + delete 0회", async () => {
    mockUsersStore.set("open-other-pres", { openId: "open-other-pres", name: "다른대표", email: "otherpres@coway.test" });
    mockUsersStore.set("doc-x", { openId: "open-other-pres", name: "중복대표문서", email: "otherpres@coway.test" });

    const deletePresDocSpy = vi.spyOn(getDocRef("open-other-pres"), "delete");
    const deleteDocXSpy = vi.spyOn(getDocRef("doc-x"), "delete");
    const presCaller = callerAs(presidentUser);

    await expect(
      presCaller.admin.mergeDuplicateUsers({
        keepOpenId: "open-other-pres",
        dropOpenId: "open-other-pres",
        dropDocId: "doc-x",
      })
    ).rejects.toThrow("자신과 동급이거나 상위 등급 사용자는 병합할 수 없습니다.");

    expect(deleteDocXSpy).not.toHaveBeenCalled();
    expect(deletePresDocSpy).not.toHaveBeenCalled();
    expect(mockUsersStore.has("open-other-pres")).toBe(true);
    expect(mockUsersStore.has("doc-x")).toBe(true);
  });
});
