import { describe, expect, it, vi, beforeEach } from "vitest";
import { computePhoneHash } from "./db/leadCrypto.js";
import { openLeadToken, sealLeadToken } from "./db/leadTokenSeal.js";
import { hashLeadToken } from "../shared/tokenHash.js";

// In-memory store for consultation requests
let mockDb: Record<string, any> = {};

vi.mock("./firebaseToken.js", async (importOriginal) => {
  const actual = await importOriginal<typeof import("./firebaseToken.js")>();
  return {
    ...actual,
    getBearerToken: (req: any) => {
      const header = req?.headers?.authorization;
      if (!header?.startsWith("Bearer ")) return null;
      return header.slice(7).trim();
    },
    verifyFirebaseIdToken: vi.fn(async (token: string) => {
      if (token === "agent-token") {
        return { user_id: "agent-1", email: "agent@coway.test" };
      }
      return { user_id: "anon", email: null };
    }),
  };
});

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (colName: string) => {
      if (colName === "consultationRequests") {
        return {
          doc: (id: string) => ({
            get: async () => ({
              exists: Boolean(mockDb[id]),
              id,
              data: () => mockDb[id],
            }),
            update: async (patch: any) => {
              if (mockDb[id]) {
                Object.assign(mockDb[id], patch);
              }
            },
          }),
          where: (field: string, _op: string, val: any) => {
            const queryObj: any = {
              limit: () => queryObj,
              get: async () => {
                const matched = Object.entries(mockDb)
                  .filter(([, v]) => v[field] === val)
                  .map(([id, data]) => ({
                    id,
                    data: () => data,
                  }));
                return {
                  empty: matched.length === 0,
                  docs: matched,
                };
              },
            };
            return queryObj;
          },
        };
      }
      return {
        add: async () => ({ id: "act-1" }),
      };
    },
  },
}));

vi.mock("./db.js", () => ({
  getConsultationRequestByPortalToken: async (token: string) => {
    const { hashLeadToken } = await import("../shared/tokenHash.js");
    const { openLeadToken } = await import("./db/leadTokenSeal.js");
    const hash = hashLeadToken(token);
    const found = Object.entries(mockDb).find(([, v]) => v.portalTokenHash === hash);
    if (!found) return null;
    const item = found[1];
    if (item.portalTokenHash && hashLeadToken(openLeadToken(item.portalToken)) !== item.portalTokenHash) {
      return null;
    }
    return { id: found[0], ...item };
  },
  getUserByOpenId: async (openId: string) => {
    if (openId === "agent-1") {
      return {
        id: "u1",
        openId: "agent-1",
        role: "agent",
        branchId: "gangnam",
        name: "상담원",
        email: "agent@coway.test",
        status: "on_duty",
        createdAt: new Date(),
        updatedAt: new Date(),
      };
    }
    return null;
  },
  upsertUser: vi.fn(),
  touchConsultationPortal: vi.fn(),
  updateConsultationRequest: vi.fn(),
  createConsultationActivity: vi.fn(),
}));

vi.mock("./db/portalEvents.js", () => ({
  recordPortalEvent: vi.fn(),
}));

vi.mock("./rateLimit.js", () => ({
  assertRateLimit: vi.fn().mockResolvedValue(undefined),
}));

import { consultationPortalRouter } from "./routers/consultationPortal.js";

function createCaller(isAgent = false) {
  const ctx: any = {
    req: {
      ip: "127.0.0.1",
      headers: isAgent ? { authorization: "Bearer agent-token" } : {},
    },
    res: {},
    user: isAgent ? { openId: "agent-1", role: "agent", name: "상담원", branchId: "gangnam" } : null,
  };
  return consultationPortalRouter.createCaller(ctx);
}

