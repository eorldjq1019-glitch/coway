import { describe, it, expect, beforeEach, vi } from "vitest";
import { TRPCError } from "@trpc/server";
import { recalcSnapshot, setPartnerPaid, payAllRemaining, cancelConfirmedReward } from "./db/rewardPayout.js";
import { firestore } from "./_core/firestore.js";

const store: Record<string, Record<string, any>> = {};
let writeCount = 0;

class StrictMockTx {
  private written = false;

  async get(refOrQuery: any) {
    if (this.written) {
      throw new Error("StrictTxViolation: Read after write is forbidden in transaction");
    }
    if (refOrQuery._isQuery) {
      return refOrQuery.get();
    }
    if (refOrQuery._path === "consultationRequests/c_fail") {
      throw new Error("상담 문서 읽기 실패");
    }
    const [col, id] = refOrQuery._path.split("/");
    const exists = Boolean(store[col]?.[id]);
    return {
      exists,
      id,
      ref: refOrQuery,
      data: () => (exists ? JSON.parse(JSON.stringify(store[col][id])) : undefined),
    };
  }

  set(ref: any, data: any) {
    this.written = true;
    writeCount++;
    const [col, id] = ref._path.split("/");
    store[col] = store[col] || {};
    store[col][id] = JSON.parse(JSON.stringify(data));
  }

  update(ref: any, data: any) {
    this.written = true;
    writeCount++;
    const [col, id] = ref._path.split("/");
    store[col] = store[col] || {};
    const existing = store[col][id] || {};
    const updated = { ...existing };
    for (const [k, v] of Object.entries(data)) {
      if (
        v &&
        typeof v === "object" &&
        ((v as any).constructor?.name === "DeleteTransform" ||
          (v as any).methodName === "FieldValue.delete" ||
          (v as any)._methodName === "delete")
      ) {
        delete updated[k];
      } else {
        updated[k] = v;
      }
    }
    store[col][id] = JSON.parse(JSON.stringify(updated));
  }
}

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: (colName: string) => {
        const queryObj = (filters: Array<{ field: string; op: string; val: any }> = [], limitVal = 500) => ({
          _isQuery: true,
          where: (f: string, op: string, v: any) => queryObj([...filters, { field: f, op, val: v }], limitVal),
          limit: (n: number) => queryObj(filters, n),
          get: async () => {
            const col = store[colName] || {};
            let entries = Object.entries(col);
            for (const { field, val } of filters) {
              entries = entries.filter(([_, d]) => d[field] === val);
            }
            const docs = entries.slice(0, limitVal).map(([id, d]) => ({
              id,
              ref: { _path: `${colName}/${id}` },
              data: () => JSON.parse(JSON.stringify(d)),
            }));
            return {
              docs,
              empty: docs.length === 0,
              size: docs.length,
            };
          },
        });

        return {
          ...queryObj(),
          doc: (docId: string) => ({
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
            set: async (d: any) => {
              writeCount++;
              store[colName] = store[colName] || {};
              store[colName][docId] = JSON.parse(JSON.stringify(d));
            },
            update: async (d: any) => {
              writeCount++;
              store[colName] = store[colName] || {};
              const existing = store[colName][docId] || {};
              const updated = { ...existing };
              for (const [k, v] of Object.entries(d)) {
                if (
                  v &&
                  typeof v === "object" &&
                  ((v as any).constructor?.name === "DeleteTransform" ||
                    (v as any).methodName === "FieldValue.delete" ||
                    (v as any)._methodName === "delete")
                ) {
                  delete updated[k];
                } else {
                  updated[k] = v;
                }
              }
              store[colName][docId] = JSON.parse(JSON.stringify(updated));
            },
          }),
        };
      },
      runTransaction: async (cb: (tx: StrictMockTx) => Promise<any>) => {
        const tx = new StrictMockTx();
        return cb(tx);
      },
    },
  };
});

