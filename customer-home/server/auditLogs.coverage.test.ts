/**
 * 감사로그 커버리지 테스트 — 5개 프로시저
 * leadInbox.updateStage, admin.forceLogout,
 * partnerAdmin.deleteHeroSlide, partnerAdmin.deleteCareerCard,
 * leadSearch.deleteFilter
 * (consultationLocks.unlockConsultation 은 unlockConsultation 의 트랜잭션 구조상
 *  자기 락 소유자 체크 후에만 실행되므로 아래에서 별도 검증)
 *
 * 기존 서버 side mock 방식: server/leadInbox.test.ts 의 vi.mock 재사용
 */

import { describe, it, expect, vi, beforeEach } from "vitest";

// ── 공통 mock ──────────────────────────────────────────────────────────────

const { mockAuditLog } = vi.hoisted(() => ({ mockAuditLog: vi.fn() }));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((col: string) => ({
      doc: vi.fn((id: string) => ({
        get: vi.fn(async () => ({ exists: true, data: () => ({ leadStage: "new", lockedBy: null }) })),
        update: vi.fn(async () => {}),
      })),
      add: vi.fn(async () => ({ id: "audit-id" })),
      where: vi.fn(() => ({
        get: vi.fn(async () => ({ docs: [] })),
      })),
      orderBy: vi.fn(() => ({ limit: vi.fn(() => ({ get: vi.fn(async () => ({ docs: [] })) })) })),
    })),
    runTransaction: vi.fn(async (fn: any) => {
      const tx = {
        get: vi.fn(async () => ({
          exists: true,
          data: () => ({ leadStage: "new", lockedBy: { openId: "agent-1" } }),
        })),
        update: vi.fn(),
      };
      return fn(tx);
    }),
  },
}));

vi.mock("./db.js", () => ({
  createAuditLog: mockAuditLog,
  bumpSessionVersion: vi.fn(async () => 2),
  getUserByOpenId: vi.fn(async (id: string) => ({
    openId: id,
    role: "agent",
    email: "agent@test.com",
    branchId: null,
  })),
  listAssignees: vi.fn(async () => []),
  listUsers: vi.fn(async () => []),
  updateUserRole: vi.fn(async () => {}),
  upsertUser: vi.fn(async () => {}),
  countUserActivity: vi.fn(async () => 0),
  purgeUser: vi.fn(async () => {}),
  mergeDuplicateUsers: vi.fn(async () => {}),
  deleteHeroSlide: vi.fn(async () => {}),
  deleteCareerCard: vi.fn(async () => {}),
}));

vi.mock("./db/collections.js", () => ({
  CONSULTATIONS: "consultationRequests",
  consultationDoc: vi.fn((id: string) => ({
    update: vi.fn(async () => {}),
    get: vi.fn(async () => ({ exists: true, data: () => ({ leadStage: "new" }) })),
  })),
}));

vi.mock("./db/sessions.js", () => ({
  listSessionsOfUser: vi.fn(async () => []),
  revokeSessionDoc: vi.fn(async () => {}),
}));

vi.mock("./db/savedFilters.js", () => ({
  saveUserFilter: vi.fn(async () => "filter-id"),
  listUserFilters: vi.fn(async () => []),
  deleteUserFilter: vi.fn(async () => {}),
}));

vi.mock("./leadAccessHelpers.js", () => ({
  assertLeadAccessById: vi.fn(async (_id: string, _user: any) => ({
    id: _id,
    leadStage: "new",
    branchId: null,
  })),
  resolveBranchScope: vi.fn(() => ({ kind: "all" })),
  leadSourceChannel: vi.fn(() => "direct"),
  checkLeadAccess: vi.fn(() => true),
  toLeadListItem: vi.fn((doc: any) => doc),
}));

vi.mock("../../shared/leadStage.js", () => ({
  assertTransition: vi.fn(() => {}),
}));

vi.mock("./_core/roles.js", () => ({
  ROLE_RANK: {
    super_admin: 100, president: 80, branch_manager: 60,
    manager: 40, agent: 20, pending: 5, rejected: 0, resigned: 0, revoked: 0,
  },
  normalizeRole: vi.fn((r: any) => r ?? "agent"),
}));

