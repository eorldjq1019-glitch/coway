import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { approveConsultationAsPartner, rejectConsultationAsPartner } from "./db/partnerReferrals.js";
import { approvePartnerWithPortal } from "./db/partnerApproval.js";

// In-memory Firestore Store
type DocData = Record<string, any>;
const collections: Record<string, Map<string, DocData>> = {
  consultationRequests: new Map(),
  referralCodes: new Map(),
  consultationEvents: new Map(),
  partnerPortalTokens: new Map(),
  auditLogs: new Map(),
};

function resetCollections() {
  for (const col of Object.values(collections)) col.clear();
}

function makeDocRef(colName: string, id: string) {
  return {
    id,
    path: `${colName}/${id}`,
    get: async () => {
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

let txChain = Promise.resolve();

// 엄격 tx 목: 쓰기 뒤 tx.get 시 throw, 트랜잭션 동시 진입 시 직렬화
vi.mock("./_core/firestore.js", () => {
  const firestoreMock = {
    collection: (colName: string) => {
      const colMap = () => {
        if (!collections[colName]) collections[colName] = new Map();
        return collections[colName];
      };

      const queryObj: any = {
        _wheres: [] as Array<{ field: string; op: string; val: any }>,
        _limit: 500,
        where(field: string, op: string, val: any) {
          this._wheres.push({ field, op, val });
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
            docs = docs.filter((d) => d.data()[w.field] === w.val);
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
          const id = `event_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          colMap().set(id, { ...data });
          return makeDocRef(colName, id);
        },
      };

      return queryObj;
    },
    runTransaction: async (updateFunction: (tx: any) => Promise<any>) => {
      // 실 Firestore 처럼 트랜잭션 단위 직렬화 처리
      const run = async () => {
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
      };

      const result = txChain.then(run);
      txChain = result.catch(() => {});
      return result;
    },
  };

  return { firestore: firestoreMock };
});

describe("partnerApproval.race", () => {
  const enabledAt = new Date("2026-10-15T12:00:00.000Z");

  beforeEach(() => {
    resetCollections();
    vi.restoreAllMocks();
  });

  it("수동 승인과 자동 승인이 같은 신청에 동시에 → referralCodes 1개·issuedReferralCode 1개·이벤트 1개·포털 토큰 기록 1개·반환 code 동일", async () => {
    const consultationId = "c_race_simultaneous";
    collections.consultationRequests.set(consultationId, {
      partnerApprovalStatus: "pending",
      source: "partner_application",
      name: "동시신청자",
      branchId: "main",
      createdAt: new Date("2026-10-15T12:05:00.000Z"),
    });

    // 수동과 자동을 동시에 실행
    const [manualRes, autoRes] = await Promise.all([
      approvePartnerWithPortal({
        consultationId,
        branchId: "main",
        actorId: "admin_manual",
        mode: "manual",
      }),
      approvePartnerWithPortal({
        consultationId,
        branchId: "main",
        actorId: "system:auto-issue",
        mode: "auto",
        enabledAt,
      }),
    ]);

    // 1. 두 호출의 반환 code 동일
    expect(manualRes.code).toBeDefined();
    expect(autoRes.code).toBeDefined();
    expect(manualRes.code).toBe(autoRes.code);
    expect(manualRes.referralCode).toBe(autoRes.referralCode);

    // 2. referralCodes 문서 1개
    expect(collections.referralCodes.size).toBe(1);
    const codeDoc = collections.referralCodes.get(manualRes.code);
    expect(codeDoc).toBeDefined();
    expect(codeDoc?.partnerName).toBe("동시신청자");

    // 3. consultation issuedReferralCode 1개
    const consult = collections.consultationRequests.get(consultationId);
    expect(consult?.partnerApprovalStatus).toBe("approved");
    expect(consult?.issuedReferralCode).toBe(manualRes.code);

    // 4. 이벤트 1개
    const events = Array.from(collections.consultationEvents.values());
    expect(events.length).toBe(1);
    expect(events[0].eventType).toBe("partner_approved");
    expect(events[0].detail).toContain("세컨드잡 회원 승인 완료");

    // 5. 포털 토큰 기록 1개
    const tokens = Array.from(collections.partnerPortalTokens.values());
    expect(tokens.length).toBe(1);
    expect(tokens[0].code).toBe(manualRes.code);

    // 6. 둘 중 하나만 newlyApproved 가 true, 다른 하나는 false
    const newlyList = [manualRes.newlyApproved, autoRes.newlyApproved];
    expect(newlyList.filter(Boolean).length).toBe(1);
  });

  it("자동 조회 뒤 관리자가 거절 → 자동 트랜잭션이 발급 안 함(쓰기 0)", async () => {
    const consultationId = "c_auto_race_reject";
    collections.consultationRequests.set(consultationId, {
      partnerApprovalStatus: "pending",
      source: "partner_application",
      name: "거절대상자",
      branchId: "main",
      createdAt: new Date("2026-10-15T12:10:00.000Z"),
    });

    // 자동 승인 트랜잭션 실행 직전에 관리자가 거절
    await rejectConsultationAsPartner(consultationId);
    expect(collections.consultationRequests.get(consultationId)?.partnerApprovalStatus).toBe("rejected");

    // 초기 이벤트 수(거절 이벤트 1개)
    const initialEventsCount = collections.consultationEvents.size;

    // 자동 승인 시도
    const autoRes = await approveConsultationAsPartner(consultationId, {
      mode: "auto",
      enabledAt,
    });

    // 자동 트랜잭션 쓰기 0, newlyApproved: false
    expect(autoRes.newlyApproved).toBe(false);
    expect(autoRes.skippedReason).toBe("not_pending");

    // referralCodes 발급 없음
    expect(collections.referralCodes.size).toBe(0);
    // consultationStatus 는 rejected 유지
    expect(collections.consultationRequests.get(consultationId)?.partnerApprovalStatus).toBe("rejected");
    expect(collections.consultationRequests.get(consultationId)?.issuedReferralCode).toBeUndefined();
    // 신규 승인 이벤트 추가 없음
    expect(collections.consultationEvents.size).toBe(initialEventsCount);
  });

  it("수동은 거절된 신청 재승인 가능(기존 동작)", async () => {
    const consultationId = "c_manual_reapprove";
    collections.consultationRequests.set(consultationId, {
      partnerApprovalStatus: "pending",
      source: "partner_application",
      name: "재승인신청자",
      branchId: "main",
      createdAt: new Date("2026-10-15T12:15:00.000Z"),
    });

    // 거절 처리
    await rejectConsultationAsPartner(consultationId);
    expect(collections.consultationRequests.get(consultationId)?.partnerApprovalStatus).toBe("rejected");

    // 관리자가 수동 재승인
    const manualRes = await approveConsultationAsPartner(consultationId, {
      mode: "manual",
    });

    expect(manualRes.success).toBe(true);
    expect(manualRes.newlyApproved).toBe(true);
    expect(manualRes.code).toBeDefined();

    // 정상적으로 approved 로 변경 및 추천인 코드 생성
    expect(collections.consultationRequests.get(consultationId)?.partnerApprovalStatus).toBe("approved");
    expect(collections.referralCodes.size).toBe(1);
  });

  it("수동 반환 모양(referralCode·portalToken·portalUrl·smsText) 그대로", async () => {
    const consultationId = "c_shape_check";
    collections.consultationRequests.set(consultationId, {
      partnerApprovalStatus: "pending",
      source: "partner_application",
      name: "모양검증자",
      branchId: "main",
      createdAt: new Date("2026-10-15T12:20:00.000Z"),
    });

    const res = await approvePartnerWithPortal({
      consultationId,
      branchId: "main",
      actorId: "admin_test",
      mode: "manual",
    });

    expect(typeof res.referralCode).toBe("string");
    expect(res.referralCode.length).toBeGreaterThan(0);
    expect(res.code).toBe(res.referralCode);
    expect(typeof res.portalToken).toBe("string");
    expect(res.portalToken.length).toBeGreaterThan(10);
    expect(typeof res.portalUrl).toBe("string");
    expect(res.portalUrl).toContain(`/partner/p/${res.portalToken}`);
    expect(typeof res.smsText).toBe("string");
    expect(res.smsText).toContain(res.portalUrl);
    expect(res.success).toBe(true);
    expect(res.newlyApproved).toBe(true);
  });
});
