import { describe, it, expect, vi, beforeEach } from "vitest";
import { closeMonth, confirmSettlement, markPaid } from "./db/partnerSettlements.js";
import { exportPartnerSettlementCsv, getMonthlySettlementSummary } from "./db/partnerSettlementExport.js";
import { computeCurrentCommission, CommissionNotConfiguredError } from "./db/partnerSettings.js";
import { partnerSettlementRouter } from "./routers/partnerSettlementRouter.js";
import { partnerPortalRouter } from "./routers/partnerPortal.js";
import { partnerCampaignRouter } from "./routers/partnerCampaignRouter.js";
import * as partnerSettingsDb from "./db/partnerSettings.js";
import * as partnerReferralsDb from "./db/partnerReferrals.js";
import * as partnerPortalDb from "./db/partnerPortal.js";

const settlementsStore: Record<string, any> = {};
const partnerSettlementsStore: Record<string, any> = {};
const consultationStore: Record<string, any> = {};
const referralCodesStore: Record<string, any> = {};
const campaignStore: Record<string, any> = {};
let auditLogs: any[] = [];
let writeCount = 0;
let shouldRejectConsultationGet = false;
let shouldRejectThirdPageUpdate = false;

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      let written = false;
      const tx = {
        get: async (ref: any) => {
          if (written) throw new Error("READ_AFTER_WRITE_VIOLATION");
          return ref.get();
        },
        set: async (ref: any, d: any, o?: any) => { written = true; writeCount++; return ref.set(d, o); },
        update: async (ref: any, d: any) => {
          written = true;
          writeCount++;
          if (shouldRejectThirdPageUpdate && ref?.id === "2026-10_p5") throw new Error("PAGE_3_REJECTED");
          return ref.update ? ref.update(d) : ref.set(d, { merge: true });
        },
      };
      return cb(tx);
    }),
    collection: vi.fn((col: string) => {
      if (col === "settlements") {
        return {
          doc: vi.fn((id: string) => ({
            id,
            get: vi.fn(async () => ({ exists: Boolean(settlementsStore[id]), data: () => settlementsStore[id] })),
            set: vi.fn(async (d: any) => { writeCount++; settlementsStore[id] = { ...(settlementsStore[id] || {}), ...d }; }),
          })),
        };
      }
      if (col === "partnerSettlements") {
        const createQuery = () => {
          const filters: Array<{ field: string; op: string; val: any }> = [];
          let limitNum = 500;
          let afterId: string | null = null;
          const q: any = {
            where: vi.fn((field: string, op: string, val: any) => {
              filters.push({ field, op, val });
              return q;
            }),
            orderBy: vi.fn(() => q),
            startAfter: vi.fn((lastDocOrId: any) => {
              afterId = typeof lastDocOrId === "string" ? lastDocOrId : (lastDocOrId?.id ?? null);
              return q;
            }),
            limit: vi.fn((num: number) => {
              limitNum = num;
              return q;
            }),
            get: vi.fn(async () => {
              let entries = Object.entries(partnerSettlementsStore).filter(([id, data]) => {
                return filters.every((f) => {
                  if (f.op === "==") return data[f.field] === f.val;
                  return true;
                });
              });
              if (afterId) {
                const idx = entries.findIndex(([id]) => id === afterId);
                if (idx >= 0) entries = entries.slice(idx + 1);
              }
              const paged = entries.slice(0, limitNum);
              return {
                empty: paged.length === 0,
                docs: paged.map(([id, data]) => ({
                  id,
                  data: () => data,
                  ref: {
                    id,
                    get: vi.fn(async () => ({
                      exists: Boolean(partnerSettlementsStore[id]),
                      data: () => partnerSettlementsStore[id],
                      ref: {
                        id,
                        update: vi.fn(async (d: any) => {
                          writeCount++;
                          if (shouldRejectThirdPageUpdate && id === "2026-10_p5") throw new Error("PAGE_3_REJECTED");
                          partnerSettlementsStore[id] = { ...(partnerSettlementsStore[id] || {}), ...d };
                        }),
                      },
                    })),
                    set: vi.fn(async (d: any) => { writeCount++; partnerSettlementsStore[id] = { ...(partnerSettlementsStore[id] || {}), ...d }; }),
                    update: vi.fn(async (d: any) => {
                      writeCount++;
                      if (shouldRejectThirdPageUpdate && id === "2026-10_p5") throw new Error("PAGE_3_REJECTED");
                      partnerSettlementsStore[id] = { ...(partnerSettlementsStore[id] || {}), ...d };
                    }),
                  },
                })),
              };
            }),
          };
          return q;
        };
        return {
          doc: vi.fn((id: string) => ({
            id,
            get: vi.fn(async () => ({ exists: Boolean(partnerSettlementsStore[id]), data: () => partnerSettlementsStore[id] })),
            set: vi.fn(async (d: any) => { writeCount++; partnerSettlementsStore[id] = { ...(partnerSettlementsStore[id] || {}), ...d }; }),
            update: vi.fn(async (d: any) => { writeCount++; partnerSettlementsStore[id] = { ...(partnerSettlementsStore[id] || {}), ...d }; }),
          })),
          where: vi.fn((f: string, op: string, val: any) => createQuery().where(f, op, val)),
          get: vi.fn(async () => createQuery().get()),
        };
      }
      if (col === "consultationRequests") {
        return {
          doc: vi.fn((id: string) => ({
            id,
            get: vi.fn(async () => {
              if (shouldRejectConsultationGet && id === "rej-1") throw new Error("CONSULTATION_LOOKUP_REJECTED");
              return { exists: Boolean(consultationStore[id]), data: () => consultationStore[id] };
            }),
          })),
        };
      }
      if (col === "referralCodes") {
        return {
          doc: vi.fn((code: string) => ({
            id: code,
            get: vi.fn(async () => ({ exists: Boolean(referralCodesStore[code]), data: () => referralCodesStore[code] })),
          })),
          where: vi.fn((field: string, op: string, val: string) => ({
            limit: vi.fn(() => ({
              get: vi.fn(async () => {
                const matches = Object.entries(referralCodesStore)
                  .filter(([k, v]) => (field === "code" ? (v.code === val || k === val) : true))
                  .map(([id, data]) => ({ id, data: () => data }));
                return { docs: matches, empty: matches.length === 0 };
              }),
            })),
          })),
        };
      }
      if (col === "partnerCampaigns") {
        return {
          where: vi.fn((field: string, op: string, val: string) => ({
            limit: vi.fn(() => ({
              get: vi.fn(async () => {
                const found = campaignStore[val];
                return { docs: found ? [{ data: () => found }] : [], empty: !found };
              }),
            })),
          })),
        };
      }
      const dummyColl: any = {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })), set: vi.fn() })),
        where: vi.fn(() => dummyColl),
        limit: vi.fn(() => dummyColl),
        orderBy: vi.fn(() => dummyColl),
        get: vi.fn(async () => ({ docs: [], empty: true })),
        add: vi.fn(async (d: any) => { auditLogs.push(d); return { id: "audit-1" }; }),
      };
      return dummyColl;
    }),
  },
}));