vi.mock("./_core/adminMergeGuard.js", () => ({
  assertMergeAllowed: vi.fn(() => {}),
}));

vi.mock("./db/business.org.js", () => ({
  listOrganizationUnits: vi.fn(async () => []),
}));

vi.mock("./db/retention.js", () => ({
  purgeLeadImmediately: vi.fn(async () => {}),
}));

vi.mock("../../shared/userPurge.js", () => ({
  decidePurgeMode: vi.fn(() => ({ mode: "soft", reason: "no_activity" })),
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

vi.mock("../../shared/phone.js", () => ({
  normalizePhone: vi.fn((p: string) => p),
}));

vi.mock("../../shared/consultationTransitions.js", () => ({
  canStatusTransition: vi.fn(() => true),
}));

// ── 라우터 import (mock 이후) ──────────────────────────────────────────────

import { leadInboxRouter } from "./routers/leadInbox.js";
import { adminRouter } from "./routers/admin.js";
import { partnerAdminRouter } from "./routers/partnerAdmin.js";
import { leadSearchRouter } from "./routers/leadSearch.js";
import { consultationLocksRouter } from "./routers/consultationLocks.js";

// ── 공통 컨텍스트 ──────────────────────────────────────────────────────────

const agentCtx: any = {
  user: { openId: "agent-1", role: "agent", email: "agent@test.com", branchId: null },
};
const presidentCtx: any = {
  user: { openId: "pres-1", role: "president", email: "pres@test.com", branchId: null },
};

// ── 테스트 ─────────────────────────────────────────────────────────────────

describe("auditLogs.coverage — 5개 프로시저 감사로그 1회 호출 검증", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockAuditLog.mockResolvedValue(undefined);
  });

  it("1. leadInbox.updateStage → action='lead.stage_change' 1회 호출", async () => {
    const caller = leadInboxRouter.createCaller(agentCtx);
    await caller.updateStage({ id: "cons-1", stage: "qualified" });
    expect(mockAuditLog).toHaveBeenCalledTimes(1);
    expect(mockAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "lead.stage_change", entityId: "cons-1" })
    );
  });

  it("2. admin.forceLogout → action='user.force_logout' 1회 호출", async () => {
    const caller = adminRouter.createCaller(presidentCtx);
    await caller.forceLogout({ userId: "agent-1" });
    expect(mockAuditLog).toHaveBeenCalledTimes(1);
    expect(mockAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "user.force_logout", entityId: "agent-1" })
    );
  });

  it("3. partnerAdmin.deleteHeroSlide → action='partner_cms.delete' 1회 호출", async () => {
    const caller = partnerAdminRouter.createCaller(presidentCtx);
    await caller.deleteHeroSlide({ id: "slide-1" });
    expect(mockAuditLog).toHaveBeenCalledTimes(1);
    expect(mockAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "partner_cms.delete", entityId: "slide-1" })
    );
  });

  it("4. partnerAdmin.deleteCareerCard → action='partner_cms.delete' 1회 호출", async () => {
    const caller = partnerAdminRouter.createCaller(presidentCtx);
    await caller.deleteCareerCard({ id: "card-1" });
    expect(mockAuditLog).toHaveBeenCalledTimes(1);
    expect(mockAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "partner_cms.delete", entityId: "card-1" })
    );
  });

  it("5. leadSearch.deleteFilter → action='lead_filter.delete' 1회 호출", async () => {
    const caller = leadSearchRouter.createCaller(agentCtx);
    await caller.deleteFilter({ filterId: "filter-1" });
    expect(mockAuditLog).toHaveBeenCalledTimes(1);
    expect(mockAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "lead_filter.delete", entityId: "filter-1" })
    );
  });

  it("6. consultationLocks.unlockConsultation → action='consultation.force_unlock' 1회 호출", async () => {
    const caller = consultationLocksRouter.createCaller(agentCtx);
    await caller.unlockConsultation({ consultationId: "cons-1" });
    expect(mockAuditLog).toHaveBeenCalledTimes(1);
    expect(mockAuditLog).toHaveBeenCalledWith(
      expect.objectContaining({ action: "consultation.force_unlock", entityId: "cons-1" })
    );
  });
});
