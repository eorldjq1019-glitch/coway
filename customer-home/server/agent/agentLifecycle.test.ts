import { describe, it, expect, vi, beforeEach } from "vitest";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { hashLeadToken } from "../../shared/tokenHash.js";

const mockStore: Record<string, Record<string, any>> = {
  consultationRequests: {},
  leadGuards: {},
  auditLogs: {},
  special_codes: {},
  legal_docs: {},
  rate_guard: {},
  users: {},
  systemConfigurations: {},
  agentConfirmEffects: {},
};

const docVersions: Record<string, number> = {};

function getDocKey(colName: string, id: string) {
  return `${colName}/${id}`;
}

function getDocVersion(colName: string, id: string): number {
  return docVersions[getDocKey(colName, id)] || 0;
}

function bumpDocVersion(colName: string, id: string): void {
  const k = getDocKey(colName, id);
  docVersions[k] = (docVersions[k] || 0) + 1;
}

function getCol(name: string) {
  if (!mockStore[name]) mockStore[name] = {};
  return mockStore[name];
}

function isDeleteTransform(v: any) {
  return v && typeof v === "object" && (v.constructor?.name === "DeleteTransform" || (typeof v.isEqual === "function" && v.isEqual(FieldValue.delete())));
}

function applyPatch(target: Record<string, any>, patch: Record<string, any>) {
  const res = { ...target };
  for (const [k, v] of Object.entries(patch)) {
    if (isDeleteTransform(v)) {
      delete res[k];
    } else if (v && typeof v === "object" && v.constructor?.name === "NumericIncrementTransform") {
      res[k] = (typeof res[k] === "number" ? res[k] : 0) + (v.operand ?? 1);
    } else {
      res[k] = v;
    }
  }
  return res;
}

function createDocRef(colName: string, id: string) {
  return {
    _isDoc: true,
    _colName: colName,
    id,
    get: async () => {
      if (colName === "agentConfirmEffects" && markerGetOutsideTxThrow && !inTx) {
        throw new Error("Simulated marker get failure outside tx");
      }
      const data = getCol(colName)[id];
      return {
        exists: data !== undefined,
        id,
        ref: createDocRef(colName, id),
        data: () => (data ? { ...data } : undefined),
      };
    },
    set: async (val: any, opts?: any) => {
      const col = getCol(colName);
      if (opts?.merge && col[id]) {
        col[id] = applyPatch(col[id], val);
      } else {
        col[id] = applyPatch({}, val);
      }
      bumpDocVersion(colName, id);
    },
    update: async (patch: any) => {
      const col = getCol(colName);
      if (!col[id]) col[id] = {};
      col[id] = applyPatch(col[id], patch);
      bumpDocVersion(colName, id);
    },
    delete: async () => {
      delete getCol(colName)[id];
      bumpDocVersion(colName, id);
    },
  };
}

function createQuery(colName: string, filters: Array<{ field: string; op: string; val: any }> = [], limitVal?: number, startAfterDoc?: any) {
  return {
    _colName: colName,
    where: (field: string, op: string, val: any) => createQuery(colName, [...filters, { field, op, val }], limitVal, startAfterDoc),
    orderBy: () => createQuery(colName, filters, limitVal, startAfterDoc),
    limit: (n: number) => createQuery(colName, filters, n, startAfterDoc),
    startAfter: (doc: any) => createQuery(colName, filters, limitVal, doc),
    get: async () => {
      const col = getCol(colName);
      let entries = Object.entries(col).map(([id, data]) => ({ id, data: { ...data }, ref: createDocRef(colName, id) }));
      for (const f of filters) {
        entries = entries.filter((e) => {
          let fieldVal = e.data[f.field];
          let filterVal = f.val;
          if (fieldVal?.toDate) fieldVal = fieldVal.toDate();
          if (filterVal?.toDate) filterVal = filterVal.toDate();
          if (f.op === "==") return fieldVal === filterVal;
          if (f.op === "<=") return fieldVal != null && fieldVal <= filterVal;
          if (f.op === ">=") return fieldVal != null && fieldVal >= filterVal;
          if (f.op === "<") return fieldVal != null && fieldVal < filterVal;
          if (f.op === ">") return fieldVal != null && fieldVal > filterVal;
          return true;
        });
      }
      if (startAfterDoc) {
        const idx = entries.findIndex((e) => e.id === startAfterDoc.id);
        if (idx >= 0) entries = entries.slice(idx + 1);
      }
      if (limitVal !== undefined) entries = entries.slice(0, limitVal);
      return {
        empty: entries.length === 0,
        size: entries.length,
        docs: entries.map((e) => ({
          id: e.id,
          ref: e.ref,
          data: () => e.data,
        })),
      };
    },
  };
}

