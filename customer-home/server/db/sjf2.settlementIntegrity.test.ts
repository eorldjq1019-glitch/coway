import { describe, it, expect, beforeEach, vi } from "vitest";
import { TRPCError } from "@trpc/server";

const { store, state, StrictMockTx, makeDoc, makeQuery, mockFirestore } = vi.hoisted(() => {
  const store: Record<string, Record<string, any>> = {};
  const state = { writeCount: 0 };

  class StrictMockTx {
    private written = false;

    async get(target: any) {
      if (this.written) {
        throw new Error("StrictTxViolation: Read after write is forbidden in transaction");
      }
      return target.get();
    }

    set(docRef: any, data: any, options?: { merge?: boolean }) {
      this.written = true;
      state.writeCount++;
      const [col, id] = docRef._path.split("/");
      store[col] = store[col] || {};
      if (options?.merge && store[col][id]) {
        store[col][id] = { ...store[col][id], ...JSON.parse(JSON.stringify(data)) };
      } else {
        store[col][id] = JSON.parse(JSON.stringify(data));
      }
    }

    update(docRef: any, data: any) {
      this.written = true;
      state.writeCount++;
      const [col, id] = docRef._path.split("/");
      store[col] = store[col] || {};
      store[col][id] = { ...(store[col][id] || {}), ...JSON.parse(JSON.stringify(data)) };
    }
  }

  function makeQuery(colName: string, filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 2000) {
    return {
      _isQuery: true,
      where: (field: string, op: string, val: any) => makeQuery(colName, [...filters, { field, op, val }], limitVal),
      limit: (l: number) => makeQuery(colName, filters, l),
      get: async () => {
        const col = store[colName] || {};
        let entries = Object.entries(col);
        for (const f of filters) {
          if (f.op === "==") {
            entries = entries.filter(([_, data]) => data[f.field] === f.val);
          }
        }
        if (limitVal) entries = entries.slice(0, limitVal);
        const docs = entries.map(([id, data]) => ({
          id,
          exists: true,
          data: () => JSON.parse(JSON.stringify(data)),
        }));
        return { docs, empty: docs.length === 0, size: docs.length };
      },
    };
  }

  function makeDoc(colName: string, docId: string) {
    return {
      _path: `${colName}/${docId}`,
      id: docId,
      get: async () => {
        const exists = Boolean(store[colName]?.[docId]);
        return {
          exists,
          id: docId,
          data: () => (exists ? JSON.parse(JSON.stringify(store[colName][docId])) : undefined),
        };
      },
      set: async (data: any, options?: { merge?: boolean }) => {
        state.writeCount++;
        store[colName] = store[colName] || {};
        if (options?.merge && store[colName][docId]) {
          store[colName][docId] = { ...store[colName][docId], ...JSON.parse(JSON.stringify(data)) };
        } else {
          store[colName][docId] = JSON.parse(JSON.stringify(data));
        }
      },
      update: async (data: any) => {
        state.writeCount++;
        store[colName] = store[colName] || {};
        store[colName][docId] = { ...(store[colName][docId] || {}), ...JSON.parse(JSON.stringify(data)) };
      },
    };
  }

  const mockFirestore = {
    collection: (colName: string) => ({
      doc: (docId: string) => makeDoc(colName, docId),
      where: (field: string, op: string, val: any) => makeQuery(colName, [{ field, op, val }]),
      get: async () => makeQuery(colName).get(),
    }),
    runTransaction: async (cb: (tx: StrictMockTx) => Promise<any>) => {
      const tx = new StrictMockTx();
      return cb(tx);
    },
  };

  return { store, state, StrictMockTx, makeDoc, makeQuery, mockFirestore };
});

const mockDecrypt = vi.hoisted(() => vi.fn());

