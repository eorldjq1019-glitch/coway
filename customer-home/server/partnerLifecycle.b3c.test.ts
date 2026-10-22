import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { appRouter } from "./routers.js";
import { withdrawPartnerInTx } from "./db/partnerWithdraw.js";
import { changeReferralCode } from "./db/partnerReferrals.js";
import { getPartnerPortalSummary, verifyPartnerPortalToken } from "./db/partnerPortal.js";
import { monthKeyKst } from "../shared/kst.js";

const referralCodesStore: Record<string, any> = {};
const consultationRequestsStore: Record<string, any> = {};
const referralUsagesStore: Record<string, any> = {};
const partnerSettlementsStore: Record<string, any> = {};
const auditLogs: any[] = [];
let writeCount = 0;
const docVersions = new Map<string, number>();

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      for (let attempt = 0; attempt < 5; attempt++) {
        const readSet = new Map<string, number>();
        const stagedWrites: Array<() => void> = [];
        let written = false;

        const tx = {
          get: async (target: any) => {
            if (written) throw new Error("READ_AFTER_WRITE_VIOLATION");
            if (target?._isQuery) {
              const snap = await target.get();
              for (const d of snap.docs) {
                const key = `${target._colName || "col"}/${d.id}`;
                readSet.set(key, docVersions.get(key) || 0);
              }
              return snap;
            }
            if (typeof target?.get === "function") {
              const snap = await target.get();
              if (target._colName && target.id) {
                const key = `${target._colName}/${target.id}`;
                readSet.set(key, docVersions.get(key) || 0);
              }
              return snap;
            }
            throw new Error("Invalid target for tx.get");
          },
          create: async (ref: any, data: any) => {
            written = true;
            const id = ref.id;
            stagedWrites.push(() => {
              writeCount++;
              if (referralCodesStore[id]) {
                const err: any = new Error("ALREADY_EXISTS: Document already exists");
                err.code = 6;
                throw err;
              }
              referralCodesStore[id] = { ...data, id };
              const key = `${ref._colName || "referralCodes"}/${id}`;
              docVersions.set(key, (docVersions.get(key) || 0) + 1);
            });
          },
          set: async (ref: any, data: any, opts?: any) => {
            written = true;
            const id = ref.id;
            stagedWrites.push(() => {
              writeCount++;
              referralCodesStore[id] = opts?.merge ? { ...referralCodesStore[id], ...data } : { ...data, id };
              const key = `${ref._colName || "referralCodes"}/${id}`;
              docVersions.set(key, (docVersions.get(key) || 0) + 1);
            });
          },
          update: async (ref: any, data: any) => {
            written = true;
            stagedWrites.push(() => {
              writeCount++;
              if (ref._colName === "referralCodes") {
                referralCodesStore[ref.id] = { ...referralCodesStore[ref.id], ...data };
              } else if (ref._colName === "consultationRequests") {
                consultationRequestsStore[ref.id] = { ...consultationRequestsStore[ref.id], ...data };
              } else if (ref._colName === "referralUsages") {
                referralUsagesStore[ref.id] = { ...referralUsagesStore[ref.id], ...data };
              }
              const key = `${ref._colName || "referralCodes"}/${ref.id}`;
              docVersions.set(key, (docVersions.get(key) || 0) + 1);
            });
          },
          delete: async (ref: any) => {
            written = true;
            stagedWrites.push(() => {
              writeCount++;
              if (ref._colName === "referralCodes") {
                delete referralCodesStore[ref.id];
              }
              const key = `${ref._colName || "referralCodes"}/${ref.id}`;
              docVersions.set(key, (docVersions.get(key) || 0) + 1);
            });
          },
        };

        const result = await cb(tx);

        let hasConflict = false;
        for (const [key, v] of readSet.entries()) {
          if ((docVersions.get(key) || 0) !== v) {
            hasConflict = true;
            break;
          }
        }

        if (hasConflict) {
          continue;
        }

        for (const apply of stagedWrites) {
          apply();
        }
        return result;
      }
      throw new Error("TRANSACTION_ABORTED: Too many retries");
    }),
    collection: vi.fn((colName: string) => {
      function makeRef(id: string) {
        return {
          id,
          _colName: colName,
          get: async () => {
            let data: any = null;
            if (colName === "referralCodes") data = referralCodesStore[id];
            else if (colName === "consultationRequests") data = consultationRequestsStore[id];
            else if (colName === "referralUsages") data = referralUsagesStore[id];
            else if (colName === "partnerSettlements") data = partnerSettlementsStore[id];
            return {
              exists: Boolean(data),
              id,
              data: () => data,
              ref: makeRef(id),
            };
          },
        };
      }

      function makeQuery(filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 500) {
        const q: any = {
          _isQuery: true,
          where: vi.fn((field: string, op: string, val: any) =>
            makeQuery([...filters, { field, op, val }], limitVal)
          ),
          limit: vi.fn((lim: number) => makeQuery(filters, lim)),
          orderBy: vi.fn(() => q),
          get: vi.fn(async () => {
            let store: Record<string, any> = {};
            if (colName === "referralCodes") store = referralCodesStore;
            else if (colName === "consultationRequests") store = consultationRequestsStore;
            else if (colName === "referralUsages") store = referralUsagesStore;
            else if (colName === "partnerSettlements") store = partnerSettlementsStore;

            let items = Object.entries(store).map(([id, data]) => ({ id, ...data }));
            for (const f of filters) {
              if (f.op === "==") {
                items = items.filter((d) => d[f.field] === f.val);
              } else if (f.op === "in" && Array.isArray(f.val)) {
                items = items.filter((d) => f.val.includes(d[f.field]));
              }
            }
            if (limitVal) items = items.slice(0, limitVal);
            return {
              empty: items.length === 0,
              size: items.length,
              docs: items.map((d) => ({
                id: d.id,
                ref: makeRef(d.id),
                data: () => d,
              })),
            };
          }),
        };
        return q;
      }

      return {
        doc: vi.fn((id: string) => makeRef(id)),
        where: vi.fn((field: string, op: string, val: any) => makeQuery([{ field, op, val }])),
        limit: vi.fn((lim: number) => makeQuery([], lim)),
        orderBy: vi.fn(() => makeQuery()),
        get: vi.fn(async () => makeQuery().get()),
      };
    }),
  },
}));