let txPostCommitSimulateMode: "throw_unavailable_once" | "throw_unavailable_exhausted" | null = null;
let txPostCommitSimulateCount = 0;
let markerGetOutsideTxThrow = false;
let inTx = false;

vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => ({
      doc: (id: string) => createDocRef(name, id),
      where: (field: string, op: string, val: any) => createQuery(name, [{ field, op, val }]),
      orderBy: () => createQuery(name),
      limit: (n: number) => createQuery(name, [], n),
      get: () => createQuery(name).get(),
      add: async (d: any) => {
        const id = `auto_${Math.random().toString(36).slice(2)}`;
        getCol(name)[id] = applyPatch({}, d);
        bumpDocVersion(name, id);
        return createDocRef(name, id);
      },
    }),
    batch: () => {
      const ops: Array<() => void> = [];
      return {
        update: (ref: any, patch: any) => {
          ops.push(() => {
            const col = getCol(ref._colName || "consultationRequests");
            if (!col[ref.id]) col[ref.id] = {};
            col[ref.id] = applyPatch(col[ref.id], patch);
            bumpDocVersion(ref._colName || "consultationRequests", ref.id);
          });
        },
        set: (ref: any, data: any, opts?: any) => {
          ops.push(() => {
            const col = getCol(ref._colName || "consultationRequests");
            if (opts?.merge && col[ref.id]) col[ref.id] = applyPatch(col[ref.id], data);
            else col[ref.id] = applyPatch({}, data);
            bumpDocVersion(ref._colName || "consultationRequests", ref.id);
          });
        },
        commit: async () => {
          for (const op of ops) op();
        },
      };
    },
    runTransaction: async (cb: (tx: any) => Promise<any>, maxAttempts = 5) => {
      for (let attempt = 0; attempt < maxAttempts; attempt++) {
        const readVersions = new Map<string, number>();
        const pendingWrites: Array<() => void> = [];
        const tx = {
          get: async (refOrQuery: any) => {
            if (refOrQuery._isDoc) {
              const col = refOrQuery._colName || "consultationRequests";
              const id = refOrQuery.id;
              const snap = await refOrQuery.get();
              readVersions.set(getDocKey(col, id), getDocVersion(col, id));
              return snap;
            }
            if (typeof refOrQuery.get === "function") {
              const res = await refOrQuery.get();
              const col = refOrQuery._colName || "consultationRequests";
              if (res.docs) {
                for (const d of res.docs) {
                  readVersions.set(getDocKey(col, d.id), getDocVersion(col, d.id));
                }
              }
              return res;
            }
            return refOrQuery;
          },
          set: (ref: any, data: any, opts?: any) => {
            const colName = ref._colName || "consultationRequests";
            const id = ref.id;
            pendingWrites.push(() => {
              const col = getCol(colName);
              if (opts?.merge && col[id]) col[id] = applyPatch(col[id], data);
              else col[id] = applyPatch({}, data);
              bumpDocVersion(colName, id);
            });
          },
          update: (ref: any, patch: any) => {
            const colName = ref._colName || "consultationRequests";
            const id = ref.id;
            pendingWrites.push(() => {
              const col = getCol(colName);
              if (!col[id]) col[id] = {};
              col[id] = applyPatch(col[id], patch);
              bumpDocVersion(colName, id);
            });
          },
          create: (ref: any, data: any) => {
            const colName = ref._colName || "consultationRequests";
            const id = ref.id;
            pendingWrites.push(() => {
              const col = getCol(colName);
              if (col[id] !== undefined) {
                const err: any = new Error("Document already exists: " + id);
                err.code = 6;
                throw err;
              }
              col[id] = applyPatch({}, data);
              bumpDocVersion(colName, id);
            });
          },
          getAll: async (...refs: any[]) => Promise.all(refs.map((r) => tx.get(r))),
        };

        try {
          inTx = true;
          let result: any;
          try {
            result = await cb(tx);
          } finally {
            inTx = false;
          }
          for (const [key, ver] of readVersions.entries()) {
            if ((docVersions[key] || 0) !== ver) {
              const err: any = new Error("Transaction aborted due to contention");
              err.code = 10;
              err.status = "ABORTED";
              throw err;
            }
          }
          for (const write of pendingWrites) {
            write();
          }

          if (txPostCommitSimulateMode === "throw_unavailable_once" && txPostCommitSimulateCount === 0) {
            txPostCommitSimulateCount++;
            const err: any = new Error("The service is currently unavailable");
            err.code = 14;
            err.status = "UNAVAILABLE";
            throw err;
          }

          if (txPostCommitSimulateMode === "throw_unavailable_exhausted") {
            const err: any = new Error("The service is currently unavailable (retries exhausted)");
            err.code = 14;
            err.status = "UNAVAILABLE";
            throw err;
          }

          return result;
        } catch (err: any) {
          if ((err?.code === 10 || err?.status === "ABORTED") && attempt < maxAttempts - 1) {
            continue;
          }
          if ((err?.code === 14 || err?.status === "UNAVAILABLE") && txPostCommitSimulateMode === "throw_unavailable_once" && attempt < maxAttempts - 1) {
            continue;
          }
          throw err;
        }
      }
    },
  },
}));

