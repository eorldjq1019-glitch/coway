import { describe, it, expect, beforeEach, vi } from "vitest";

const collections: Record<string, Map<string, any>> = {};

function getColMap(colName: string): Map<string, any> {
  if (!collections[colName]) collections[colName] = new Map();
  return collections[colName];
}

vi.mock("firebase-admin/firestore", () => {
  class MockFieldPath {
    public parts: string[];
    constructor(...parts: string[]) { this.parts = parts; }
    static documentId() { return new MockFieldPath("__name__"); }
  }
  class MockFieldValue {
    public isDelete = false;
    static delete() { const v = new MockFieldValue(); v.isDelete = true; return v; }
  }
  return {
    FieldPath: MockFieldPath,
    FieldValue: MockFieldValue,
    Timestamp: { fromDate: (d: Date) => d, now: () => new Date() },
  };
});

const deletedStorageKeys: string[] = [];
vi.mock("./storage.js", () => ({
  storageDelete: vi.fn(async (key: string) => {
    if (key.includes("fail_storage")) throw new Error("Storage failure");
    if (key.includes("false_storage")) return false;
    deletedStorageKeys.push(key);
    return true;
  }),
}));

vi.mock("./_core/firestore.js", () => {
  class MockDocRef {
    constructor(public id: string, public colName: string) {}
    async get() {
      const data = getColMap(this.colName).get(this.id);
      return { exists: data !== undefined, id: this.id, ref: this, data: () => data };
    }
    async set(data: any, opts?: any) {
      const cur = opts?.merge ? (getColMap(this.colName).get(this.id) || {}) : {};
      getColMap(this.colName).set(this.id, { ...cur, ...data });
    }
    async update(u: any) {
      const cur = getColMap(this.colName).get(this.id) || {};
      for (const [k, v] of Object.entries(u)) {
        if (v && (v as any).isDelete) delete cur[k];
        else cur[k] = v;
      }
      getColMap(this.colName).set(this.id, cur);
    }
    async delete() { getColMap(this.colName).delete(this.id); }
  }

  class MockCollectionQuery {
    private filters: { field: string; op: string; value: any }[] = [];
    constructor(public colName: string) {}
    where(field: any, op: string, value: any) {
      const f = field?.parts ? field.parts.join(".") : String(field);
      this.filters.push({ field: f, op, value });
      return this;
    }
    orderBy() { return this; }
    startAfter() { return this; }
    limit() { return this; }
    doc(id: string) { return new MockDocRef(id, this.colName); }
    async get() {
      let docs = Array.from(getColMap(this.colName).entries()).map(([id, data]) => ({
        id, ref: new MockDocRef(id, this.colName), data: () => data,
      }));
      for (const filter of this.filters) {
        docs = docs.filter(d => {
          const val = d.data()[filter.field];
          if (filter.op === "==") return val === filter.value;
          return true;
        });
      }
      return { docs };
    }
  }

  return {
    firestore: {
      collection: (col: string) => new MockCollectionQuery(col),
      batch: () => {
        const ops: (() => Promise<void>)[] = [];
        return {
          update: (ref: any, u: any) => { ops.push(() => ref.update(u)); },
          delete: (ref: any) => { ops.push(() => ref.delete()); },
          commit: async () => { for (const op of ops) await op(); },
        };
      },
    },
  };
});

import { purgePartnerData } from "./db/retentionPartnerScope.js";

