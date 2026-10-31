import { describe, it, expect, beforeEach, vi } from "vitest";

const collections: Record<string, Map<string, any>> = {};
let settlementsQueryShouldThrow = false;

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
      if (this.colName === "partnerSettlements" && settlementsQueryShouldThrow) {
        throw new Error("Firestore query error on partnerSettlements");
      }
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
      return { docs, empty: docs.length === 0 };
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

describe("retentionPartnerScope.legalHold: settlement query failure", () => {
  beforeEach(() => {
    for (const k of Object.keys(collections)) collections[k].clear();
    deletedStorageKeys.length = 0;
    settlementsQueryShouldThrow = false;
  });

  it("partnerSettlements 조회 예외 시 계좌 보관(legalHold=true) 및 나머지 파기 정상 수행", async () => {
    settlementsQueryShouldThrow = true;
    const cId = "partner-query-err";

    getColMap("partnerBankAccounts").set(cId, { partnerId: cId, bankName: "신한" });
    getColMap("partner_documents").set("doc1", { partnerId: cId, fileKey: "uploads/doc1.pdf" });
    getColMap("referralCodes").set("REF1", { partnerId: cId, ownerName: "홍길동", enabled: true });
    getColMap("partnerPortalTokens").set("tok1", { partnerId: cId, revokedAt: null });

    const counts: any = { errors: [], partnerBankAccounts: 0, partnerDocuments: 0, referralCodes: 0, partnerPortalTokens: 0 };
    await purgePartnerData(cId, counts);

    // 계좌는 delete 되지 않고 retentionLegalHold: true 설정
    expect(getColMap("partnerBankAccounts").has(cId)).toBe(true);
    expect(getColMap("partnerBankAccounts").get(cId)?.retentionLegalHold).toBe(true);
    expect(counts.partnerBankAccounts).toBe(0);
    expect(counts.errors).toContain("partnerSettlements");

    // 신분증/통장 사본 삭제, 추천 코드, 포털 토큰 처리는 그대로 진행
    expect(getColMap("partner_documents").has("doc1")).toBe(false);
    expect(counts.partnerDocuments).toBe(1);
    expect(getColMap("referralCodes").get("REF1").enabled).toBe(false);
    expect(counts.referralCodes).toBe(1);
    expect(getColMap("partnerPortalTokens").get("tok1").revocationReason).toBe("purged");
    expect(counts.partnerPortalTokens).toBe(1);
  });

  it("정산 0건(정상 조회)이면 기존대로 계좌 delete 1회", async () => {
    settlementsQueryShouldThrow = false;
    const cId = "partner-no-settlements";

    getColMap("partnerBankAccounts").set(cId, { partnerId: cId, bankName: "신한" });
    const counts: any = { errors: [], partnerBankAccounts: 0, partnerDocuments: 0, referralCodes: 0, partnerPortalTokens: 0 };
    await purgePartnerData(cId, counts);

    expect(getColMap("partnerBankAccounts").has(cId)).toBe(false);
    expect(counts.partnerBankAccounts).toBe(1);
    expect(counts.errors).toEqual([]);
  });
});