describe("server/rewardPayout", () => {
  beforeEach(() => {
    for (const k of Object.keys(store)) delete store[k];
    writeCount = 0;
  });

  describe("(a) recalcSnapshot", () => {
    it("항목 3개 중 1개 cancelled → gross·세금·건수 올바르게 계산", () => {
      const snap = {
        partnerId: "p1",
        items: [
          { consultationId: "c1", track: "contract", unitPrice: 100000 },
          { consultationId: "c2", track: "referral", unitPrice: 50000 },
          { consultationId: "c3", track: "contract", unitPrice: 70000, cancelled: true },
        ],
      };
      const res = recalcSnapshot(snap);
      expect(res.grossAmount).toBe(150000);
      expect(res.incomeTax).toBe(4500); // 150000 * 0.03
      expect(res.localIncomeTax).toBe(450); // 150000 * 0.003
      expect(res.withholding).toBe(4950);
      expect(res.netPayout).toBe(145050);
      expect(res.contracts).toBe(1);
      expect(res.referrals).toBe(1);
    });

    it("조정 −200000 반영", () => {
      const snap = {
        partnerId: "p1",
        items: [{ consultationId: "c1", track: "contract", unitPrice: 300000 }],
        adjustments: [{ amount: -200000 }],
      };
      const res = recalcSnapshot(snap);
      expect(res.grossAmount).toBe(100000);
      expect(res.incomeTax).toBe(3000);
      expect(res.localIncomeTax).toBe(300);
      expect(res.withholding).toBe(3300);
      expect(res.netPayout).toBe(96700);
    });

    it("음수 gross → PRECONDITION_FAILED 던짐", () => {
      const snap = {
        partnerId: "p1",
        items: [{ consultationId: "c1", unitPrice: 100000 }],
        adjustments: [{ amount: -200000 }],
      };
      expect(() => recalcSnapshot(snap)).toThrowError(TRPCError);
      try {
        recalcSnapshot(snap);
      } catch (err: any) {
        expect(err.code).toBe("PRECONDITION_FAILED");
        expect(err.message).toBe("차감액이 지급액보다 큽니다");
      }
    });
  });

  describe("(b) setPartnerPaid", () => {
    it("달 closed → PRECONDITION_FAILED·쓰기 0회", async () => {
      store.settlements = {
        "2026-10": { status: "closed", confirmedPartners: 2, paidPartners: 0 },
      };
      store.partnerSettlements = {
        "2026-10_p1": { status: "confirmed", snapshot: { items: [] } },
      };

      writeCount = 0;
      await expect(
        setPartnerPaid({ yearMonth: "2026-10", partnerCode: "p1", paid: true, actorId: "admin" })
      ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
      expect(writeCount).toBe(0);
    });

    it("회원 2명 중 1명 지급 → 달 confirmed·paidPartners 1, 2명째 → 달 paid", async () => {
      store.settlements = {
        "2026-10": { status: "confirmed", confirmedPartners: 2, paidPartners: 0 },
      };
      store.partnerSettlements = {
        "2026-10_p1": { status: "confirmed", snapshot: { items: [{ consultationId: "c1" }] } },
        "2026-10_p2": { status: "confirmed", snapshot: { items: [{ consultationId: "c2" }] } },
      };
      store.consultationRequests = {
        c1: { rewardStatus: "confirmed" },
        c2: { rewardStatus: "confirmed" },
      };

      // 1명 지급
      const res1 = await setPartnerPaid({
        yearMonth: "2026-10",
        partnerCode: "p1",
        paid: true,
        actorId: "admin",
      });
      expect(res1.status).toBe("paid");
      expect(res1.monthStatus).toBe("confirmed");
      expect(res1.paidPartners).toBe(1);
      expect(store.settlements["2026-10"].status).toBe("confirmed");
      expect(store.settlements["2026-10"].paidPartners).toBe(1);
      expect(store.partnerSettlements["2026-10_p1"].status).toBe("paid");
      expect(store.consultationRequests.c1.rewardStatus).toBe("paid");

      // 2명째 지급
      const res2 = await setPartnerPaid({
        yearMonth: "2026-10",
        partnerCode: "p2",
        paid: true,
        actorId: "admin",
      });
      expect(res2.status).toBe("paid");
      expect(res2.monthStatus).toBe("paid");
      expect(res2.paidPartners).toBe(2);
      expect(store.settlements["2026-10"].status).toBe("paid");
      expect(store.settlements["2026-10"].paidPartners).toBe(2);
      expect(store.settlements["2026-10"].paidAt).toBeDefined();
    });

    it("되돌리기(paid:false, 사유 없음) → BAD_REQUEST", async () => {
      await expect(
        setPartnerPaid({ yearMonth: "2026-10", partnerCode: "p2", paid: false, actorId: "admin" })
      ).rejects.toMatchObject({ code: "BAD_REQUEST" });
    });

    it("사유 있으면 회원 confirmed·달 confirmed·paidPartners 1", async () => {
      store.settlements = {
        "2026-10": { status: "paid", confirmedPartners: 2, paidPartners: 2 },
      };
      store.partnerSettlements = {
        "2026-10_p1": { status: "paid", snapshot: { items: [{ consultationId: "c1" }] } },
        "2026-10_p2": { status: "paid", snapshot: { items: [{ consultationId: "c2" }] } },
      };
      store.consultationRequests = {
        c1: { rewardStatus: "paid" },
        c2: { rewardStatus: "paid" },
      };

      const res = await setPartnerPaid({
        yearMonth: "2026-10",
        partnerCode: "p2",
        paid: false,
        actorId: "admin",
        reason: "계좌 정보 불일치로 지급 취소",
      });
      expect(res.status).toBe("confirmed");
      expect(res.monthStatus).toBe("confirmed");
      expect(res.paidPartners).toBe(1);
      expect(store.partnerSettlements["2026-10_p2"].status).toBe("confirmed");
      expect(store.partnerSettlements["2026-10_p2"].unpaidReason).toBe("계좌 정보 불일치로 지급 취소");
      expect(store.consultationRequests.c2.rewardStatus).toBe("confirmed");
      expect(store.settlements["2026-10"].status).toBe("confirmed");
      expect(store.settlements["2026-10"].paidPartners).toBe(1);
    });

    it("이미 paid 에 paid:true → 쓰기 0회", async () => {
      store.settlements = {
        "2026-10": { status: "paid", confirmedPartners: 1, paidPartners: 1 },
      };
      store.partnerSettlements = {
        "2026-10_p1": { status: "paid", snapshot: { items: [] } },
      };

      writeCount = 0;
      const res = await setPartnerPaid({
        yearMonth: "2026-10",
        partnerCode: "p1",
        paid: true,
        actorId: "admin",
      });
      expect(res.status).toBe("paid");
      expect(writeCount).toBe(0);
    });
  });

  describe("(c) payAllRemaining", () => {
    it("3명 중 1명 실패해도 나머지 2명 지급·failed 1", async () => {
      store.settlements = {
        "2026-10": { status: "confirmed", confirmedPartners: 3, paidPartners: 0 },
      };
      store.partnerSettlements = {
        "2026-10_p1": { status: "confirmed", partnerCode: "p1", yearMonth: "2026-10", snapshot: { items: [] } },
        "2026-10_p2": { status: "confirmed", partnerCode: "p2", yearMonth: "2026-10", snapshot: { items: [{ consultationId: "c_fail" }] } },
        "2026-10_p3": { status: "confirmed", partnerCode: "p3", yearMonth: "2026-10", snapshot: { items: [] } },
      };

      const res = await payAllRemaining({ yearMonth: "2026-10", actorId: "admin" });
      expect(res.paidCount).toBe(2);
      expect(res.failed).toHaveLength(1);
      expect(res.failed[0].partnerCode).toBe("p2");
      expect(store.partnerSettlements["2026-10_p1"].status).toBe("paid");
      expect(store.partnerSettlements["2026-10_p3"].status).toBe("paid");
    });
  });

  describe("(d) cancelConfirmedReward", () => {
    it("confirmed → 회원 금액 감소·달 합계 감소·상담 void·번호 released", async () => {
      store.settlements = {
        "2026-10": { grossAmount: 300000, withholdingTax: 9900, netAmount: 290100 },
      };
      store.partnerSettlements = {
        "2026-10_p1": {
          grossAmount: 200000,
          withholding: 6600,
          netAmount: 193400,
          contracts: 2,
          referrals: 0,
          snapshot: {
            grossAmount: 200000,
            withholding: 6600,
            netPayout: 193400,
            items: [
              { consultationId: "c_conf", unitPrice: 100000, track: "contract" },
              { consultationId: "c_other", unitPrice: 100000, track: "contract" },
            ],
          },
        },
      };
      store.consultationRequests = {
        c_conf: {
          rewardStatus: "confirmed",
          rewardSettlementId: "2026-10_p1",
          rewardUnitPrice: 100000,
          rewardContractNoKey: "KEY1",
          referralCode: "p1",
        },
      };
      store.rewardContractNos = {
        KEY1: { status: "held", holderConsultationId: "c_conf" },
      };

      const res = await cancelConfirmedReward({
        consultationId: "c_conf",
        actorId: "admin",
        reason: "고객 단순변심 계약 취소",
      });
      expect(res.result).toBe("removed");
      expect(res.rewardStatus).toBe("void");

      const p1 = store.partnerSettlements["2026-10_p1"];
      expect(p1.grossAmount).toBe(100000);
      expect(p1.contracts).toBe(1);
      expect(p1.snapshot.items[0].cancelled).toBe(true);

      const m = store.settlements["2026-10"];
      expect(m.grossAmount).toBe(200000);

      const c = store.consultationRequests.c_conf;
      expect(c.rewardStatus).toBe("void");
      expect(c.rewardVoidReason).toBe("고객 단순변심 계약 취소");

      const k = store.rewardContractNos.KEY1;
      expect(k.status).toBe("released");
    });

    it("paid → 조정 후보 생성·상담 paid 유지·번호 그대로", async () => {
      store.consultationRequests = {
        c_paid: {
          rewardStatus: "paid",
          rewardSettlementId: "2026-10_p1",
          rewardUnitPrice: 100000,
          rewardContractNoKey: "KEY2",
          referralCode: "p1",
        },
      };
      store.rewardContractNos = {
        KEY2: { status: "held", holderConsultationId: "c_paid" },
      };

      const res = await cancelConfirmedReward({
        consultationId: "c_paid",
        actorId: "admin",
        reason: "설치 후 반품",
      });
      expect(res.result).toBe("adjustment");
      expect(res.adjustmentStatus).toBe("candidate");

      const c = store.consultationRequests.c_paid;
      expect(c.rewardStatus).toBe("paid");
      expect(c.rewardAdjustmentId).toBe("c_paid");

      const k = store.rewardContractNos.KEY2;
      expect(k.status).toBe("held");

      const a = store.rewardAdjustments.c_paid;
      expect(a).toBeDefined();
      expect(a.status).toBe("candidate");
      expect(a.amount).toBe(-100000);
      expect(a.partnerCode).toBe("p1");
    });

    it("paid 두 번 → CONFLICT·쓰기 0회", async () => {
      store.consultationRequests = {
        c_paid: {
          rewardStatus: "paid",
          rewardSettlementId: "2026-10_p1",
          rewardUnitPrice: 100000,
          referralCode: "p1",
        },
      };
      store.rewardAdjustments = {
        c_paid: { status: "candidate", amount: -100000 },
      };

      writeCount = 0;
      await expect(
        cancelConfirmedReward({
          consultationId: "c_paid",
          actorId: "admin",
          reason: "중복 취소 시도",
        })
      ).rejects.toMatchObject({ code: "CONFLICT" });
      expect(writeCount).toBe(0);
    });

    it("paid 스냅샷 금액 공제: 확정 스냅샷 item.amount 또는 rewardAmount 우선 공제", async () => {
      store.consultationRequests = {
        c_snap: {
          rewardStatus: "paid",
          rewardSettlementId: "2026-10_p1",
          rewardAmount: 350000,
          rewardUnitPrice: 200000,
          referralCode: "p1",
        },
      };
      store.partnerSettlements = {
        "2026-10_p1": {
          snapshot: {
            items: [{ consultationId: "c_snap", amount: 350000, unitPrice: 200000 }],
          },
        },
      };

      const res = await cancelConfirmedReward({
        consultationId: "c_snap",
        actorId: "admin",
        reason: "스냅샷 금액 공제 확인",
      });
      expect(res.result).toBe("adjustment");
      expect(store.rewardAdjustments.c_snap.amount).toBe(-350000);
    });

    it("0원 공제 거부: 공제액 0원이면 PRECONDITION_FAILED 거부 및 쓰기 0회", async () => {
      store.consultationRequests = {
        c_zero: {
          rewardStatus: "paid",
          rewardSettlementId: "2026-10_p1",
          rewardUnitPrice: 0,
          referralCode: "p1",
        },
      };
      store.partnerSettlements = {
        "2026-10_p1": {
          snapshot: {
            items: [{ consultationId: "c_zero", amount: 0, unitPrice: 0 }],
          },
        },
      };

      const beforeWrites = writeCount;
      await expect(
        cancelConfirmedReward({
          consultationId: "c_zero",
          actorId: "admin",
          reason: "0원 취소 시도",
        })
      ).rejects.toMatchObject({ code: "PRECONDITION_FAILED" });
      expect(writeCount).toBe(beforeWrites);
    });

    it("requested → CONFLICT", async () => {
      store.consultationRequests = {
        c_req: {
          rewardStatus: "requested",
          rewardSettlementId: "2026-10_p1",
        },
      };

      await expect(
        cancelConfirmedReward({
          consultationId: "c_req",
          actorId: "admin",
          reason: "요청 단계 취소",
        })
      ).rejects.toMatchObject({ code: "CONFLICT" });
    });
  });

  describe("(e) 엄격 목", () => {
    it("쓰기 뒤 tx.get → throw", async () => {
      await expect(
        firestore.runTransaction(async (tx: any) => {
          tx.set(firestore.collection("test").doc("t1"), { val: 1 });
          await tx.get(firestore.collection("test").doc("t1"));
        })
      ).rejects.toThrow("StrictTxViolation: Read after write is forbidden in transaction");
    });
  });
});