function makeCtx(user: any) {
  return { user, req: { headers: {} } as any, res: {} as any };
}

describe("COWAY-FIX-C: settlement.failclosed.test.ts", () => {
  const ym = "2026-10";

  beforeEach(() => {
    vi.restoreAllMocks();
    auditLogs = [];
    writeCount = 0;
    shouldRejectConsultationGet = false;
    shouldRejectThirdPageUpdate = false;
    for (const k of Object.keys(settlementsStore)) delete settlementsStore[k];
    for (const k of Object.keys(partnerSettlementsStore)) delete partnerSettlementsStore[k];
    for (const k of Object.keys(consultationStore)) delete consultationStore[k];
    for (const k of Object.keys(referralCodesStore)) delete referralCodesStore[k];
    for (const k of Object.keys(campaignStore)) delete campaignStore[k];
  });

  it("Variant 1: CMS 단가표 미설정 시 SERVICE_UNAVAILABLE 발생 및 금액 미산출", { timeout: 5000 }, async () => {
    vi.spyOn(partnerSettingsDb, "getCommissionTiers").mockRejectedValue(new CommissionNotConfiguredError("수수료 CMS 미설정"));
    vi.spyOn(partnerSettingsDb, "getCommissionTable").mockRejectedValue(new CommissionNotConfiguredError("수수료 CMS 미설정"));
    await expect(computeCurrentCommission(5)).rejects.toThrow("수수료 CMS 미설정");
    await expect(computeCurrentCommission(5)).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });

  it("Variant 2: 스냅샷 부재 시 CSV 생성 실패 (현재 자료 재계산 금지)", { timeout: 5000 }, async () => {
    settlementsStore[ym] = { yearMonth: ym, status: "confirmed" };
    await expect(exportPartnerSettlementCsv({ year: 2026, month: 10, actorId: "admin-1" })).rejects.toThrow("스냅샷이 존재하지 않아 CSV를 생성할 수 없습니다.");
  });

  it("Variant 3: 상담 조회 reject 시 confirm throw 및 쓰기 0회 단언", { timeout: 5000 }, async () => {
    shouldRejectConsultationGet = true;
    vi.spyOn(partnerSettingsDb, "getCommissionTable").mockResolvedValue([{ track: "contract", minCount: 0, perUnitKrw: 180000, label: "T1" }, { track: "referral", minCount: 0, perUnitKrw: 50000, label: "R1" }] as any);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue([{ id: "u1", referralCode: "p1", consultationId: "rej-1", createdAt: new Date("2026-10-01") }] as any);
    writeCount = 0;
    await expect(confirmSettlement(ym, "admin-1", undefined, { partnerId: "p1" })).rejects.toThrow("CONSULTATION_LOOKUP_REJECTED");
    expect(writeCount).toBe(0);
    expect(partnerSettlementsStore[`${ym}_p1`]).toBeUndefined();
  });

  it("Variant 4: 재확정 멱등성 — 같은 키 재시도(동일값·쓰기0·감사0) 및 다른 키(CONFLICT·쓰기0)", { timeout: 5000 }, async () => {
    const existingSnap = { partnerId: "p1", contracts: 2, grossAmount: 360000, bankName: "국민", status: "confirmed" };
    partnerSettlementsStore[`${ym}_p1`] = { partnerId: "p1", yearMonth: ym, status: "confirmed", idempotencyKey: "key-1", snapshot: existingSnap };
    const presidentCtx = makeCtx({ id: "pres-1", openId: "pres-1", role: "president" });
    const caller = partnerSettlementRouter.createCaller(presidentCtx);
    writeCount = 0; auditLogs = [];
    const res = await caller.confirm({ yearMonth: ym, partnerId: "p1", idempotencyKey: "key-1" });
    expect(res.snapshot).toEqual(existingSnap);
    expect(writeCount).toBe(0);
    expect(auditLogs.length).toBe(0);
    writeCount = 0;
    await expect(caller.confirm({ yearMonth: ym, partnerId: "p1", idempotencyKey: "key-diff" })).rejects.toMatchObject({ code: "CONFLICT" });
    expect(writeCount).toBe(0);
  });

  it("Variant 5: 월 요약 성사 판정 — new/lost/없음(0원 3건) 및 같은 상담 A·B코드(1건+attributedElsewhere 1건)", { timeout: 5000 }, async () => {
    vi.spyOn(partnerSettingsDb, "getCommissionTiers").mockResolvedValue([
      { track: "contract", minCount: 0, perUnitKrw: 180000, label: "T1" },
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "R1" },
    ] as any);
    vi.spyOn(partnerReferralsDb, "listReferralCodes").mockResolvedValue([{ code: "CODE_A" }, { code: "CODE_B" }] as any);
    consultationStore["c-new"] = { leadStage: "new" }; consultationStore["c-lost"] = { leadStage: "lost" }; consultationStore["c-won"] = { leadStage: "won" };
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValueOnce([
      { id: "u1", referralCode: "CODE_A", consultationId: "c-new", createdAt: new Date("2026-10-01") },
      { id: "u2", referralCode: "CODE_A", consultationId: "c-lost", createdAt: new Date("2026-10-02") },
      { id: "u3", referralCode: "CODE_A", consultationId: "c-missing", createdAt: new Date("2026-10-03") },
    ] as any);
    const sum1 = await getMonthlySettlementSummary(ym);
    expect(sum1.totalDeals).toBe(0); expect(sum1.totalGrossAmount).toBe(0); expect(sum1.unresolved).toBe(3);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValueOnce([
      { id: "u4", referralCode: "CODE_A", consultationId: "c-won", createdAt: new Date("2026-10-01T00:00:00Z") },
      { id: "u5", referralCode: "CODE_B", consultationId: "c-won", createdAt: new Date("2026-10-02T00:00:00Z") },
    ] as any);
    const sum2 = await getMonthlySettlementSummary(ym);
    expect(sum2.totalDeals).toBe(1);
    expect(sum2.unresolved).toBe(1);
    expect(sum2.unresolvedItems[0].reason).toBe("attributedElsewhere");
  });

  it("Variant 6: markPaid 페이지네이션 — pageSize 2/confirmed 5(전체 paid) 및 3번째 페이지 reject 격리", { timeout: 5000 }, async () => {
    settlementsStore[ym] = { yearMonth: ym, status: "confirmed" };
    for (let i = 1; i <= 5; i++) {
      partnerSettlementsStore[`${ym}_p${i}`] = { partnerId: `p${i}`, yearMonth: ym, status: "confirmed", snapshot: { status: "confirmed" } };
    }
    await markPaid(ym, "admin-1", undefined, 2);
    for (let i = 1; i <= 5; i++) expect(partnerSettlementsStore[`${ym}_p${i}`].status).toBe("paid");
    expect(settlementsStore[ym].status).toBe("paid");
    expect(settlementsStore[ym].paidStatus).toBe("paid");

    settlementsStore[ym] = { yearMonth: ym, status: "confirmed" };
    for (let i = 1; i <= 5; i++) {
      partnerSettlementsStore[`${ym}_p${i}`] = { partnerId: `p${i}`, yearMonth: ym, status: "confirmed", snapshot: { status: "confirmed" } };
    }
    shouldRejectThirdPageUpdate = true;
    await expect(markPaid(ym, "admin-1", undefined, 2)).rejects.toThrow("PAGE_3_REJECTED");
    expect(partnerSettlementsStore[`${ym}_p1`].status).toBe("paid");
    expect(partnerSettlementsStore[`${ym}_p4`].status).toBe("paid");
    expect(partnerSettlementsStore[`${ym}_p5`].status).toBe("confirmed");
    expect(settlementsStore[ym].paidStatus).toBe("paying");
    expect(settlementsStore[ym].paidError).toContain("PAGE_3_REJECTED");
  });

  it("Variant 7: 지점/소유권 격리 — campaign FORBIDDEN 및 issueToken {partnerId:A, partnerId:B} FORBIDDEN", { timeout: 5000 }, async () => {
    const mgrCtx = makeCtx({ id: "m1", openId: "mgr-1", role: "manager", branchId: "branch-A" });
    const campCaller = partnerCampaignRouter.createCaller(mgrCtx);
    campaignStore["camp-b"] = { slug: "camp-b", branchId: "branch-B" };
    campaignStore["camp-nobranch"] = { slug: "camp-nobranch" };
    await expect(campCaller.conversions({ slug: "camp-b" })).rejects.toMatchObject({ code: "FORBIDDEN" });
    await expect(campCaller.conversions({ slug: "camp-nobranch" })).rejects.toMatchObject({ code: "FORBIDDEN" });

    vi.spyOn(partnerPortalDb, "resolvePartnerBranchId").mockResolvedValue("branch-A");
    const portalCaller = partnerPortalRouter.createCaller(mgrCtx);

    referralCodesStore["code-valid"] = { code: "code-valid", partnerId: "partner-A", branchId: "branch-A", enabled: true };
    const issueRes = await portalCaller.issueToken({ partnerId: "partner-A", code: "code-valid" });
    expect(issueRes.token).toBeDefined();
    expect(issueRes.expiresInDays).toBe(30);

    referralCodesStore["code-conflict"] = { code: "code-conflict", partnerId: "partner-B", branchId: "branch-A", enabled: true };
    await expect(portalCaller.issueToken({ partnerId: "partner-A", code: "code-conflict" })).rejects.toMatchObject({ code: "FORBIDDEN" });

    referralCodesStore["code-no-partner"] = { code: "code-no-partner", branchId: "branch-A", enabled: true };
    await expect(portalCaller.issueToken({ partnerId: "partner-A", code: "code-no-partner" })).rejects.toMatchObject({ code: "FORBIDDEN" });

    await expect(portalCaller.issueToken({ partnerId: "partner-A", code: "code-non-existent" })).rejects.toMatchObject({ code: "NOT_FOUND" });

    referralCodesStore["code-branch-mismatch"] = { code: "code-branch-mismatch", partnerId: "partner-A", branchId: "branch-B", enabled: true };
    await expect(portalCaller.issueToken({ partnerId: "partner-A", code: "code-branch-mismatch" })).rejects.toMatchObject({ code: "FORBIDDEN" });

    const settleCaller = partnerSettlementRouter.createCaller(mgrCtx);
    await expect(settleCaller.getMonthly({ yearMonth: ym })).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("Variant 8: markPaid 시 confirmed만 paid 및 snapshot.status 객체 필드 단언 (:162)", { timeout: 5000 }, async () => {
    settlementsStore[ym] = { yearMonth: ym, status: "confirmed" };
    partnerSettlementsStore[`${ym}_p1`] = { partnerId: "p1", yearMonth: ym, status: "confirmed", snapshot: { status: "confirmed" } };
    partnerSettlementsStore[`${ym}_p2`] = { partnerId: "p2", yearMonth: ym, status: "closed" };
    await markPaid(ym, "admin-1");
    expect(partnerSettlementsStore[`${ym}_p1`].status).toBe("paid");
    expect(partnerSettlementsStore[`${ym}_p1`].snapshot.status).toBe("paid");
    expect(partnerSettlementsStore[`${ym}_p2`].status).toBe("closed");
  });

  it("Variant 9: snapshot 없는 confirmed 1건 시 throw 및 paidStatus paying, 파트너 쓰기 0회 단언", { timeout: 5000 }, async () => {
    settlementsStore[ym] = { yearMonth: ym, status: "confirmed" };
    partnerSettlementsStore[`${ym}_nosnap`] = { partnerId: "nosnap", yearMonth: ym, status: "confirmed" };
    await expect(markPaid(ym, "admin-1")).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
    expect(partnerSettlementsStore[`${ym}_nosnap`].status).toBe("confirmed");
    expect(settlementsStore[ym].paidStatus).toBe("paying");
    expect(settlementsStore[ym].paidError).toContain("스냅샷 없는 확정 문서");
  });

  it("Variant 10: getCommissionTable 호출 시 contract 또는 referral 트랙 누락되면 SERVICE_UNAVAILABLE", { timeout: 5000 }, async () => {
    vi.spyOn(partnerSettingsDb, "getCommissionTiers").mockResolvedValueOnce([
      { track: "contract", minCount: 0, perUnitKrw: 180000, label: "T1" },
    ] as any);
    await expect(partnerSettingsDb.getCommissionTable()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });

  it("Variant 11: 상담 get reject 시 월 요약 전체 throw", { timeout: 5000 }, async () => {
    vi.spyOn(partnerSettingsDb, "getCommissionTiers").mockResolvedValue([
      { track: "contract", minCount: 0, perUnitKrw: 180000, label: "T1" },
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "R1" },
    ] as any);
    vi.spyOn(partnerReferralsDb, "listReferralCodes").mockResolvedValue([{ code: "CODE_ERR" }] as any);
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockResolvedValue([
      { id: "u-rej", referralCode: "CODE_ERR", consultationId: "rej-1", createdAt: new Date("2026-10-01") },
    ] as any);
    shouldRejectConsultationGet = true;
    await expect(getMonthlySettlementSummary(ym)).rejects.toThrow("CONSULTATION_LOOKUP_REJECTED");
  });

  it("Variant 12: usages 조회 reject 시 confirm throw 및 쓰기 0회 단언", { timeout: 5000 }, async () => {
    vi.spyOn(partnerReferralsDb, "listReferralUsages").mockRejectedValueOnce(new Error("USAGES_LOOKUP_REJECTED"));
    vi.spyOn(partnerSettingsDb, "getCommissionTable").mockResolvedValue([
      { track: "contract", minCount: 0, perUnitKrw: 180000, label: "T1" },
      { track: "referral", minCount: 0, perUnitKrw: 50000, label: "R1" },
    ] as any);
    writeCount = 0; auditLogs = [];
    await expect(confirmSettlement(ym, "admin-1", undefined, { partnerId: "p1" })).rejects.toThrow("USAGES_LOOKUP_REJECTED");
    expect(writeCount).toBe(0);
    expect(auditLogs.length).toBe(0);
  });

  it("Variant 13: getPartnerPortalSummary 소유권 단일화 — 코드 문서 없음 NOT_FOUND 및 partnerId 불일치/부재/지점불일치 FORBIDDEN", { timeout: 5000 }, async () => {
    await expect(partnerPortalDb.getPartnerPortalSummary("partner-A", "non-existent-code")).rejects.toMatchObject({ code: "NOT_FOUND" });

    referralCodesStore["code-other-owner"] = { code: "code-other-owner", partnerId: "partner-B", branchId: "branch-A", enabled: true };
    await expect(partnerPortalDb.getPartnerPortalSummary("partner-A", "code-other-owner", "branch-A")).rejects.toMatchObject({ code: "FORBIDDEN" });

    referralCodesStore["code-no-owner"] = { code: "code-no-owner", branchId: "branch-A", enabled: true };
    await expect(partnerPortalDb.getPartnerPortalSummary("partner-A", "code-no-owner", "branch-A")).rejects.toMatchObject({ code: "FORBIDDEN" });

    referralCodesStore["code-branch-diff"] = { code: "code-branch-diff", partnerId: "partner-A", branchId: "branch-B", enabled: true };
    await expect(partnerPortalDb.getPartnerPortalSummary("partner-A", "code-branch-diff", "branch-A")).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