vi.mock("./db.js", async (importOriginal) => {
  const actual = await importOriginal<Record<string, any>>();
  return {
    ...actual,
    createAuditLog: vi.fn(async (data: any) => {
      auditLogs.push(data);
    }),
  };
});

function makeCaller(user: any) {
  return appRouter.createCaller({ user, req: { headers: {} } as any, res: {} as any } as any);
}

describe("PL-B3c: Partner Lifecycle & Referral Code Tests", () => {
  const presCaller = makeCaller({ id: "p-1", openId: "pres-user", role: "president" });

  beforeEach(() => {
    for (const k of Object.keys(referralCodesStore)) delete referralCodesStore[k];
    for (const k of Object.keys(consultationRequestsStore)) delete consultationRequestsStore[k];
    for (const k of Object.keys(referralUsagesStore)) delete referralUsagesStore[k];
    for (const k of Object.keys(partnerSettlementsStore)) delete partnerSettlementsStore[k];
    docVersions.clear();
    auditLogs.length = 0;
    writeCount = 0;
  });

  describe("1. 미정산 보상 존재 시 파트너 탈퇴 보류 (Task 1)", () => {
    it("approved 1건 존재 시 탈퇴 거부, 쓰기 0, 감사 0", async () => {
      referralCodesStore["CW10"] = { code: "CW10", enabled: true, ownerConsultationId: "c-10" };
      consultationRequestsStore["c-10"] = { id: "c-10", referralCode: "CW10", partnerApprovalStatus: "approved" };
      consultationRequestsStore["c-req-1"] = {
        id: "c-req-1",
        referralCode: "CW10",
        rewardStatus: "approved",
      };

      await expect(
        presCaller.partnerWithdraw.withdraw({ code: "CW10", reason: "탈퇴 시도" })
      ).rejects.toThrow(
        "정산이 끝나지 않은 보상이 있어 탈퇴를 보류합니다. 정산·지급을 마친 뒤 다시 시도하세요."
      );

      expect(writeCount).toBe(0);
      expect(auditLogs.length).toBe(0);
      expect(referralCodesStore["CW10"].enabled).toBe(true);
    });

    it("confirmed 1건 존재 시 탈퇴 거부", async () => {
      referralCodesStore["CW11"] = { code: "CW11", enabled: true };
      consultationRequestsStore["c-req-2"] = {
        id: "c-req-2",
        referralCode: "CW11",
        rewardStatus: "confirmed",
      };

      await expect(
        presCaller.partnerWithdraw.withdraw({ code: "CW11", reason: "탈퇴 시도" })
      ).rejects.toThrow("정산이 끝나지 않은 보상이 있어 탈퇴를 보류합니다.");
      expect(writeCount).toBe(0);
    });

    it("requested, review 각 상태 존재 시 탈퇴 거부", async () => {
      referralCodesStore["CW12"] = { code: "CW12", enabled: true };
      consultationRequestsStore["c-req-3"] = {
        id: "c-req-3",
        referralCode: "CW12",
        rewardStatus: "requested",
      };

      await expect(
        presCaller.partnerWithdraw.withdraw({ code: "CW12", reason: "탈퇴 시도" })
      ).rejects.toThrow("정산이 끝나지 않은 보상이 있어 탈퇴를 보류합니다.");

      consultationRequestsStore["c-req-3"].rewardStatus = "review";
      await expect(
        presCaller.partnerWithdraw.withdraw({ code: "CW12", reason: "탈퇴 시도" })
      ).rejects.toThrow("정산이 끝나지 않은 보상이 있어 탈퇴를 보류합니다.");
    });

    it("paid, void, none, pending 만 존재 시 탈퇴 성공", async () => {
      referralCodesStore["CW13"] = { code: "CW13", enabled: true, ownerConsultationId: "c-13" };
      consultationRequestsStore["c-13"] = { id: "c-13", partnerApprovalStatus: "approved" };
      consultationRequestsStore["c-paid"] = { id: "c-paid", referralCode: "CW13", rewardStatus: "paid" };
      consultationRequestsStore["c-void"] = { id: "c-void", referralCode: "CW13", rewardStatus: "void" };
      consultationRequestsStore["c-none"] = { id: "c-none", referralCode: "CW13", rewardStatus: "none" };
      consultationRequestsStore["c-pend"] = { id: "c-pend", referralCode: "CW13", rewardStatus: "pending" };

      const res = await presCaller.partnerWithdraw.withdraw({ code: "CW13", reason: "정산 완료 후 탈퇴" });
      expect(res).toEqual({ withdrawn: true });
      expect(referralCodesStore["CW13"].enabled).toBe(false);
      expect(referralCodesStore["CW13"].withdrawnAt).toBeInstanceOf(Date);
      expect(auditLogs.length).toBe(1);
    });

    it("보상 건 없을 시 탈퇴 성공", async () => {
      referralCodesStore["CW14"] = { code: "CW14", enabled: true };
      const res = await presCaller.partnerWithdraw.withdraw({ code: "CW14", reason: "보상 없는 회원 탈퇴" });
      expect(res).toEqual({ withdrawn: true });
      expect(referralCodesStore["CW14"].enabled).toBe(false);
    });

    it("이미 탈퇴된 코드는 alreadyWithdrawn: true 반환 및 쓰기·감사 0", async () => {
      referralCodesStore["CW15"] = { code: "CW15", enabled: false, withdrawnAt: new Date() };
      const res = await presCaller.partnerWithdraw.withdraw({ code: "CW15", reason: "재탈퇴" });
      expect(res).toEqual({ alreadyWithdrawn: true });
      expect(writeCount).toBe(0);
      expect(auditLogs.length).toBe(0);
    });
  });

  describe("3. 추천 코드 변경 트랜잭션 및 정산 이력 연결 (Task 3)", () => {
    it("코드 A->B 변경 후 새 문서 previousCodes=[A], B의 포털 요약에 A 시절 정산 월 포함", async () => {
      referralCodesStore["CODE_A"] = {
        code: "CODE_A",
        partnerId: "partner-1",
        enabled: true,
        branchId: "main",
      };
      partnerSettlementsStore["2026-08_CODE_A"] = {
        id: "2026-08_CODE_A",
        partnerId: "CODE_A",
        yearMonth: "2026-08",
        status: "confirmed",
        snapshot: { grossAmount: 180000, contracts: 1 },
      };

      const res = await changeReferralCode("CODE_A", "CODE_B");
      expect(res.success).toBe(true);
      expect(res.newCode).toBe("CODE_B");

      const docB = referralCodesStore["CODE_B"];
      expect(docB).toBeDefined();
      expect(docB.previousCodes).toEqual(["CODE_A"]);
      expect(referralCodesStore["CODE_A"]).toBeUndefined();

      const summary = await getPartnerPortalSummary("partner-1", "CODE_B", "main");
      expect(summary.monthlySettlements.map((m) => m.month)).toContain("2026-08");
    });

    it("A->B->C 순차 변경 후 C의 previousCodes=[A, B]", async () => {
      referralCodesStore["CODE_A"] = { code: "CODE_A", partnerId: "partner-1", enabled: true, branchId: "main" };
      await changeReferralCode("CODE_A", "CODE_B");
      await changeReferralCode("CODE_B", "CODE_C");

      const docC = referralCodesStore["CODE_C"];
      expect(docC.previousCodes).toEqual(["CODE_A", "CODE_B"]);
    });

    it("옛 코드 A 토큰 검증 시 null 반환 (거부)", async () => {
      referralCodesStore["CODE_A"] = { code: "CODE_A", partnerId: "partner-1", enabled: true, branchId: "main" };
      const { generatePartnerPortalToken } = await import("./db/partnerPortal.js");
      const tokenA = generatePartnerPortalToken({ partnerId: "partner-1", code: "CODE_A" });

      await changeReferralCode("CODE_A", "CODE_B");
      const verified = await verifyPartnerPortalToken(tokenA);
      expect(verified).toBeNull();
    });

    it("B가 이미 존재 시 CONFLICT 에러 및 쓰기 0", async () => {
      referralCodesStore["CODE_A"] = { code: "CODE_A", enabled: true };
      referralCodesStore["CODE_B"] = { code: "CODE_B", enabled: true };
      const beforeWrite = writeCount;

      await expect(changeReferralCode("CODE_A", "CODE_B")).rejects.toThrow("이미 쓰이는 코드입니다.");
      expect(writeCount).toBe(beforeWrite);
    });

    it("레거시 문서(문서 id != code)에 CODE_B가 있을 때 CONFLICT 에러 및 쓰기 0", async () => {
      referralCodesStore["CODE_A"] = { code: "CODE_A", enabled: true };
      referralCodesStore["legacy-7"] = { code: "CODE_B", enabled: true };
      const beforeWrite = writeCount;

      await expect(changeReferralCode("CODE_A", "CODE_B")).rejects.toThrow("이미 쓰이는 코드입니다.");
      expect(writeCount).toBe(beforeWrite);
    });

    it("레거시(문서 id != 코드) A->B 시 referralCodes/B 생성, 레거시 문서 삭제, B 토큰 검증 통과", async () => {
      referralCodesStore["legacy-doc-1"] = {
        code: "LEGACY_A",
        partnerId: "partner-legacy",
        enabled: true,
        branchId: "main",
      };

      const res = await changeReferralCode("LEGACY_A", "CODE_B");
      expect(res.success).toBe(true);
      expect(referralCodesStore["CODE_B"]).toBeDefined();
      expect(referralCodesStore["legacy-doc-1"]).toBeUndefined();

      const { generatePartnerPortalToken } = await import("./db/partnerPortal.js");
      const tokenB = generatePartnerPortalToken({ partnerId: "partner-legacy", code: "CODE_B" });
      const verified = await verifyPartnerPortalToken(tokenB);
      expect(verified).not.toBeNull();
      expect(verified?.code).toBe("CODE_B");
    });

    it("동시 A->B 및 A->C (트랜잭션 경쟁) -> tx.create로 하나만 성공", async () => {
      referralCodesStore["CODE_RACE"] = { code: "CODE_RACE", partnerId: "partner-r", enabled: true, branchId: "main" };

      const p1 = changeReferralCode("CODE_RACE", "CODE_RACE_B");
      const p2 = changeReferralCode("CODE_RACE", "CODE_RACE_C");

      const results = await Promise.allSettled([p1, p2]);
      const fulfilled = results.filter((r) => r.status === "fulfilled");
      const rejected = results.filter((r) => r.status === "rejected");

      expect(fulfilled.length).toBe(1);
      expect(rejected.length).toBe(1);
      // 남은 활성 코드 1개
      expect(referralCodesStore["CODE_RACE"]).toBeUndefined();
      const activeCodes = Object.keys(referralCodesStore).filter((k) => k.startsWith("CODE_RACE_"));
      expect(activeCodes.length).toBe(1);
    });

    it("A의 2026-10 confirmed + B의 2026-10 review -> 월 목록 1건(confirmed 것) & stats 확정 판정", async () => {
      referralCodesStore["CODE_B"] = {
        code: "CODE_B",
        partnerId: "partner-duo",
        enabled: true,
        branchId: "main",
        previousCodes: ["CODE_A"],
      };
      partnerSettlementsStore["2026-10_CODE_A"] = {
        id: "2026-10_CODE_A",
        partnerId: "CODE_A",
        yearMonth: "2026-10",
        status: "confirmed",
        snapshot: { grossAmount: 360000, contracts: 2 },
      };
      partnerSettlementsStore["2026-10_CODE_B"] = {
        id: "2026-10_CODE_B",
        partnerId: "CODE_B",
        yearMonth: "2026-10",
        status: "review",
        snapshot: { grossAmount: 180000, contracts: 1 },
      };

      const summary = await getPartnerPortalSummary("partner-duo", "CODE_B", "main");
      const octList = summary.monthlySettlements.filter((m) => m.month === "2026-10");
      expect(octList.length).toBe(1);
      expect(octList[0].status).toBe("scheduled"); // confirmed -> scheduled
      expect(octList[0].grossAmount).toBe(360000);
      expect(octList[0].isEstimate).toBe(false);
    });

    it("현재 C 문서 없이 A, B 같은 달 둘 다 review 시 previousCodes 뒤쪽(B) 문서 선택", async () => {
      referralCodesStore["CODE_C"] = {
        code: "CODE_C",
        partnerId: "partner-tri",
        enabled: true,
        branchId: "main",
        previousCodes: ["CODE_A", "CODE_B"],
      };
      partnerSettlementsStore["2026-09_CODE_A"] = {
        id: "2026-09_CODE_A",
        partnerId: "CODE_A",
        yearMonth: "2026-09",
        status: "review",
        snapshot: { grossAmount: 100000, contracts: 1 },
      };
      partnerSettlementsStore["2026-09_CODE_B"] = {
        id: "2026-09_CODE_B",
        partnerId: "CODE_B",
        yearMonth: "2026-09",
        status: "review",
        snapshot: { grossAmount: 200000, contracts: 2 },
      };

      const summary = await getPartnerPortalSummary("partner-tri", "CODE_C", "main");
      const sepList = summary.monthlySettlements.filter((m) => m.month === "2026-09");
      expect(sepList.length).toBe(1);
      expect(sepList[0].grossAmount).toBe(200000);
    });

    it("10번 연속 변경 후 previousCodes 길이 9, in 목록 10 이하", async () => {
      let current = "CODE_0";
      referralCodesStore[current] = { code: current, partnerId: "p", enabled: true, branchId: "main" };
      for (let i = 1; i <= 10; i++) {
        const next = `CODE_${i}`;
        await changeReferralCode(current, next);
        current = next;
      }
      const finalDoc = referralCodesStore["CODE_10"];
      expect(finalDoc.previousCodes.length).toBe(9);
      expect(finalDoc.previousCodes).toEqual([
        "CODE_1", "CODE_2", "CODE_3", "CODE_4", "CODE_5", "CODE_6", "CODE_7", "CODE_8", "CODE_9"
      ]);
      const inList = [finalDoc.code, ...finalDoc.previousCodes];
      expect(inList.length).toBeLessThanOrEqual(10);
    });
  });
});