vi.mock("../_core/monitoring.js", () => ({ captureServerError: vi.fn() }));
vi.mock("../_core/supabase.js", () => ({ getSupabaseClient: vi.fn(), isSupabaseConfigured: vi.fn(() => false) }));
vi.mock("../db/rateGuard.js", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    rateGuard: {
      checkRateGuardLimit: vi.fn().mockResolvedValue({ allowed: true }),
      hashPhoneNumber: actual.hashPhoneNumber,
    },
  };
});
vi.mock("../db/partnerCompliance.js", () => ({ hashIp: vi.fn((ip) => ip), checkReferralAbuseByHash: vi.fn() }));
vi.mock("../db/partnerReferrals.js", () => ({ recordAttributionDispute: vi.fn() }));

const mockOpNotif = vi.fn().mockResolvedValue("notif-ok");
const mockAutoAssign = vi.fn().mockResolvedValue({ assigned: true, assigneeId: "agent-1" });
const mockQueueAuto = vi.fn().mockResolvedValue({ createdCount: 1 });

vi.mock("../db.js", () => ({
  listUsers: vi.fn().mockResolvedValue([{ openId: "agent-1", role: "agent", branchId: "b-1" }]),
  createOperatorNotification: (...args: any[]) => mockOpNotif(...args),
  queueLeadAutomations: (...args: any[]) => mockQueueAuto(...args),
  createConsultationActivity: vi.fn().mockResolvedValue("act-ok"),
  recordReferralUsage: vi.fn().mockResolvedValue(undefined),
  validateReferralCode: vi.fn().mockResolvedValue({ valid: false }),
  getUserByOpenId: vi.fn().mockResolvedValue({ name: "매니저" }),
  createAuditLog: vi.fn().mockResolvedValue("audit-ok"),
  getConsultationRequestById: vi.fn(async (id: string) => mockStore.consultationRequests[id] || null),
}));

vi.mock("../db/autoAssign.js", async (importOriginal) => {
  const actual: any = await importOriginal();
  return {
    ...actual,
    autoAssignLead: (...args: any[]) => mockAutoAssign(...args),
  };
});

import { createConsultationCore } from "../routers/consultations.js";
import { confirmAgentConsultation, expireUnconfirmedAgentIntakes } from "../db/agentIntake.js";
import { createConsultationAtomic } from "../db/autoAssign.js";
import { leadSearchRouter } from "../routers/leadSearch.js";
import * as postCreateMod from "../db/consultationPostCreate.js";
import { checkPhoneRateGuard, hashPhoneNumber } from "../db/rateGuard.js";

function toDateVal(d: any): Date {
  return d?.toDate ? d.toDate() : d instanceof Date ? d : new Date(d);
}

