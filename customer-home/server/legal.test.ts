import { describe, expect, it, vi, beforeEach } from "vitest";
import * as firebaseToken from "./firebaseToken.js";
import * as adminDb from "./db/admin.js";
import type { TrpcContext } from "./_core/context.js";
import type { User } from "./db.js";

vi.mock("./db/auditLogs.js", async (importOriginal) => ({ ...(await importOriginal<any>()), createAuditLog: vi.fn().mockResolvedValue(undefined) }));

vi.mock("./firebaseToken.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken.js")>();
  return { ...actual, verifyFirebaseIdToken: vi.fn() };
});

// In-memory Firestore mock for legal docs & history subcollections
const mockDocs = new Map<string, any>();
const mockHistories = new Map<string, any[]>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: async (ref: any) => ref.get(),
        set: (ref: any, val: any) => ref.set(val),
        create: (ref: any, val: any) => (ref.create ? ref.create(val) : ref.set(val)),
      };
      return cb(tx);
    },
    collection: (colName: string) => {
      if (colName === "auditLogs") {
        return {
          doc: (id?: string) => ({
            id: id || "mock-audit-id",
            get: async () => ({ exists: false, data: () => undefined }),
            set: async () => {},
            create: async () => {},
          }),
        };
      }
      if (colName !== "legal_docs") return {} as any;
      return {
        doc: (docId: string) => ({
          id: docId,
          get: async () => {
            const data = mockDocs.get(docId);
            return { exists: !!data, data: () => data };
          },
          set: async (val: any) => {
            mockDocs.set(docId, val);
          },
          create: async (val: any) => {
            mockDocs.set(docId, val);
          },
          collection: (subCol: string) => {
            if (subCol !== "history") return {} as any;
            return {
              doc: (_vId: string) => ({
                get: async () => {
                  const list = mockHistories.get(docId) || [];
                  const found = list.find((item) => String(item.version) === String(_vId));
                  return { exists: !!found, data: () => found };
                },
                set: async (item: any) => {
                  const list = mockHistories.get(docId) || [];
                  list.push(item);
                  mockHistories.set(docId, list);
                },
                create: async (item: any) => {
                  const list = mockHistories.get(docId) || [];
                  list.push(item);
                  mockHistories.set(docId, list);
                },
              }),
              orderBy: () => {
                const get = async () => {
                  const list = mockHistories.get(docId) || [];
                  return {
                    docs: list.map((d) => ({ data: () => d })),
                  };
                };
                return { get, limit: () => ({ get }) };
              },
            };
          },
        }),
      };
    },
  },
}));

import { appRouter } from "./routers.js";

function makeContext(token?: string): TrpcContext {
  return {
    user: null,
    req: {
      ip: "127.0.0.1",
      headers: token ? { authorization: `Bearer ${token}` } : {},
    } as unknown as TrpcContext["req"],
    res: {} as TrpcContext["res"],
  };
}

describe("M31: legal.ts 라우터 및 약관 버전 이력 불변 백업 검증", () => {
  const presidentUser: User = {
    id: "user-pres",
    openId: "open-pres",
    email: "pres@coway.test",
    name: "총괄대표",
    role: "president",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  const agentUser: User = {
    id: "user-agent",
    openId: "open-agent",
    email: "agent@coway.test",
    name: "일반상담원",
    role: "agent",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastSignedIn: new Date(),
  };

  function callerAs(user?: User) {
    if (user) {
      vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
        user_id: user.openId,
        email: user.email ?? undefined,
        auth_time: Math.floor(Date.now() / 1000),
      } as never);
      return appRouter.createCaller(makeContext(user.openId));
    }
    return appRouter.createCaller(makeContext());
  }

  beforeEach(() => {
    mockDocs.clear();
    mockHistories.clear();
    vi.spyOn(adminDb, "getUserByOpenId").mockImplementation(async (openId: string) => {
      if (openId === "open-pres") return presidentUser;
      if (openId === "open-agent") return agentUser;
      return undefined;
    });
  });

  it("1. publicProcedure: 누구나 privacy_policy 기본 템플릿을 조회할 수 있다", async () => {
    const caller = callerAs();
    const doc = await caller.legal.get({ docId: "privacy_policy" });

    expect(doc).toBeDefined();
    expect(doc.title).toBe("개인정보처리방침");
    expect(doc.version).toBe(1);
    expect(doc.contentMd).toContain("개인정보");
  });

  it("2. 비인가자(비로그인/일반 상담원)는 legal.update를 호출할 수 없다 (차단)", async () => {
    const guestCaller = callerAs();
    await expect(
      guestCaller.legal.update({
        docId: "privacy_policy",
        contentMd: "## 임의 변경 내용 1234567890",
        effectiveDate: "2026-10-01",
        expectedVersion: 1,
      })
    ).rejects.toThrow();

    const agentCaller = callerAs(agentUser);
    await expect(
      agentCaller.legal.update({
        docId: "privacy_policy",
        contentMd: "## 임의 변경 내용 1234567890",
        effectiveDate: "2026-10-01",
        expectedVersion: 1,
      })
    ).rejects.toThrow();
  });

  it("3. 총괄대표(president)는 약관을 개정할 수 있으며 버전이 1 증가한다", async () => {
    const presCaller = callerAs(presidentUser);

    // 최초 조회(버전 1 시드)
    await presCaller.legal.get({ docId: "terms_of_service" });

    // 개정
    const res = await presCaller.legal.update({
      docId: "terms_of_service",
      contentMd: "## 1. 목적 (개정)\n수정된 이용약관 전문입니다.",
      effectiveDate: "2026-10-01",
      expectedVersion: 1,
    });

    expect(res.success).toBe(true);
    expect(res.doc.version).toBe(2);
    expect(res.doc.effectiveDate).toBe("2026-10-01");
    expect(res.doc.contentMd).toContain("개정");
  });

  it("4. 약관 개정 시 이전 버전이 history 서브컬렉션에 불변 백업된다", async () => {
    const presCaller = callerAs(presidentUser);

    await presCaller.legal.get({ docId: "privacy_policy" });
    await presCaller.legal.update({
      docId: "privacy_policy",
      contentMd: "## 1. 개정된 개인정보처리방침 내용",
      effectiveDate: "2026-10-01",
      expectedVersion: 1,
    });

    const versions = await presCaller.legal.listVersions({ docId: "privacy_policy" });
    expect(versions.length).toBe(1);
    expect(versions[0].version).toBe(1);
    expect(versions[0].archivedAt).toBeDefined();
  });
});