describe("consultationPortal reissue lifecycle", () => {
  const consultationId = "lead-reissue-test-1";
  const oldToken = "old_portal_token_sample_123456789";

  beforeEach(() => {
    mockDb = {
      [consultationId]: {
        id: consultationId,
        name: "홍길동",
        phone: "01012345678",
        phoneHash: computePhoneHash("01012345678"),
        portalToken: sealLeadToken(oldToken),
        portalTokenHash: hashLeadToken(oldToken),
        portalExpiresAt: new Date(Date.now() + 30 * 24 * 3600 * 1000),
        leadStage: "consulting",
        status: "scheduled",
        preferredAt: new Date(),
        planJson: { productIds: ["p1"], monthlyTotal: 33900 },
        createdAt: new Date(),
        branchId: "gangnam",
        assigneeId: "agent-1",
      },
    };
  });

  it("reissueLink는 기존 토큰을 즉시 무효화하지 않고 newPortalToken을 기록한다", async () => {
    const caller = createCaller(false);

    // 1. 고객이 재발급 요청
    const reissueRes = await caller.reissueLink({ phone: "010-1234-5678" });
    expect(reissueRes.ok).toBe(true);

    // 2. DB 확인: newPortalToken 및 reissueRequestedAt 존재
    const stored = mockDb[consultationId];
    expect(stored.newPortalToken).toBeDefined();
    expect(typeof stored.newPortalToken).toBe("string");
    expect(stored.newPortalToken.startsWith("enc:v1:")).toBe(true);
    expect(stored.newPortalTokenHash).toBeDefined();
    expect(stored.reissueRequestedAt).toBeDefined();
    expect(stored.updatedAt).toBeDefined();

    // 3. 기존 토큰은 여전히 유효해야 함 (즉시 무효화 금지)
    const getOldRes = await caller.get({ token: oldToken });
    expect(getOldRes.name).toBe("홍길동");
  });

  it("상담원이 새 링크를 복사(confirmReissue)한 시점에 이전 토큰이 무효화된다", async () => {
    const caller = createCaller(false);
    const agentCaller = createCaller(true);

    // 1. 재발급 요청
    await caller.reissueLink({ phone: "010-1234-5678" });
    const rawNewToken = openLeadToken(mockDb[consultationId].newPortalToken);
    expect(rawNewToken).toBeTruthy();

    // 2. 상담원이 새 링크 확인 및 복사 확정
    const confirmRes = await agentCaller.confirmReissue({ consultationId });
    expect(confirmRes.success).toBe(true);
    expect(confirmRes.portalToken).toBe(rawNewToken);

    // 3. DB 확인: portalToken이 rawNewToken의 암호화 값으로 교체되고 newPortalToken 초기화
    expect(openLeadToken(mockDb[consultationId].portalToken)).toBe(rawNewToken);
    expect(mockDb[consultationId].portalTokenHash).toBe(hashLeadToken(rawNewToken));
    expect(mockDb[consultationId].newPortalToken).toBeNull();
    expect(mockDb[consultationId].newPortalTokenHash).toBeNull();
    expect(mockDb[consultationId].reissueRequestedAt).toBeNull();

    // 4. 이전 토큰은 이제 무효화(조회 불가)
    await expect(caller.get({ token: oldToken })).rejects.toThrow();

    // 5. 새 토큰으로 정상 조회 가능
    const getNewRes = await caller.get({ token: rawNewToken });
    expect(getNewRes.name).toBe("홍길동");
  });

  it("해시 없는 옛 평문 토큰은 조회되지 않음", async () => {
    const caller = createCaller(false);
    const oldPlainDocId = "old-plain-reissue-doc";
    mockDb[oldPlainDocId] = {
      id: oldPlainDocId,
      name: "옛평문고객",
      portalToken: "old_plain_token_1234567890",
      createdAt: new Date(),
    };
    await expect(caller.get({ token: "old_plain_token_1234567890" })).rejects.toThrow();
  });

  it("평문 대기값으로 confirm → BAD_REQUEST 1건", async () => {
    const agentCaller = createCaller(true);
    const badDocId = "bad-plain-reissue-doc";
    mockDb[badDocId] = {
      id: badDocId,
      name: "평문대기고객",
      newPortalToken: "plain_new_token_123456789",
      reissueRequestedAt: new Date(),
      branchId: "gangnam",
      assigneeId: "agent-1",
    };
    await expect(agentCaller.confirmReissue({ consultationId: badDocId })).rejects.toThrow();
  });
});