vi.mock("../_core/firestore.js", () => ({ firestore: mockFirestore }));
vi.mock("../../server/_core/firestore.js", () => ({ firestore: mockFirestore }));
vi.mock("../_core/sensitiveEnvelope.js", () => ({
  encryptSensitiveData: (v: string) => ({ cipherText: `enc_${v}`, iv: "iv", authTag: "tag", last4: v.slice(-4) }),
  decryptSensitiveData: (p: any) => mockDecrypt(p),
}));
vi.mock("../_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

import { readBankAccountForSettlement } from "./partnerBankAccounts.js";
import { confirmPartnerRewards } from "./rewardSettlement.js";
import { rejectReward, cancelReward } from "./rewardLedger.js";

const sampleTable = [
  { track: "contract", minCount: 0, perUnitKrw: 200000, label: "10건 이하" },
  { track: "referral", minCount: 0, perUnitKrw: 50000, label: "10건 이하" },
];

describe("PL-SJF2 settlement integrity tests", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    state.writeCount = 0;
    mockDecrypt.mockReset();
    mockDecrypt.mockImplementation((p: any) => "110-123-456789");
    store.siteSettings = {
      commission_tiers: {
        settingKey: "commission_tiers",
        settingValue: JSON.stringify(sampleTable),
      },
    };
    store.referralCodes = {
      P1: { partnerName: "홍길동 파트너", partnerId: "P1" },
    };
    store.settlements = {
      "2026-10": { yearMonth: "2026-10", status: "closed", totalPartners: 1, confirmedPartners: 0 },
    };
    store.consultationRequests = {
      c1: { rewardPayableMonth: "2026-10", referralCode: "P1", rewardTrack: "contract", rewardStatus: "approved", rewardContractNo: "NO1001", rewardContractDate: "2026-10-01", leadStage: "won" },
    };
  });

  describe("1. 계좌 읽기 무결성 (a) ~ (d)", () => {
    it("(a) 문서 없음 → 확정 성공, 스냅샷 '계좌 미등록'(지금 동작)", async () => {
      const readRes = await readBankAccountForSettlement("P1");
      expect(readRes).toEqual({ state: "none" });

      const res = await confirmPartnerRewards("2026-10", "P1", "admin-1");
      expect(res.snapshot.bankName).toBe("계좌 미등록");
      expect(res.snapshot.accountNumber).toBe("계좌 미등록");
      expect(store.partnerSettlements?.["2026-10_P1"]).toBeDefined();
    });

    it("(b) 복호화가 던짐 → PRECONDITION_FAILED('계좌 정보를 읽지 못했습니다'), partnerSettlements 쓰기 0", async () => {
      store.partnerBankAccounts = {
        P1: { bankName: "신한은행", cipherText: "bad_enc", iv: "iv", authTag: "tag", accountHolder: "홍길동" },
      };
      mockDecrypt.mockImplementation(() => {
        throw new Error("Decryption failed: bad mac");
      });

      const readRes = await readBankAccountForSettlement("P1");
      expect(readRes).toEqual({ state: "error" });

      const initialWrites = state.writeCount;
      await expect(confirmPartnerRewards("2026-10", "P1", "admin-1"))
        .rejects.toThrow("계좌 정보를 읽지 못했습니다");
      expect(state.writeCount).toBe(initialWrites);
      expect(store.partnerSettlements?.["2026-10_P1"]).toBeUndefined();
    });

    it("(c) cipherText 등 필드 누락 → PRECONDITION_FAILED('계좌 정보를 읽지 못했습니다'), partnerSettlements 쓰기 0", async () => {
      store.partnerBankAccounts = {
        P1: { bankName: "신한은행", iv: "iv" }, // missing cipherText, authTag
      };

      const readRes = await readBankAccountForSettlement("P1");
      expect(readRes).toEqual({ state: "error" });

      const initialWrites = state.writeCount;
      await expect(confirmPartnerRewards("2026-10", "P1", "admin-1"))
        .rejects.toThrow("계좌 정보를 읽지 못했습니다");
      expect(state.writeCount).toBe(initialWrites);
      expect(store.partnerSettlements?.["2026-10_P1"]).toBeUndefined();
    });

    it("(d) 정상 → 지금처럼 성공", async () => {
      store.partnerBankAccounts = {
        P1: { bankName: "국민은행", cipherText: "enc_110", iv: "iv", authTag: "tag", accountHolder: "홍길동" },
      };
      mockDecrypt.mockReturnValue("110-123-456789");

      const readRes = await readBankAccountForSettlement("P1");
      expect(readRes).toEqual({
        state: "ok",
        bankName: "국민은행",
        accountNumber: "110-123-456789",
        accountHolder: "홍길동",
      });

      const res = await confirmPartnerRewards("2026-10", "P1", "admin-1");
      expect(res.snapshot.bankName).toBe("국민은행");
      expect(res.snapshot.accountNumber).not.toBe("계좌 미등록");
      expect(store.partnerSettlements?.["2026-10_P1"]).toBeDefined();
    });
  });

  describe("2. 심사 탈락 파트너 거부 (e) ~ (i)", () => {
    it("(e) partnerReviews 문서 없음 → 성공", async () => {
      const res = await confirmPartnerRewards("2026-10", "P1", "admin-1");
      expect(res.snapshot).toBeDefined();
      expect(store.partnerSettlements?.["2026-10_P1"]).toBeDefined();
    });

    it("(f) reviewStatus 'pending' → 성공", async () => {
      store.partnerReviews = {
        P1: { partnerId: "P1", reviewStatus: "pending" },
      };
      const res = await confirmPartnerRewards("2026-10", "P1", "admin-1");
      expect(res.snapshot).toBeDefined();
    });

    it("(g) reviewStatus 'approved' → 성공", async () => {
      store.partnerReviews = {
        P1: { partnerId: "P1", reviewStatus: "approved" },
      };
      const res = await confirmPartnerRewards("2026-10", "P1", "admin-1");
      expect(res.snapshot).toBeDefined();
    });

    it("(h) reviewStatus 'rejected' → PRECONDITION_FAILED('심사에서 탈락한 파트너는 정산을 확정할 수 없습니다'), 쓰기 0", async () => {
      store.partnerReviews = {
        P1: { partnerId: "P1", reviewStatus: "rejected" },
      };
      const initialWrites = state.writeCount;
      await expect(confirmPartnerRewards("2026-10", "P1", "admin-1"))
        .rejects.toThrow("심사에서 탈락한 파트너는 정산을 확정할 수 없습니다");
      expect(state.writeCount).toBe(initialWrites);
      expect(store.partnerSettlements?.["2026-10_P1"]).toBeUndefined();
    });

    it("(i) 소유자를 못 찾음(resolvePartnerOwnerByCode null) → 심사 검사 건너뛰고 지금처럼", async () => {
      // P1 referralCode deleted or not mapped to owner
      delete store.referralCodes.P1;
      const res = await confirmPartnerRewards("2026-10", "P1", "admin-1");
      expect(res.snapshot).toBeDefined();
    });
  });

  describe("3. 마감 달 취소 차단 (j) ~ (m)", () => {
    beforeEach(() => {
      store.consultationRequests = {
        lead1: {
          leadStage: "installed",
          rewardStatus: "approved",
          rewardPayableMonth: "2026-10",
          rewardContractNoKey: "CW123456",
        },
      };
      store.rewardContractNos = {
        CW123456: { holderConsultationId: "lead1", status: "held" },
      };
    });

    it("(j) 보상 rewardPayableMonth 의 settlements 문서 없음 → 취소 성공", async () => {
      delete store.settlements["2026-10"];
      const res = await cancelReward({ consultationId: "lead1", actorId: "mgr-1", reason: "정상 취소" });
      expect(res.rewardStatus).toBe("void");
      expect(store.consultationRequests.lead1.rewardStatus).toBe("void");
      expect(store.rewardContractNos.CW123456.status).toBe("released");
    });

    it("(k) status 'open'·'draft' → 성공", async () => {
      store.settlements["2026-10"] = { status: "open" };
      let res = await cancelReward({ consultationId: "lead1", actorId: "mgr-1", reason: "정상 취소 open" });
      expect(res.rewardStatus).toBe("void");

      store.consultationRequests.lead1.rewardStatus = "approved";
      store.rewardContractNos.CW123456.status = "held";
      store.settlements["2026-10"] = { status: "draft" };
      res = await cancelReward({ consultationId: "lead1", actorId: "mgr-1", reason: "정상 취소 draft" });
      expect(res.rewardStatus).toBe("void");
    });

    it("(l) 'closed'·'confirmed'·'paid' 각각 → rejectReward·cancelReward 모두 PRECONDITION_FAILED, 쓰기 0", async () => {
      const closedStatuses = ["closed", "confirmed", "paid"];
      for (const st of closedStatuses) {
        store.settlements["2026-10"] = { status: st };
        store.consultationRequests.lead1.rewardStatus = "approved";
        store.rewardContractNos.CW123456.status = "held";

        const initialWrites = state.writeCount;
        await expect(
          cancelReward({ consultationId: "lead1", actorId: "mgr-1", reason: "마감 후 취소 시도" })
        ).rejects.toThrow("마감된 달의 보상입니다. 정산 화면의 '확정 후 취소'를 쓰세요");

        expect(state.writeCount).toBe(initialWrites);
        expect(store.consultationRequests.lead1.rewardStatus).toBe("approved");
        expect(store.rewardContractNos.CW123456.status).toBe("held");

        // Now test rejectReward when requested
        store.consultationRequests.lead1.rewardStatus = "requested";
        const initialWritesReject = state.writeCount;
        await expect(
          rejectReward({ consultationId: "lead1", actorId: "mgr-1", reason: "마감 후 반려 시도" })
        ).rejects.toThrow("마감된 달의 보상입니다. 정산 화면의 '확정 후 취소'를 쓰세요");
        expect(state.writeCount).toBe(initialWritesReject);
        expect(store.consultationRequests.lead1.rewardStatus).toBe("requested");
        expect(store.rewardContractNos.CW123456.status).toBe("held");
      }
    });

    it("(m) rewardPayableMonth 없음(요청 상태 보상) → 지금처럼 성공", async () => {
      store.consultationRequests.lead1 = {
        leadStage: "installed",
        rewardStatus: "requested",
        rewardContractNoKey: "CW123456",
        // rewardPayableMonth is undefined
      };
      store.settlements["2026-10"] = { status: "closed" }; // even if closed exists for 2026-10

      const res = await rejectReward({ consultationId: "lead1", actorId: "mgr-1", reason: "정상 반려" });
      expect(res.rewardStatus).toBe("void");
      expect(store.consultationRequests.lead1.rewardStatus).toBe("void");
    });
  });
});
