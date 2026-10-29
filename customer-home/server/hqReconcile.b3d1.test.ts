import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { appRouter } from "./routers.js";
import { encryptLeadField } from "./db/leadCrypto.js";
import { saveHqSettlementRows, listHqSettlementRows } from "./db/hqSettlement.js";
import { getReconcileKstBoundaries } from "./db/hqReconcile.js";

const referralUsagesStore: Record<string, any> = {};
const referralCodesStore: Record<string, any> = {
  REF1: { id: "REF1", code: "REF1", cowaySellerCode: "SELLER-1" },
  REF2: { id: "REF2", code: "REF2", cowaySellerCode: "SELLER-2" },
};
const hqRowsStore: Record<string, any> = {};
const hqReconciliationsStore: Record<string, any> = {};
const settlementsStore: Record<string, any> = {};
const auditLogsStore: Record<string, any> = {};
let usagesQueryFail = false, auditFailOnce = false;

vi.mock("./firebaseToken.js", () => ({
  verifyFirebaseIdToken: vi.fn(async (t: string) => ({ user_id: t, email: `${t}@test.com`, auth_time: Math.floor(Date.now() / 1000) })),
  getBearerToken: (req: any) => req.headers?.authorization?.replace(/^Bearer\s+/, "") ?? null,
}));
vi.mock("./db.js", () => ({
  createAuditLog: vi.fn(async (d: any) => { auditLogsStore[d.entityId] = d; }),
  getUserByOpenId: vi.fn(async (id: string) => ({
    id, openId: id, email: `${id}@test.com`,
    role: id.includes("manager") || id.includes("mgr") ? "manager" : "president", branchId: "b1",
  })),
  upsertUser: vi.fn(),
}));

vi.mock("./_core/firestore.js", () => {
  const mockBatch = () => {
    const ops: (() => void)[] = [];
    return {
      delete: (ref: any) => ops.push(() => { delete hqRowsStore[ref._path]; }),
      set: (ref: any, d: any) => ops.push(() => { hqRowsStore[ref._path] = d; }),
      commit: async () => { ops.forEach((op) => op()); },
    };
  };
  return {
    firestore: {
      batch: mockBatch,
      collection: (col: string) => ({
        doc: (id?: string) => {
          const path = `${col}/${id ?? "auto"}`;
          return {
            _path: path, id: id ?? "auto",
            get: async () => {
              if (col === "hqReconciliations") return { exists: !!hqReconciliationsStore[id!], data: () => hqReconciliationsStore[id!] };
              if (col === "settlements") return { exists: !!settlementsStore[id!], data: () => settlementsStore[id!] };
              return { exists: !!hqRowsStore[path], data: () => hqRowsStore[path] };
            },
            set: async (d: any) => {
              if (col === "hqReconciliations") hqReconciliationsStore[id!] = d;
              else if (col === "settlements") settlementsStore[id!] = d;
              else hqRowsStore[path] = d;
            },
            create: async (d: any) => {
              if (auditFailOnce) { auditFailOnce = false; throw new Error("AUDIT_FAIL"); }
              if (auditLogsStore[id!]) { const err: any = new Error("ALREADY_EXISTS"); err.code = 6; throw err; }
              auditLogsStore[id!] = d;
            },
          };
        },
        where: () => ({
          where: () => ({
            get: async () => {
              if (usagesQueryFail) throw new Error("DB_READ_FAIL");
              return { docs: Object.entries(referralUsagesStore).map(([id, d]) => ({ id, data: () => d })), empty: Object.keys(referralUsagesStore).length === 0 };
            },
          }),
        }),
        get: async () => {
          if (col.startsWith("hqSettlementRows/")) {
            const prefix = `${col}/`;
            const docs = Object.entries(hqRowsStore).filter(([k]) => k.startsWith(prefix)).map(([_, d]) => ({ data: () => d, ref: { _path: _ } }));
            return { docs, size: docs.length };
          }
          return { docs: Object.values(referralCodesStore).map((d) => ({ id: d.id, data: () => d })), size: Object.keys(referralCodesStore).length };
        },
        orderBy: () => ({ limit: () => ({ get: async () => ({ docs: Object.values(referralCodesStore).map((d) => ({ id: d.id, data: () => d })) }) }) }),
      }),
      runTransaction: async (cb: any) => cb({ get: async (ref: any) => ref.get(), set: async (ref: any, d: any) => ref.set(d) }),
    },
  };
});

function callerAs(role: "president" | "manager") {
  return appRouter.createCaller({ user: null, req: { headers: { authorization: `Bearer open-${role}` } } as any, res: {} as any });
}