describe("AGT1a agentLifecycle.test.ts — AI 에이전트 접수 전체 생명주기 및 적대 검수 항목 검증", () => {
  let postEffectsSpy: any;

  beforeEach(() => {
    for (const k of Object.keys(mockStore)) {
      mockStore[k] = {};
    }
    for (const k of Object.keys(docVersions)) {
      delete docVersions[k];
    }
    vi.clearAllMocks();
    txPostCommitSimulateMode = null;
    txPostCommitSimulateCount = 0;
    markerGetOutsideTxThrow = false;
    postEffectsSpy = vi.spyOn(postCreateMod, "runPostCreateEffects");
  });

  it("1. 에이전트 접수 → docData 동의 4필드 null, consent false, agentConfirmExpiresAt 존재, 배정/알림 0회", async () => {
    const res = await createConsultationCore({
      name: "에이전트고객",
      phone: "010-1234-5678",
      source: "agent",
      status: "agent_pending_confirmation",
      idempotencyKey: "11111111-1111-4111-8111-111111111111",
      planJson: { productIds: ["icon-water-2"], monthlyTotal: 0 },
    });

    const doc = mockStore.consultationRequests[res.id];
    expect(doc).toBeDefined();
    expect(doc.consentAgreedAt).toBeNull();
    expect(doc.consentAt).toBeNull();
    expect(doc.consentVersion).toBeNull();
    expect(doc.consentTextHash).toBeNull();
    expect(doc.consent).toBe(false);
    expect(doc.consentState).toBe("agent_asserted");
    expect(toDateVal(doc.agentConfirmExpiresAt)).toBeInstanceOf(Date);
    expect(toDateVal(doc.agentConfirmExpiresAt).getTime()).toBeGreaterThan(Date.now() + 71 * 3600000);

    expect(postEffectsSpy).toHaveBeenCalledTimes(0);
    expect(mockAutoAssign).toHaveBeenCalledTimes(0);
    expect(mockOpNotif).toHaveBeenCalledTimes(0);
  });

  it("2. 확인 → 동의 4필드 채워짐, consent true, status/leadStage new, runPostCreateEffects 1회", async () => {
    const res = await createConsultationCore({
      name: "확인대상고객",
      phone: "010-2222-3333",
      source: "agent",
      status: "agent_pending_confirmation",
      idempotencyKey: "22222222-2222-4222-8222-222222222222",
      planJson: { productIds: ["icon-water-2"], monthlyTotal: 0 },
    });

    const rawToken = res.confirmationToken;
    expect(rawToken).toBeDefined();

    const confRes = await confirmAgentConsultation(rawToken, { privacyAgreed: true, termsAgreed: true });
    expect(confRes.status).toBe("confirmed");
    expect(confRes.transitioned).toBe(true);

    const doc = mockStore.consultationRequests[res.id];
    expect(doc.status).toBe("new");
    expect(doc.leadStage).toBe("new");
    expect(doc.consent).toBe(true);
    expect(doc.consentState).toBe("customer_confirmed");
    expect(toDateVal(doc.consentAgreedAt)).toBeInstanceOf(Date);
    expect(toDateVal(doc.consentAt)).toBeInstanceOf(Date);
    expect(doc.agentConfirmExpiresAt).toBeUndefined();
    expect(doc.confirmationToken).toBeNull();
    expect(toDateVal(doc.updatedAt)).toBeInstanceOf(Date);

    expect(postEffectsSpy).toHaveBeenCalledTimes(1);
    expect(mockAutoAssign).toHaveBeenCalledTimes(1);
    expect(mockOpNotif).toHaveBeenCalledTimes(1);
  });

  it("3. 재확인 → 0회 (추가 뒤 처리 없음)", async () => {
    const res = await createConsultationCore({
      name: "재확인고객",
      phone: "010-3333-4444",
      source: "agent",
      status: "agent_pending_confirmation",
      idempotencyKey: "33333333-3333-4333-8333-333333333333",
    });

    const rawToken = res.confirmationToken;
    await confirmAgentConsultation(rawToken, { privacyAgreed: true, termsAgreed: true });
    expect(postEffectsSpy).toHaveBeenCalledTimes(1);

    await expect(confirmAgentConsultation(rawToken, { privacyAgreed: true, termsAgreed: true })).rejects.toThrow();
    expect(postEffectsSpy).toHaveBeenCalledTimes(1);
  });

  it("4. 일괄 변경으로 확인 대기(agent_pending_confirmation) → 확정(confirmed) 전이 거부", async () => {
    const res = await createConsultationCore({
      name: "일괄변경방어고객",
      phone: "010-4444-5555",
      source: "agent",
      status: "agent_pending_confirmation",
      idempotencyKey: "44444444-4444-4444-8444-444444444444",
    });

    const caller = leadSearchRouter.createCaller({
      user: { openId: "pres-1", role: "president" },
    } as any);

    await expect(
      caller.bulkUpdate({ ids: [res.id], status: "confirmed" })
    ).rejects.toThrow(/고객 확인 대기 건은 고객 본인 확인을 통해서만 확정할 수 있습니다/);
  });

  it("5. 사람 폼 접수가 같은 번호의 확인 대기 에이전트 건을 중복으로 보지 않음 · 같은 번호 에이전트 재접수는 중복", async () => {
    const sharedPhone = "010-5555-6666";

    // 1) 에이전트 접수 1건
    const agentRes1 = await createConsultationCore({
      name: "에이전트선행",
      phone: sharedPhone,
      source: "agent",
      status: "agent_pending_confirmation",
      idempotencyKey: "55555555-5555-4555-8555-555555555551",
    });
    expect((agentRes1 as any).isDuplicate).toBeFalsy();

    // 2) 같은 번호의 사람 폼 접수 -> 중복으로 보지 않고 새 접수 성공
    const humanRes = await createConsultationCore({
      name: "사람고객",
      phone: sharedPhone,
      source: "home_tour",
      status: "new",
      idempotencyKey: "55555555-5555-4555-8555-555555555552",
      consent: true,
      preferredAt: new Date(Date.now() + 24 * 3600000).toISOString(),
    });
    expect((humanRes as any).isDuplicate).toBeFalsy();
    expect(humanRes.id).toBe("55555555-5555-4555-8555-555555555552");

    // 3) 같은 번호의 에이전트 재접수 -> 중복으로 판정
    const agentRes2 = await createConsultationCore({
      name: "에이전트후속",
      phone: sharedPhone,
      source: "agent",
      status: "agent_pending_confirmation",
      idempotencyKey: "55555555-5555-4555-8555-555555555553",
    });
    expect((agentRes2 as any).isDuplicate).toBe(true);
  });

  it("6. '0000…' UUID로 만료 시각이 미래인 대기 건 100건이 있어도 만료 대상이 정상 처리됨", async () => {
    const now = new Date();
    // 미래 만료 100건 (0000... ID)
    for (let i = 0; i < 100; i++) {
      const id = `00000000-0000-0000-0000-${i.toString().padStart(12, "0")}`;
      mockStore.consultationRequests[id] = {
        id,
        source: "agent",
        status: "agent_pending_confirmation",
        agentConfirmExpiresAt: new Date(now.getTime() + 24 * 3600000),
        phone: "010-1111-0000",
      };
    }

    // 만료 대상 1건 (zzzz... ID)
    const expiredId = "zzzzzzzz-9999-9999-9999-999999999999";
    mockStore.consultationRequests[expiredId] = {
      id: expiredId,
      source: "agent",
      status: "agent_pending_confirmation",
      agentConfirmExpiresAt: new Date(now.getTime() - 10000),
      phone: "010-9999-8888",
    };

    const res = await expireUnconfirmedAgentIntakes();
    expect(res.expiredCount).toBe(1);
    expect(mockStore.consultationRequests[expiredId].status).toBe("expired");
    expect(mockStore.consultationRequests[expiredId].phone).toBe("010-****-****",);
    expect(mockStore.consultationRequests[expiredId].agentConfirmExpiresAt).toBeUndefined();
  });

  it("7. 확인된 건은 만료 작업 뒤에도 status·phone 불변", async () => {
    const now = new Date();
    const confirmedId = "confirmed-lead-keep";
    const encPhone = "enc:v1:validphone";
    mockStore.consultationRequests[confirmedId] = {
      id: confirmedId,
      source: "agent",
      status: "new",
      phone: encPhone,
      agentConfirmExpiresAt: new Date(now.getTime() - 10000),
    };

    await expireUnconfirmedAgentIntakes();
    const doc = mockStore.consultationRequests[confirmedId];
    expect(doc.status).toBe("new");
    expect(doc.phone).toBe(encPhone);
    expect(doc.agentConfirmExpiresAt).toBeUndefined();
  });

  it("8. 확인·만료된 건 150건 누적 + 대기 1건(옛 문서, createdAt 72시간 경과) → 대기 건 처리", async () => {
    const now = new Date();
    for (let i = 0; i < 150; i++) {
      const id = `legacy-old-${i.toString().padStart(4, "0")}`;
      mockStore.consultationRequests[id] = {
        id,
        source: "agent",
        status: i % 2 === 0 ? "new" : "expired",
        agentConfirmExpiresAt: new Date(now.getTime() - (100 + i) * 3600000),
        createdAt: new Date(now.getTime() - 100 * 3600000),
      };
    }

    const targetPendingId = "target-pending-legacy";
    mockStore.consultationRequests[targetPendingId] = {
      id: targetPendingId,
      source: "agent",
      status: "agent_pending_confirmation",
      createdAt: new Date(now.getTime() - 75 * 3600000),
      phone: "010-7777-6666",
    };

    const res = await expireUnconfirmedAgentIntakes();
    expect(res.expiredCount).toBe(1);
    expect(mockStore.consultationRequests[targetPendingId].status).toBe("expired");
    expect(mockStore.consultationRequests[targetPendingId].phone).toBe("010-****-****",);

    for (let i = 0; i < 150; i++) {
      const id = `legacy-old-${i.toString().padStart(4, "0")}`;
      expect(mockStore.consultationRequests[id].agentConfirmExpiresAt).toBeUndefined();
    }
  });

  it("9. 동시 확인 2건(트랜잭션 직렬 실행) → 뒤 처리 1회만 실행", async () => {
    const res = await createConsultationCore({
      name: "동시확인고객",
      phone: "010-8888-9999",
      source: "agent",
      status: "agent_pending_confirmation",
      idempotencyKey: "88888888-8888-4888-8888-888888888888",
    });

    const rawToken = res.confirmationToken;

    // 엄격한 직렬 트랜잭션 목 환경에서 2개 확인 동시 호출
    const call1 = confirmAgentConsultation(rawToken, { privacyAgreed: true, termsAgreed: true });
    const call2 = confirmAgentConsultation(rawToken, { privacyAgreed: true, termsAgreed: true }).catch((e) => e);

    const [r1, r2] = await Promise.all([call1, call2]);
    expect(r1.transitioned).toBe(true);
    expect(r2.alreadyConfirmed).toBe(true);
    expect(postEffectsSpy).toHaveBeenCalledTimes(1);
    expect(mockAutoAssign).toHaveBeenCalledTimes(1);
  });

  it("10. 같은 KST 날짜에 실제 생성 함수 연속 2회(에이전트 → 사람), 기존 문서에 tx.create 하면 throw하는 목에서 사람 접수 성공", async () => {
    const phone = "010-9999-1111";

    const agentRes = await createConsultationAtomic({
      idempotencyKey: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
      name: "에이전트접수",
      phone,
      source: "agent",
      status: "agent_pending_confirmation",
    });
    expect(agentRes.isDuplicate).toBe(false);

    // 에이전트 접수는 rate_guard를 남기지 않으므로 에이전트 접수 직후 rate_guard는 비어 있음
    const phoneHash = hashPhoneNumber(phone);
    expect(mockStore.rate_guard[phoneHash]).toBeUndefined();

    // 같은 날짜 사람 접수 -> leadGuard 문서가 존재하지만 tx.set으로 덮어써서 tx.create의 throw를 피하고 성공
    // 실제 checkPhoneRateGuard도 에이전트 접수에 의해 차단되지 않고 통과
    const humanRes = await createConsultationAtomic({
      idempotencyKey: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
      name: "사람접수",
      phone,
      source: "home_tour",
      status: "new",
      consent: true,
    });
    expect(humanRes.isDuplicate).toBe(false);
    expect(humanRes.id).toBe("bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb");

    // 사람 접수는 rate_guard 문서를 남기므로, 사람 폼 연속 호출 시 실제 checkPhoneRateGuard로 차단됨
    expect(mockStore.rate_guard[phoneHash]).toBeDefined();
    const rateAfterHuman = await checkPhoneRateGuard(phone);
    expect(rateAfterHuman.allowed).toBe(false);
  });

  it("11. 확인 tx에서 같은 번호 30일 내 사람 건이 있으면 duplicateOf 합치기 & 뒤 처리 0회", async () => {
    const phone = "010-9999-2222";

    // 1) 사람 접수 먼저 생성
    const humanRes = await createConsultationCore({
      idempotencyKey: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      name: "선행사람",
      phone,
      source: "home_tour",
      status: "new",
      consent: true,
      preferredAt: new Date(Date.now() + 24 * 3600000).toISOString(),
    });
    expect((humanRes as any).isDuplicate).toBeFalsy();

    // 2) 에이전트 접수 생성 (사람 접수가 있어도 에이전트 접수 생성은 성공)
    const agentDocId = "dddddddd-dddd-4ddd-8ddd-dddddddddddd";
    const agentRes = await createConsultationAtomic({
      idempotencyKey: agentDocId,
      name: "후행에이전트",
      phone,
      source: "agent",
      status: "agent_pending_confirmation",
    });
    expect(agentRes.isDuplicate).toBe(false);

    postEffectsSpy.mockClear();

    // 3) 확인 시 사람 건을 감지하여 duplicateOf 합치기 & postCreateEffects 0회
    const confRes = await confirmAgentConsultation(agentRes.confirmationToken!, { privacyAgreed: true, termsAgreed: true });
    expect(confRes.transitioned).toBe(true);

    const doc = mockStore.consultationRequests[agentDocId];
    expect(doc.duplicateOf).toBe(humanRes.id);
    expect(postEffectsSpy).toHaveBeenCalledTimes(0);
  });

  it("12. 사람 폼 경로 docData·배정·알림이 이전과 같음 (대조 단언)", async () => {
    postEffectsSpy.mockClear();
    mockAutoAssign.mockClear();
    mockOpNotif.mockClear();

    const humanRes = await createConsultationCore({
      idempotencyKey: "eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee",
      name: "원조사람고객",
      phone: "010-9999-3333",
      source: "home_tour",
      status: "new",
      consent: true,
      preferredAt: new Date(Date.now() + 24 * 3600000).toISOString(),
    });

    const doc = mockStore.consultationRequests[humanRes.id];
    expect(doc).toBeDefined();
    expect(toDateVal(doc.consentAgreedAt)).toBeInstanceOf(Date);
    expect(toDateVal(doc.consentAt)).toBeInstanceOf(Date);
    expect(doc.status).toBe("new");
    expect(doc.leadStage).toBe("new");
    expect("agentConfirmExpiresAt" in doc).toBe(false);
    expect("consentState" in doc).toBe(false);

    expect(postEffectsSpy).toHaveBeenCalledTimes(1);
    expect(mockAutoAssign).toHaveBeenCalledTimes(1);
    expect(mockOpNotif).toHaveBeenCalledTimes(1);
  });

  it("13. 72시간 지난 확인 호출 시 410 에러 및 문서가 실제로 expired·전화 가림·토큰 소거 저장", async () => {
    const expiredLeadId = "72h-expired-lead-id";
    const rawToken = "raw-expired-token-72h";
    const encPhone = "enc:v1:01099998888";
    mockStore.consultationRequests[expiredLeadId] = {
      id: expiredLeadId,
      source: "agent",
      status: "agent_pending_confirmation",
      createdAt: new Date(Date.now() - 73 * 3600000),
      phone: encPhone,
      confirmationToken: "sealed-tok",
      confirmationTokenHash: hashLeadToken(rawToken),
      agentConfirmExpiresAt: new Date(Date.now() - 3600000),
    };

    await expect(confirmAgentConsultation(rawToken, { privacyAgreed: true, termsAgreed: true })).rejects.toMatchObject({
      statusCode: 410,
      code: "EXPIRED",
    });

    const doc = mockStore.consultationRequests[expiredLeadId];
    expect(doc.status).toBe("expired");
    expect(doc.leadStage).toBe("expired");
    expect(doc.phone).toBe("010-****-****");
    expect(doc.confirmationToken).toBeNull();
    expect(doc.confirmationTokenHash).toBeNull();
    expect(doc.agentConfirmExpiresAt).toBeUndefined();
    expect(postEffectsSpy).toHaveBeenCalledTimes(0);
  });

  it("14. 반영 뒤 오류 재실행(UNAVAILABLE 1회 throw 후 재실행) → 뒤 처리 정확히 1회·감사로그 1회·응답 transitioned", async () => {
    const res = await createConsultationCore({
      name: "재실행고객",
      phone: "010-7777-1111",
      source: "agent",
      status: "agent_pending_confirmation",
      idempotencyKey: "77777777-7777-4777-8777-777777777777",
    });

    const rawToken = res.confirmationToken;
    txPostCommitSimulateMode = "throw_unavailable_once";
    const confirmRes = await confirmAgentConsultation(rawToken, { privacyAgreed: true, termsAgreed: true });

    expect(confirmRes.transitioned).toBe(true);
    expect(confirmRes.status).toBe("confirmed");
    expect(confirmRes.alreadyConfirmed).toBe(false);

    expect(postEffectsSpy).toHaveBeenCalledTimes(1);
    expect(mockAutoAssign).toHaveBeenCalledTimes(1);

    const auditLogs = Object.values(mockStore.auditLogs).filter(
      (log) => log.action === "agent_intake_confirmed" && log.consultationId === res.id
    );
    expect(auditLogs.length).toBe(1);
  });

  it("15. 반영 뒤 끝내 throw(재시도 소진) → 마커 callId 일치로 catch 복구 → 뒤 처리 1회·감사로그 1회·응답 transitioned", async () => {
    const res = await createConsultationCore({
      name: "재시도소진고객",
      phone: "010-7777-2222",
      source: "agent",
      status: "agent_pending_confirmation",
      idempotencyKey: "77777777-7777-4777-8777-888888888888",
    });

    const rawToken = res.confirmationToken;
    txPostCommitSimulateMode = "throw_unavailable_exhausted";
    const confirmRes = await confirmAgentConsultation(rawToken, { privacyAgreed: true, termsAgreed: true });

    expect(confirmRes.transitioned).toBe(true);
    expect(confirmRes.status).toBe("confirmed");
    expect(confirmRes.alreadyConfirmed).toBe(false);

    expect(postEffectsSpy).toHaveBeenCalledTimes(1);
    expect(mockAutoAssign).toHaveBeenCalledTimes(1);

    const auditLogs = Object.values(mockStore.auditLogs).filter(
      (log) => log.action === "agent_intake_confirmed" && log.consultationId === res.id
    );
    expect(auditLogs.length).toBe(1);
  });

  it("16. 병합 건 반영 뒤 오류 → 뒤 처리 0회·감사로그 1회", async () => {
    const phone = "010-7777-3333";
    const humanRes = await createConsultationCore({
      idempotencyKey: "human-dup-test-idemp-key-16",
      name: "기존사람고객",
      phone,
      source: "home_tour",
      status: "new",
      consent: true,
      preferredAt: new Date(Date.now() + 24 * 3600000).toISOString(),
    });
    postEffectsSpy.mockClear();
    mockAutoAssign.mockClear();

    const agentRes = await createConsultationAtomic({
      idempotencyKey: "agent-dup-test-idemp-key-16",
      name: "병합에이전트고객",
      phone,
      source: "agent",
      status: "agent_pending_confirmation",
    });

    txPostCommitSimulateMode = "throw_unavailable_once";
    const confirmRes = await confirmAgentConsultation(agentRes.confirmationToken!, { privacyAgreed: true, termsAgreed: true });

    expect(confirmRes.transitioned).toBe(true);
    expect(postEffectsSpy).toHaveBeenCalledTimes(0);
    expect(mockAutoAssign).toHaveBeenCalledTimes(0);

    const doc = mockStore.consultationRequests[agentRes.id];
    expect(doc.duplicateOf).toBe(humanRes.id);

    const auditLogs = Object.values(mockStore.auditLogs).filter(
      (log) => log.action === "agent_intake_confirmed" && log.consultationId === agentRes.id
    );
    expect(auditLogs.length).toBe(1);
  });

  it("17. 뒤 처리 직전 마커 get 이 throw 해도(목) 뒤 처리 1회", async () => {
    const res = await createConsultationCore({
      name: "마커오류고객",
      phone: "010-7777-5555",
      source: "agent",
      status: "agent_pending_confirmation",
      idempotencyKey: "77777777-7777-4777-8777-999999999999",
    });

    const rawToken = res.confirmationToken;
    postEffectsSpy.mockClear();
    mockAutoAssign.mockClear();

    markerGetOutsideTxThrow = true;
    try {
      const confirmRes = await confirmAgentConsultation(rawToken, { privacyAgreed: true, termsAgreed: true });

      expect(confirmRes.transitioned).toBe(true);
      expect(confirmRes.status).toBe("confirmed");
      expect(confirmRes.alreadyConfirmed).toBe(false);

      expect(postEffectsSpy).toHaveBeenCalledTimes(1);
      expect(mockAutoAssign).toHaveBeenCalledTimes(1);

      const auditLogs = Object.values(mockStore.auditLogs).filter(
        (log) => log.action === "agent_intake_confirmed" && log.consultationId === res.id
      );
      expect(auditLogs.length).toBe(1);
    } finally {
      markerGetOutsideTxThrow = false;
    }
  });
});
