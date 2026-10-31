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

vi.mock("./storage.js", () => ({
  storageDelete: vi.fn(async () => true),
}));

vi.mock("./_core/firestore.js", () => {
  class MockDocRef {
    constructor(public id: string, public colName: string) {}
    async get() {
      const data = getColMap(this.colName).get(this.id);
      return { exists: data !== undefined, id: this.id, ref: this, data: () => data };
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
    private _limitVal?: number;
    private _startAfterDoc?: any;

    constructor(public colName: string) {}

    where(field: any, op: string, value: any) {
      const f = field?.parts ? field.parts.join(".") : String(field);
      this.filters.push({ field: f, op, value });
      return this;
    }
    orderBy() { return this; }
    startAfter(doc: any) {
      this._startAfterDoc = doc;
      return this;
    }
    limit(n: number) {
      this._limitVal = n;
      return this;
    }
    doc(id: string) { return new MockDocRef(id, this.colName); }
    async get() {
      let docs = Array.from(getColMap(this.colName).entries())
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([id, data]) => ({
          id, ref: new MockDocRef(id, this.colName), data: () => data,
        }));
      for (const filter of this.filters) {
        docs = docs.filter(d => {
          const val = d.data()[filter.field];
          if (filter.op === "==") return val === filter.value;
          return true;
        });
      }
      if (this._startAfterDoc) {
        const idx = docs.findIndex(d => d.id === this._startAfterDoc.id);
        if (idx !== -1) docs = docs.slice(idx + 1);
      }
      if (typeof this._limitVal === "number") {
        docs = docs.slice(0, this._limitVal);
      }
      return { docs, empty: docs.length === 0 };
    }
  }

  return {
    firestore: {
      collection: (col: string) => new MockCollectionQuery(col),
    },
  };
});

import { purgePartnerData } from "./db/retentionPartnerScope.js";

describe("retentionPartnerScope: multi-page pagination test", () => {
  beforeEach(() => {
    for (const k of Object.keys(collections)) collections[k].clear();
  });

  it("partnerPortalTokens 가 여러 페이지(300건 초과 또는 다건)일 때 forEachPage 로 전건 처리", async () => {
    const cId = "partner-paginated";
    // forEachPage uses limit(300). Let's insert 350 tokens to span 2 pages.
    const tokenCount = 350;
    for (let i = 0; i < tokenCount; i++) {
      const padId = `tok_${String(i).padStart(4, "0")}`;
      getColMap("partnerPortalTokens").set(padId, { partnerId: cId, revokedAt: null });
    }

    const counts: any = {
      errors: [],
      partnerBankAccounts: 0,
      partnerDocuments: 0,
      referralCodes: 0,
      partnerPortalTokens: 0,
    };

    await purgePartnerData(cId, counts);

    expect(counts.partnerPortalTokens).toBe(tokenCount);
    expect(counts.errors).toEqual([]);

    for (let i = 0; i < tokenCount; i++) {
      const padId = `tok_${String(i).padStart(4, "0")}`;
      const tok = getColMap("partnerPortalTokens").get(padId);
      expect(tok.revokedAt).toBeDefined();
      expect(tok.revocationReason).toBe("purged");
    }
  });
});
