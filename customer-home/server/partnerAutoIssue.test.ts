import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import * as featureFlagsModule from "./db/featureFlags.js";
import { autoIssuePendingPartners, queryPendingPartnersPrimary, queryPendingPartnersFallback } from "./db/partnerAutoIssue.js";

// In-memory Firestore Store
type DocData = Record<string, any>;
const collections: Record<string, Map<string, DocData>> = {
  consultationRequests: new Map(),
  referralCodes: new Map(),
  consultationEvents: new Map(),
  partnerPortalTokens: new Map(),
  operatorNotifications: new Map(),
  users: new Map(),
};

function resetCollections() {
  for (const col of Object.values(collections)) col.clear();
}

let failBrokenDoc = false;

function makeDocRef(colName: string, id: string) {
  return {
    id,
    path: `${colName}/${id}`,
    get: async () => {
      if (failBrokenDoc && id === "c_broken") {
        throw new Error("Simulated DB read error for c_broken");
      }
      const data = collections[colName]?.get(id);
      return {
        id,
        exists: Boolean(data),
        data: () => (data ? { ...data } : undefined),
      };
    },
    set: async (data: any, opts?: any) => {
      if (!collections[colName]) collections[colName] = new Map();
      const existing = collections[colName].get(id) || {};
      const merged = opts?.merge ? { ...existing, ...data } : { ...data };
      collections[colName].set(id, merged);
    },
    update: async (data: any) => {
      if (!collections[colName]?.has(id)) throw new Error(`Doc not found: ${id}`);
      const existing = collections[colName].get(id) || {};
      collections[colName].set(id, { ...existing, ...data });
    },
    delete: async () => {
      collections[colName]?.delete(id);
    },
  };
}