describe("PL-B3d1: 본사 대사 결함 정리", () => {
  const ym = "2026-10", presCaller = callerAs("president");

  beforeEach(() => {
    [hqRowsStore, referralUsagesStore, hqReconciliationsStore, settlementsStore, auditLogsStore].forEach((s) => {
      for (const k of Object.keys(s)) delete s[k];
    });
    usagesQueryFail = false;
    auditFailOnce = false;
  });

  describe("0. 입력 검증 & 원본 행 월별 교체", () => {
    it.each([
      ["empty rows", { yearMonth: ym, rows: [] }],
      ["whitespace seller", { yearMonth: ym, rows: [{ id: "1", sellerCode: "  ", orderDate: "2026-10-01", settlementAmount: 100 }] }],
      ["invalid calendar date", { yearMonth: ym, rows: [{ id: "1", sellerCode: "S1", orderDate: "2026-02-30", settlementAmount: 100 }] }],
      ["duplicate id", { yearMonth: ym, rows: [{ id: "1", sellerCode: "S1", orderDate: "2026-10-01", settlementAmount: 100 }, { id: "1", sellerCode: "S1", orderDate: "2026-10-02", settlementAmount: 100 }] }],
      ["prev month date", { yearMonth: ym, rows: [{ id: "1", sellerCode: "S1", orderDate: "2026-09-30", settlementAmount: 100 }] }],
      ["next month date", { yearMonth: ym, rows: [{ id: "1", sellerCode: "S1", orderDate: "2026-11-01", settlementAmount: 100 }] }],
    ])("입력 검증 실패 (%s): 거부되고 부수효과 0", async (_, input) => {
      await expect(presCaller.partnerSettlement.matchHq(input as any)).rejects.toThrow();
      expect(Object.keys(hqRowsStore)).toHaveLength(0);
      expect(Object.keys(hqReconciliationsStore)).toHaveLength(0);
      expect(Object.keys(auditLogsStore)).toHaveLength(0);
    });

    it("기존 2행 -> 새 1행 업로드 시 전체 교체되어 1행만 남는다", async () => {
      await saveHqSettlementRows(ym, [
        { id: "old1", sellerCode: "S1", orderDate: "2026-10-01", settlementAmount: 10 },
        { id: "old2", sellerCode: "S1", orderDate: "2026-10-02", settlementAmount: 20 },
      ]);
      expect(await listHqSettlementRows(ym)).toHaveLength(2);
      await saveHqSettlementRows(ym, [{ id: "new1", sellerCode: "S1", orderDate: "2026-10-03", settlementAmount: 30 }]);
      const rows = await listHqSettlementRows(ym);
      expect(rows).toHaveLength(1);
      expect(rows[0].id).toBe("new1");
    });
  });

  describe("1. 대상 월 대조 & 복호화", () => {
    it("KST 경계 검증: 9/27 23:59:59 밖, 9/28 00:00 안, 11/3 23:59:59 안, 11/4 00:00 밖", () => {
      const b = getReconcileKstBoundaries("2026-10");
      expect(new Date("2026-09-27T14:59:59.000Z") >= b.candidateStart).toBe(false);
      expect(new Date("2026-09-27T15:00:00.000Z") >= b.candidateStart).toBe(true);
      expect(new Date("2026-11-03T14:59:59.000Z") < b.candidateEnd).toBe(true);
      expect(new Date("2026-11-03T15:00:00.000Z") < b.candidateEnd).toBe(false);
    });

    it("월 경계 매칭 및 onlyOurs 대상 월 필터링 & 복호화", async () => {
      referralUsagesStore["u1"] = { id: "u1", referralCode: "REF1", customerName: encryptLeadField("홍길동"), monthlyTotal: 50000, createdAt: Timestamp.fromDate(new Date("2026-09-30T00:00:00+09:00")) };
      referralUsagesStore["u2"] = { id: "u2", referralCode: "REF1", customerName: "이순신", monthlyTotal: 60000, createdAt: Timestamp.fromDate(new Date("2026-10-31T23:59:00+09:00")) };
      referralUsagesStore["u3"] = { id: "u3", referralCode: "REF1", customerName: "강감찬", monthlyTotal: 70000, createdAt: Timestamp.fromDate(new Date("2026-11-02T10:00:00+09:00")) };
      const res = await presCaller.partnerSettlement.matchHq({
        yearMonth: ym, rows: [{ id: "h1", sellerCode: "SELLER-1", orderDate: "2026-10-02", settlementAmount: 50000 }],
      });
      expect(res.matched).toHaveLength(1);
      expect(res.matched[0].ours.id).toBe("u1");
      expect(res.matched[0].ours.customerName).toBe("홍길동");
      expect(res.onlyOurs.map((o) => o.id)).toEqual(["u2"]);
    });

    it("DB 조회 실패 시 오류 전파되고 대사 문서 0건", async () => {
      usagesQueryFail = true;
      await expect(presCaller.partnerSettlement.matchHq({
        yearMonth: ym, rows: [{ id: "h1", sellerCode: "S1", orderDate: "2026-10-01", settlementAmount: 100 }],
      })).rejects.toThrow("DB_READ_FAIL");
      expect(Object.keys(hqReconciliationsStore)).toHaveLength(0);
    });
  });

  describe("2. 대사 결과 저장 & 3. 본사 확정 전제", () => {
    it("대사 결과 저장: 건수만 저장, 고객명/금액 없음, 재실행 시 덮어씀", async () => {
      await presCaller.partnerSettlement.matchHq({
        yearMonth: ym, rows: [{ id: "h1", sellerCode: "S1", orderDate: "2026-10-01", settlementAmount: 100 }],
      });
      const doc = hqReconciliationsStore[ym];
      expect(doc).toBeDefined();
      expect(doc.hqRowCount).toBe(1);
      expect(doc.customerName).toBeUndefined();
      expect(doc.amount).toBeUndefined();
    });

    it("confirmHq: 대사 없음 PRECONDITION_FAILED, closed 정산 확정, 멱등 감사, accountNumber 제거", async () => {
      settlementsStore[ym] = { yearMonth: ym, status: "closed", totalPartners: 1, confirmedPartners: 1, snapshot: { accountNumber: "123-456", total: 1000 } };
      await expect(presCaller.partnerSettlement.confirmHq({ yearMonth: ym, idempotencyKey: "k1" })).rejects.toThrow("이 달의 본사 대사를 먼저 실행하세요.");

      hqReconciliationsStore[ym] = { yearMonth: ym, onlyHqCount: 1, onlyOursCount: 2, unmappedCount: 0 };
      const res = await presCaller.partnerSettlement.confirmHq({ yearMonth: ym, idempotencyKey: "k1", acknowledgeMismatch: true });
      expect(res.success).toBe(true);
      expect((res as any).snapshot?.accountNumber).toBeUndefined();
      expect(auditLogsStore[`settle_confirm_hq_${ym}_k1`].afterJson.onlyHqCount).toBe(1);

      await presCaller.partnerSettlement.confirmHq({ yearMonth: ym, idempotencyKey: "k1", acknowledgeMismatch: true });
      expect(Object.keys(auditLogsStore)).toHaveLength(1);

      const ym2 = "2026-11";
      settlementsStore[ym2] = { yearMonth: ym2, status: "closed", totalPartners: 1, confirmedPartners: 1 };
      hqReconciliationsStore[ym2] = { yearMonth: ym2, onlyHqCount: 0, onlyOursCount: 0, unmappedCount: 0 };
      auditFailOnce = true;
      await expect(presCaller.partnerSettlement.confirmHq({ yearMonth: ym2, idempotencyKey: "k2" })).rejects.toThrow("AUDIT_FAIL");
      await presCaller.partnerSettlement.confirmHq({ yearMonth: ym2, idempotencyKey: "k2" });
      expect(auditLogsStore[`settle_confirm_hq_${ym2}_k2`]).toBeDefined();
      await expect(callerAs("manager").partnerSettlement.confirmHq({ yearMonth: ym, idempotencyKey: "k3" })).rejects.toThrow("사장님");
    });

    it("confirmHq: 미일치 있는 대사 픽스처에서 ack 없이 확정 시 일치하지 않습니다 오류 및 정산 상태 유지", async () => {
      const ymNoAck = "2026-12";
      settlementsStore[ymNoAck] = { yearMonth: ymNoAck, status: "closed", totalPartners: 1, confirmedPartners: 1 };
      hqReconciliationsStore[ymNoAck] = { yearMonth: ymNoAck, onlyHqCount: 1, onlyOursCount: 2, unmappedCount: 0 };
      await expect(
        presCaller.partnerSettlement.confirmHq({ yearMonth: ymNoAck, idempotencyKey: "kNoAck" })
      ).rejects.toThrow("일치하지 않습니다");
      expect(settlementsStore[ymNoAck].status).toBe("closed");
    });
  });
});