describe("retentionPartnerScope.pv1: partner data purge", () => {
  beforeEach(() => {
    for (const k of Object.keys(collections)) collections[k].clear();
    deletedStorageKeys.length = 0;
  });

  it("정산 기록 0건: 계좌 삭제, 서류 storageDelete 후 문서 삭제, 추천 코드 이름 삭제 및 disabled, 포털 토큰 revoked", async () => {
    const cId = "partner-1";
    getColMap("partnerBankAccounts").set(cId, { partnerId: cId, bankName: "신한" });
    getColMap("partner_documents").set("doc1", { partnerId: cId, fileKey: "uploads/doc1.pdf", fileName: "id.pdf" });
    getColMap("partner_documents").set("doc2", { partnerId: cId, fileName: "no_key.pdf" });
    getColMap("referralCodes").set("REF1", { partnerId: cId, ownerName: "홍길동", partnerName: "홍길동", label: "홍길동 파트너", enabled: true });
    getColMap("referralCodes").set("REF2", { ownerConsultationId: cId, ownerName: "김철수", label: "김철수 파트너", enabled: true });
    getColMap("partnerPortalTokens").set("tok1", { partnerId: cId, revokedAt: null });

    const counts: any = { errors: [], partnerBankAccounts: 0, partnerDocuments: 0, referralCodes: 0, partnerPortalTokens: 0 };
    await purgePartnerData(cId, counts);

    // Bank account deleted
    expect(getColMap("partnerBankAccounts").has(cId)).toBe(false);
    expect(counts.partnerBankAccounts).toBe(1);

    // Documents deleted & storageDelete called for doc1
    expect(deletedStorageKeys).toEqual(["uploads/doc1.pdf"]);
    expect(getColMap("partner_documents").has("doc1")).toBe(false);
    expect(getColMap("partner_documents").has("doc2")).toBe(false);
    expect(counts.partnerDocuments).toBe(2);

    // Referral codes cleared
    const r1 = getColMap("referralCodes").get("REF1");
    expect(r1.ownerName).toBeUndefined();
    expect(r1.partnerName).toBeUndefined();
    expect(r1.label).toBe("삭제된 회원");
    expect(r1.enabled).toBe(false);

    const r2 = getColMap("referralCodes").get("REF2");
    expect(r2.ownerName).toBeUndefined();
    expect(r2.label).toBe("삭제된 회원");
    expect(r2.enabled).toBe(false);
    expect(getColMap("referralCodes").get("REF2").enabled).toBe(false);
    expect(counts.referralCodes).toBe(2);

    // Portal tokens revoked
    const tok = getColMap("partnerPortalTokens").get("tok1");
    expect(tok.revokedAt).toBeDefined();
    expect(tok.revocationReason).toBe("purged");
    expect(counts.partnerPortalTokens).toBe(1);
    expect(counts.errors).toEqual([]);
  });

  it("정산 1건 이상(법정 보관): 계좌 retentionLegalHold: true, 서류 삭제", async () => {
    const cId = "partner-settled";
    getColMap("partnerSettlements").set("s1", { partnerId: cId, amount: 50000 });
    getColMap("partnerBankAccounts").set(cId, { partnerId: cId, bankName: "국민" });
    getColMap("partner_documents").set("doc1", { partnerId: cId, fileKey: "uploads/id.pdf" });

    const counts: any = { errors: [], partnerBankAccounts: 0, partnerDocuments: 0, referralCodes: 0, partnerPortalTokens: 0 };
    await purgePartnerData(cId, counts);

    expect(getColMap("partnerBankAccounts").get(cId)?.retentionLegalHold).toBe(true);
    expect(getColMap("partner_documents").has("doc1")).toBe(false);
  });

  it("storageDelete 실패(false/throw): 문서 보존 및 partnerDocsStorage 기록", async () => {
    const cId = "partner-fail";
    getColMap("partner_documents").set("doc_err", { partnerId: cId, fileKey: "fail_storage.pdf" });
    getColMap("partner_documents").set("doc_ok", { partnerId: cId, fileKey: "uploads/ok.pdf" });

    const counts: any = { errors: [], partnerBankAccounts: 0, partnerDocuments: 0, referralCodes: 0, partnerPortalTokens: 0 };
    await purgePartnerData(cId, counts);

    expect(getColMap("partner_documents").has("doc_err")).toBe(true);
    expect(getColMap("partner_documents").has("doc_ok")).toBe(false);
    expect(counts.errors).toContain("partnerDocsStorage");
    expect(counts.partnerDocuments).toBe(1);
  });

  it("일반 상담(파트너 데이터 0건) 시 쓰기 0회", async () => {
    const cId = "normal-lead";
    const counts: any = { errors: [], partnerBankAccounts: 0, partnerDocuments: 0, referralCodes: 0, partnerPortalTokens: 0 };
    await purgePartnerData(cId, counts);
    expect(counts.partnerBankAccounts).toBe(0);
    expect(counts.partnerDocuments).toBe(0);
    expect(counts.referralCodes).toBe(0);
    expect(counts.partnerPortalTokens).toBe(0);
  });
});