// 엄격 tx 목: 쓰기 뒤 tx.get 시 throw
vi.mock("./_core/firestore.js", () => {
  const firestoreMock = {
    collection: (colName: string) => {
      const colMap = () => {
        if (!collections[colName]) collections[colName] = new Map();
        return collections[colName];
      };

      const queryObj: any = {
        _wheres: [] as Array<{ field: string; op: string; val: any }>,
        _orders: [] as Array<{ field: string; dir: string }>,
        _limit: 500,
        where(field: string, op: string, val: any) {
          this._wheres.push({ field, op, val });
          return this;
        },
        orderBy(field: string, dir = "asc") {
          this._orders.push({ field, dir });
          return this;
        },
        limit(n: number) {
          this._limit = n;
          return this;
        },
        get: async () => {
          let docs = Array.from(colMap().entries()).map(([id, data]) => ({
            id,
            data: () => ({ ...data }),
          }));

          for (const w of queryObj._wheres) {
            docs = docs.filter((d) => {
              const val = d.data()[w.field];
              if (w.op === "==") return val === w.val;
              if (w.op === ">=") {
                const vt = val instanceof Date ? val.getTime() : (val?.toDate ? val.toDate().getTime() : new Date(val).getTime());
                const wt = w.val instanceof Date ? w.val.getTime() : (w.val?.toDate ? w.val.toDate().getTime() : new Date(w.val).getTime());
                return vt >= wt;
              }
              return true;
            });
          }

          for (const o of queryObj._orders) {
            docs.sort((a, b) => {
              const va = a.data()[o.field];
              const vb = b.data()[o.field];
              const ta = va instanceof Date ? va.getTime() : (va?.toDate ? va.toDate().getTime() : new Date(va).getTime());
              const tb = vb instanceof Date ? vb.getTime() : (vb?.toDate ? vb.toDate().getTime() : new Date(vb).getTime());
              return o.dir === "desc" ? tb - ta : ta - tb;
            });
          }

          if (queryObj._limit) docs = docs.slice(0, queryObj._limit);

          return {
            empty: docs.length === 0,
            docs: docs.map((d) => ({
              id: d.id,
              ref: makeDocRef(colName, d.id),
              data: () => d.data(),
            })),
            size: docs.length,
          };
        },
        doc: (id: string) => makeDocRef(colName, id),
        add: async (data: any) => {
          const id = `auto_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          colMap().set(id, { ...data });
          return makeDocRef(colName, id);
        },
      };

      return queryObj;
    },
    runTransaction: async (updateFunction: (tx: any) => Promise<any>) => {
      let hasWritten = false;
      const tx = {
        get: async (ref: any) => {
          if (hasWritten) {
            throw new Error("StrictTxMock: 쓰기 뒤 tx.get 금지 (read-after-write prohibited)!");
          }
          return ref.get();
        },
        set: (ref: any, data: any, opts?: any) => {
          hasWritten = true;
          return ref.set(data, opts);
        },
        update: (ref: any, data: any) => {
          hasWritten = true;
          return ref.update(data);
        },
        delete: (ref: any) => {
          hasWritten = true;
          return ref.delete();
        },
      };
      return updateFunction(tx);
    },
  };

  return { firestore: firestoreMock };
});

describe("partnerAutoIssue", () => {
  const enabledAt = new Date("2026-10-15T12:00:00.000Z");

  beforeEach(() => {
    resetCollections();
    vi.restoreAllMocks();
  });

  it("꺼짐 → 0", async () => {
    vi.spyOn(featureFlagsModule, "listFeatureFlags").mockResolvedValue([
      {
        key: "partner_code_auto_issue",
        isEnabled: false,
        enabledAt: null,
      } as any,
    ]);

    const res = await autoIssuePendingPartners();
    expect(res.issued).toBe(0);
    expect(res.skipped).toBe("off");
    expect(collections.referralCodes.size).toBe(0);
  });

  it("켠 시각 전 2건·후 1건 → 1건", async () => {
    vi.spyOn(featureFlagsModule, "listFeatureFlags").mockResolvedValue([
      {
        key: "partner_code_auto_issue",
        isEnabled: true,
        enabledAt,
      } as any,
    ]);

    // 켠 시각 전 2건
    collections.consultationRequests.set("c_old1", {
      partnerApprovalStatus: "pending",
      source: "partner_application",
      name: "과거자1",
      createdAt: new Date("2026-10-15T10:00:00.000Z"),
      branchId: "main",
    });
    collections.consultationRequests.set("c_old2", {
      partnerApprovalStatus: "pending",
      source: "partner_application",
      name: "과거자2",
      createdAt: new Date("2026-10-15T11:00:00.000Z"),
      branchId: "main",
    });
    // 켠 시각 후 1건
    collections.consultationRequests.set("c_new1", {
      partnerApprovalStatus: "pending",
      source: "partner_application",
      name: "신규자1",
      createdAt: new Date("2026-10-15T12:01:00.000Z"),
      branchId: "main",
    });

    const res = await autoIssuePendingPartners();
    expect(res.issued).toBe(1);
    expect(collections.consultationRequests.get("c_old1")?.partnerApprovalStatus).toBe("pending");
    expect(collections.consultationRequests.get("c_old2")?.partnerApprovalStatus).toBe("pending");
    expect(collections.consultationRequests.get("c_new1")?.partnerApprovalStatus).toBe("approved");
    expect(collections.consultationRequests.get("c_new1")?.issuedReferralCode).toBeDefined();
  });

  it("켠 시각 전 대기 60건 + 후 1건 → 후 1건이 발급됨(정체 없음, primary·fallback 둘 다)", async () => {
    vi.spyOn(featureFlagsModule, "listFeatureFlags").mockResolvedValue([
      {
        key: "partner_code_auto_issue",
        isEnabled: true,
        enabledAt,
      } as any,
    ]);

    // 켠 시각 전 대기 60건
    for (let i = 0; i < 60; i++) {
      collections.consultationRequests.set(`old_${i}`, {
        partnerApprovalStatus: "pending",
        source: "partner_application",
        name: `대기자_${i}`,
        createdAt: new Date(enabledAt.getTime() - (60 - i) * 60000),
        branchId: "main",
      });
    }
    // 켠 시각 후 1건
    collections.consultationRequests.set("fresh_after", {
      partnerApprovalStatus: "pending",
      source: "partner_application",
      name: "후발신청자",
      createdAt: new Date(enabledAt.getTime() + 60000),
      branchId: "main",
    });

    // 1) Primary query 검증
    const primaryDocs = await queryPendingPartnersPrimary(enabledAt);
    expect(primaryDocs.length).toBe(1);
    expect(primaryDocs[0].id).toBe("fresh_after");

    // 2) Fallback query 검증
    const fallbackDocs = await queryPendingPartnersFallback(enabledAt);
    expect(fallbackDocs.length).toBe(1);
    expect(fallbackDocs[0].id).toBe("fresh_after");

    // 실행 시 후 1건 정상 발급 확인
    const res = await autoIssuePendingPartners();
    expect(res.issued).toBe(1);
    expect(collections.consultationRequests.get("fresh_after")?.partnerApprovalStatus).toBe("approved");
  });

  it("source 다른 문서 제외", async () => {
    vi.spyOn(featureFlagsModule, "listFeatureFlags").mockResolvedValue([
      {
        key: "partner_code_auto_issue",
        isEnabled: true,
        enabledAt,
      } as any,
    ]);

    collections.consultationRequests.set("c_other_source", {
      partnerApprovalStatus: "pending",
      source: "online_quote",
      name: "일반고객",
      createdAt: new Date(enabledAt.getTime() + 60000),
      branchId: "main",
    });

    const res = await autoIssuePendingPartners();
    expect(res.issued).toBe(0);
    expect(res.skipped).toBe(1);
    expect(collections.consultationRequests.get("c_other_source")?.partnerApprovalStatus).toBe("pending");
  });

  it("1건 실패해도 다음 진행", async () => {
    vi.spyOn(featureFlagsModule, "listFeatureFlags").mockResolvedValue([
      {
        key: "partner_code_auto_issue",
        isEnabled: true,
        enabledAt,
      } as any,
    ]);

    // 1번 건: approvePartnerWithPortal 호출 시 makeDocRef.get 에서 에러 유발
    failBrokenDoc = true;
    collections.consultationRequests.set("c_broken", {
      partnerApprovalStatus: "pending",
      source: "partner_application",
      name: "오류건",
      createdAt: new Date(enabledAt.getTime() + 10000),
      branchId: "main",
    });
    // 2번 건: 정상 건
    collections.consultationRequests.set("c_healthy", {
      partnerApprovalStatus: "pending",
      source: "partner_application",
      name: "정상건",
      createdAt: new Date(enabledAt.getTime() + 20000),
      branchId: "main",
    });

    const res = await autoIssuePendingPartners();
    expect(res.failed).toBe(1);
    expect(res.issued).toBe(1);
    expect(collections.consultationRequests.get("c_healthy")?.partnerApprovalStatus).toBe("approved");
    failBrokenDoc = false;
  });

  it("알림: president 1·super_admin 1·manager 1 → 알림 2회", async () => {
    vi.spyOn(featureFlagsModule, "listFeatureFlags").mockResolvedValue([
      {
        key: "partner_code_auto_issue",
        isEnabled: true,
        enabledAt,
      } as any,
    ]);

    // 직원 데이터 세팅
    collections.users.set("u_pres", { openId: "pres_1", role: "president" });
    collections.users.set("u_sa", { openId: "sa_1", role: "super_admin" });
    collections.users.set("u_mgr", { openId: "mgr_1", role: "manager" });

    collections.consultationRequests.set("c_notify_test", {
      partnerApprovalStatus: "pending",
      source: "partner_application",
      name: "알림대상자",
      createdAt: new Date(enabledAt.getTime() + 30000),
      branchId: "main",
    });

    const res = await autoIssuePendingPartners();
    expect(res.issued).toBe(1);

    const notifs = Array.from(collections.operatorNotifications.values())
      .filter((n) => n.entityType === "partner_auto_issue");
    expect(notifs.length).toBe(2);

    const recipients = notifs.map((n) => n.recipientId);
    expect(recipients).toContain("pres_1");
    expect(recipients).toContain("sa_1");
    expect(recipients).not.toContain("mgr_1");

    for (const n of notifs) {
      expect(n.type).toBe("system");
      expect(n.title).toBe("세컨드잡 회원 자동 발급");
      expect(n.message).toBe("1명 자동 발급 — 포털 링크 문자는 세컨드잡 지원자 화면에서 보내 주세요");
      expect(n.entityType).toBe("partner_auto_issue");
    }
  });
});
