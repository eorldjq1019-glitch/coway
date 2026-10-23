import { describe, it, expect, vi, beforeEach } from "vitest";
import { FieldValue, Timestamp } from "firebase-admin/firestore";

const {
  mockStore,
  mockInvalidateCatalogCache,
  mockCheckOutdatedLeads,
  mockCaptureServerError,
} = vi.hoisted(() => {
  interface StoredDoc {
    [key: string]: any;
  }

  class MockDocRef {
    constructor(
      public path: string,
      public id: string,
      public parent: any,
      public store: InMemoryFirestore
    ) {}

    collection(subName: string) {
      return new MockCollectionRef(`${this.path}/${subName}`, this, this.store);
    }

    async get() {
      return this.store.getDocSnap(this.path, this);
    }

    async set(data: any, options?: { merge?: boolean }) {
      this.store.setDoc(this.path, data, options);
    }

    async update(data: any) {
      this.store.updateDoc(this.path, data);
    }

    async delete() {
      this.store.deleteDoc(this.path);
    }
  }

  class MockCollectionRef {
    constructor(
      public path: string,
      public parent: any,
      public store: InMemoryFirestore
    ) {}

    doc(id?: string) {
      const docId = id || `auto-${Math.random().toString(36).substring(2, 9)}`;
      return new MockDocRef(`${this.path}/${docId}`, docId, this, this.store);
    }

    where(_field: string, _op: string, _val: any) {
      return {
        _isQuery: true,
        get: async () => ({ docs: [] }),
      };
    }

    async add(data: any) {
      const docId = `auto-${Math.random().toString(36).substring(2, 9)}`;
      this.store.setDoc(`${this.path}/${docId}`, data);
      return new MockDocRef(`${this.path}/${docId}`, docId, this, this.store);
    }

    async get() {
      return this.store.getColSnap(this.path, this);
    }
  }

  class MockBatch {
    public writeCount = 0;
    public commitThrows = false;
    private ops: Array<() => void> = [];

    constructor(private store: InMemoryFirestore) {}

    update(ref: any, data: any) {
      this.writeCount++;
      this.ops.push(() => this.store.updateDoc(ref.path, data));
    }

    set(ref: any, data: any, opts?: any) {
      this.writeCount++;
      this.ops.push(() => this.store.setDoc(ref.path, data, opts));
    }

    delete(ref: any) {
      this.writeCount++;
      this.ops.push(() => this.store.deleteDoc(ref.path));
    }

    async commit() {
      if (this.commitThrows) {
        throw new Error("SIMULATED_BATCH_COMMIT_FAILURE");
      }
      for (const op of this.ops) op();
    }
  }

  class InMemoryFirestore {
    public docs = new Map<string, StoredDoc>();
    public batchInstances: MockBatch[] = [];
    public failBatchOnCommitIndex = -1;

    clear() {
      this.docs.clear();
      this.batchInstances = [];
      this.failBatchOnCommitIndex = -1;
    }

    resolveValue(prev: any, next: any): any {
      if (next && typeof next === "object") {
        if (typeof next.isEqual === "function" && next.isEqual(FieldValue.increment(1))) {
          return (typeof prev === "number" ? prev : 0) + 1;
        }
        if ("operand" in next || (next as any)?._methodName === "FieldValue.increment") {
          const op = (next as any).operand ?? 1;
          return (typeof prev === "number" ? prev : 0) + op;
        }
        if (!Array.isArray(next) && !(next instanceof Date) && !(next instanceof Timestamp)) {
          const res: any = { ...(prev || {}) };
          for (const [k, v] of Object.entries(next)) {
            res[k] = this.resolveValue(prev?.[k], v);
          }
          return res;
        }
      }
      return next;
    }

    getDocSnap(path: string, ref: any) {
      const exists = this.docs.has(path);
      const d = this.docs.get(path);
      return {
        exists,
        id: ref.id,
        ref,
        data: () => (exists ? JSON.parse(JSON.stringify(d)) : undefined),
      };
    }

    setDoc(path: string, data: any, options?: { merge?: boolean }) {
      if (options?.merge && this.docs.has(path)) {
        const existing = this.docs.get(path)!;
        const merged: StoredDoc = { ...existing };
        for (const [k, v] of Object.entries(data)) {
          merged[k] = this.resolveValue(existing[k], v);
        }
        this.docs.set(path, merged);
      } else {
        const created: StoredDoc = {};
        for (const [k, v] of Object.entries(data)) {
          created[k] = this.resolveValue(undefined, v);
        }
        this.docs.set(path, created);
      }
    }

    updateDoc(path: string, data: any) {
      const existing = this.docs.get(path);
      if (!existing) throw new Error(`NOT_FOUND: ${path}`);
      const updated: StoredDoc = { ...existing };
      for (const [k, v] of Object.entries(data)) {
        updated[k] = this.resolveValue(existing[k], v);
      }
      this.docs.set(path, updated);
    }

    deleteDoc(path: string) {
      this.docs.delete(path);
    }

    getColSnap(colPath: string, colRef: any) {
      const matched: any[] = [];
      for (const [p, val] of this.docs.entries()) {
        const parts = p.split("/");
        const docCol = parts.slice(0, -1).join("/");
        const id = parts[parts.length - 1];
        if (docCol === colPath) {
          matched.push({
            id,
            ref: new MockDocRef(p, id, colRef, this),
            data: () => JSON.parse(JSON.stringify(val)),
          });
        }
      }
      return {
        empty: matched.length === 0,
        docs: matched,
      };
    }

    getCollectionGroupSnap(groupName: string) {
      const matched: any[] = [];
      for (const [p, val] of this.docs.entries()) {
        const parts = p.split("/");
        if (parts.length >= 2 && parts[parts.length - 2] === groupName) {
          const id = parts[parts.length - 1];
          const parentPath = parts.slice(0, -1).join("/");
          const grandParentPath = parts.slice(0, -2).join("/");
          const grandParentId = parts[parts.length - 3];
          const grandParentDoc = grandParentPath
            ? new MockDocRef(grandParentPath, grandParentId, null, this)
            : null;
          const parentCol = new MockCollectionRef(parentPath, grandParentDoc, this);
          const ref = new MockDocRef(p, id, parentCol, this);
          matched.push({
            id,
            ref,
            data: () => JSON.parse(JSON.stringify(val)),
          });
        }
      }
      return {
        empty: matched.length === 0,
        docs: matched,
      };
    }

    collection(name: string) {
      return new MockCollectionRef(name, null, this);
    }

    collectionGroup(name: string) {
      return {
        get: async () => this.getCollectionGroupSnap(name),
      };
    }

    batch() {
      const b = new MockBatch(this);
      if (this.failBatchOnCommitIndex === this.batchInstances.length) {
        b.commitThrows = true;
      }
      this.batchInstances.push(b);
      return b;
    }

    async runTransaction(cb: (tx: any) => Promise<any>) {
      const writes: Array<() => void> = [];
      const tx = {
        get: async (ref: any) => {
          if (ref._isQuery) return ref.get();
          return this.getDocSnap(ref.path, ref);
        },
        set: (ref: any, data: any, opts?: any) => {
          writes.push(() => this.setDoc(ref.path, data, opts));
        },
        update: (ref: any, data: any) => {
          writes.push(() => this.updateDoc(ref.path, data));
        },
        delete: (ref: any) => {
          writes.push(() => this.deleteDoc(ref.path));
        },
      };
      const res = await cb(tx);
      for (const w of writes) w();
      return res;
    }
  }

  return {
    mockStore: new InMemoryFirestore(),
    mockInvalidateCatalogCache: vi.fn().mockResolvedValue(undefined),
    mockCheckOutdatedLeads: vi.fn().mockResolvedValue(undefined),
    mockCaptureServerError: vi.fn(),
  };
});

// Mock modules
vi.mock("../_core/firestore.js", () => ({
  firestore: {
    collection: (name: string) => mockStore.collection(name),
    get collectionGroup() {
      return typeof mockStore.collectionGroup === "function"
        ? (name: string) => mockStore.collectionGroup(name)
        : undefined;
    },
    batch: () => mockStore.batch(),
    runTransaction: (cb: any) => mockStore.runTransaction(cb),
  },
}));

vi.mock("./catalogCache.js", () => ({
  invalidateCatalogCache: mockInvalidateCatalogCache,
}));

vi.mock("./quoteOutdated.js", () => ({
  checkOutdatedLeads: mockCheckOutdatedLeads,
}));

vi.mock("../_core/monitoring.js", () => ({
  captureServerError: mockCaptureServerError,
}));

vi.mock("../db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue(undefined),
}));

// Imports of modules under test
import { importPriceTablesCsv } from "./pricingBulk.js";
import { pricingRollbackRouter } from "../routers/pricingRollback.js";
import { applyScheduledPricing } from "./pricingSchedule.js";
import { applyOfficialItems } from "../officialPrice/applyOfficial.js";
import { upsertProductCatalogItem } from "./catalog.js";

describe("PL-B4a: Price Application Routes Optimistic Lock Version Bump", () => {
  const presidentCaller = pricingRollbackRouter.createCaller({
    user: { id: "p-1", openId: "p-1", role: "president", email: "pres@coway.test" },
  } as any);

  beforeEach(() => {
    mockStore.clear();
    vi.clearAllMocks();
  });

  describe("Item 1: 5 Write Points Version Bump & Optimistic Lock Concurrency Guard", () => {
    it("1a. Bulk CSV (importPriceTablesCsv): version 3 -> 4, expectedVersion=3 CONFLICT, expectedVersion=4 SUCCESS", async () => {
      mockStore.setDoc("products/p1", {
        id: "p1",
        name: "정수기",
        version: 3,
        priceTable: {
          version: 1,
          cells: {
            "general:36:visit": { monthlyFee: 30000 },
          },
        },
      });

      const csv = [
        "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded",
        "p1,정수기,general,36,visit,35000,false",
      ].join("\n");

      const res = await importPriceTablesCsv(csv, false, "admin");
      expect(res.success).toBe(true);

      const pDoc = mockStore.docs.get("products/p1");
      expect(pDoc?.version).toBe(4);
      expect(typeof pDoc?.version).toBe("number");
      // priceTable.version is independent
      expect(typeof pDoc?.priceTable?.version).toBe("number");

      // Form with expectedVersion=3 CONFLICT
      await expect(
        upsertProductCatalogItem({ id: "p1", name: "정수기", expectedVersion: 3 }, undefined, undefined, "president")
      ).rejects.toThrow("CONFLICT_VERSION_MISMATCH");

      // Form with expectedVersion=4 SUCCESS
      const successRes = await upsertProductCatalogItem({
        id: "p1",
        name: "정수기",
        expectedVersion: 4,
      }, undefined, undefined, "president");
      expect(successRes.version).toBe(5);
    });

    it("1b. Rollback (restoreProductPrice): version 3 -> 4, expectedVersion=3 CONFLICT, expectedVersion=4 SUCCESS", async () => {
      mockStore.setDoc("products/p1", {
        id: "p1",
        name: "정수기",
        version: 3,
        priceTable: {
          version: 5,
          cells: { "general:36:visit": { monthlyFee: 40000 } },
        },
      });
      mockStore.setDoc("products/p1/priceHistory/2", {
        version: 2,
        priceTable: {
          version: 2,
          cells: { "general:36:visit": { monthlyFee: 28000 } },
        },
      });

      const res = await presidentCaller.restoreProductPrice({
        productId: "p1",
        version: 2,
      });
      expect(res.newVersion).toBeGreaterThanOrEqual(1);

      const pDoc = mockStore.docs.get("products/p1");
      expect(pDoc?.version).toBe(4);
      expect(typeof pDoc?.version).toBe("number");

      await expect(
        upsertProductCatalogItem({ id: "p1", name: "정수기", expectedVersion: 3 }, undefined, undefined, "president")
      ).rejects.toThrow("CONFLICT_VERSION_MISMATCH");

      const successRes = await upsertProductCatalogItem({
        id: "p1",
        name: "정수기",
        expectedVersion: 4,
      }, undefined, undefined, "president");
      expect(successRes.version).toBe(5);
    });

    it("1c. Scheduled collectionGroup (applyScheduledPricing): version 3 -> 4, expectedVersion=3 CONFLICT, expectedVersion=4 SUCCESS", async () => {
      mockStore.setDoc("products/p1", {
        id: "p1",
        name: "정수기",
        version: 3,
        priceTable: {
          version: 1,
          cells: { "general:36:visit": { monthlyFee: 30000 } },
        },
      });
      mockStore.setDoc("products/p1/pendingPricing/latest", {
        productId: "p1",
        effectiveFrom: "2026-10-01",
        scheduledBy: "admin@coway.test",
        priceTable: {
          terms: [36],
          careTypes: ["visit"],
          cells: { "general:36:visit": { monthlyFee: 32000 } },
        },
      });

      const res = await applyScheduledPricing(new Date("2026-10-02T00:00:00Z"));
      expect(res.appliedTables).toBe(1);

      const pDoc = mockStore.docs.get("products/p1");
      expect(pDoc?.version).toBe(4);
      expect(typeof pDoc?.version).toBe("number");

      await expect(
        upsertProductCatalogItem({ id: "p1", name: "정수기", expectedVersion: 3 }, undefined, undefined, "president")
      ).rejects.toThrow("CONFLICT_VERSION_MISMATCH");

      const successRes = await upsertProductCatalogItem({
        id: "p1",
        name: "정수기",
        expectedVersion: 4,
      }, undefined, undefined, "president");
      expect(successRes.version).toBe(5);
    });

    it("1d. Scheduled fallback path (applyScheduledPricing): version 3 -> 4, expectedVersion=3 CONFLICT, expectedVersion=4 SUCCESS", async () => {
      mockStore.setDoc("products/p1", {
        id: "p1",
        name: "정수기",
        version: 3,
        priceTable: {
          version: 1,
          cells: { "general:36:visit": { monthlyFee: 30000 } },
        },
      });
      mockStore.setDoc("products/p1/pendingPricing/latest", {
        productId: "p1",
        effectiveFrom: "2026-10-01",
        scheduledBy: "admin@coway.test",
        priceTable: {
          terms: [36],
          careTypes: ["visit"],
          cells: { "general:36:visit": { monthlyFee: 32000 } },
        },
      });

      // Temporarily remove collectionGroup to force fallback path
      const originalCG = mockStore.collectionGroup;
      (mockStore as any).collectionGroup = undefined;
      try {
        const res = await applyScheduledPricing(new Date("2026-10-02T00:00:00Z"));
        expect(res.appliedTables).toBe(1);

        const pDoc = mockStore.docs.get("products/p1");
        expect(pDoc?.version).toBe(4);
        expect(typeof pDoc?.version).toBe("number");

        await expect(
          upsertProductCatalogItem({ id: "p1", name: "정수기", expectedVersion: 3 }, undefined, undefined, "president")
        ).rejects.toThrow("CONFLICT_VERSION_MISMATCH");

        const successRes = await upsertProductCatalogItem({
          id: "p1",
          name: "정수기",
          expectedVersion: 4,
        }, undefined, undefined, "president");
        expect(successRes.version).toBe(5);
      } finally {
        mockStore.collectionGroup = originalCG;
      }
    });

    it("1e. Official price (applyOfficialItems): version 3 -> 4, expectedVersion=3 CONFLICT, expectedVersion=4 SUCCESS", async () => {
      mockStore.setDoc("products/p1", {
        id: "p1",
        name: "정수기",
        version: 3,
        priceTable: {
          version: 1,
          terms: [36],
          careTypes: ["visit"],
          cells: { "general:36:visit": { monthlyFee: 30000 } },
        },
      });

      const res = await applyOfficialItems(
        [
          {
            productId: "p1",
            typeIndex: null,
            prdno: 101,
            key: "general:36:visit",
            baseVersion: 1,
            ours: 30000,
            official: 35000,
            kind: "changed",
          },
        ],
        "official-bot"
      );

      expect(res["p1"]?.status).toBe("applied");

      const pDoc = mockStore.docs.get("products/p1");
      expect(pDoc?.version).toBe(4);
      expect(typeof pDoc?.version).toBe("number");

      await expect(
        upsertProductCatalogItem({ id: "p1", name: "정수기", expectedVersion: 3 }, undefined, undefined, "president")
      ).rejects.toThrow("CONFLICT_VERSION_MISMATCH");

      const successRes = await upsertProductCatalogItem({
        id: "p1",
        name: "정수기",
        expectedVersion: 4,
      }, undefined, undefined, "president");
      expect(successRes.version).toBe(5);
    });

    it("1f. Legacy document without version field: becomes 1 after update, expectedVersion=0 CONFLICT", async () => {
      mockStore.setDoc("products/p-legacy", {
        id: "p-legacy",
        name: "구형정수기",
        priceTable: {
          version: 1,
          cells: { "general:36:visit": { monthlyFee: 30000 } },
        },
      });

      const csv = [
        "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded",
        "p-legacy,구형정수기,general,36,visit,31000,false",
      ].join("\n");

      await importPriceTablesCsv(csv, false, "admin");

      const pDoc = mockStore.docs.get("products/p-legacy");
      expect(pDoc?.version).toBe(1);

      await expect(
        upsertProductCatalogItem({ id: "p-legacy", name: "구형정수기", expectedVersion: 0 }, undefined, undefined, "president")
      ).rejects.toThrow("CONFLICT_VERSION_MISMATCH");
    });

    it("1g. dryRun, stale, already, not-due: increment 0 times (version stays unchanged)", async () => {
      mockStore.setDoc("products/p1", {
        id: "p1",
        name: "정수기",
        version: 3,
        priceTable: {
          version: 1,
          terms: [36],
          careTypes: ["visit"],
          cells: { "general:36:visit": { monthlyFee: 30000 } },
        },
      });

      // 1) Bulk CSV dryRun
      const csv = [
        "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded",
        "p1,정수기,general,36,visit,39000,false",
      ].join("\n");
      await importPriceTablesCsv(csv, true, "admin");
      expect(mockStore.docs.get("products/p1")?.version).toBe(3);

      // 2) Official price already
      await applyOfficialItems(
        [
          {
            productId: "p1",
            typeIndex: null,
            prdno: 101,
            key: "general:36:visit",
            ours: 30000,
            official: 30000,
            kind: "new",
          },
        ],
        "official-bot"
      );
      expect(mockStore.docs.get("products/p1")?.version).toBe(3);

      // 3) Future scheduled pricing
      mockStore.setDoc("products/p1/pendingPricing/latest", {
        productId: "p1",
        effectiveFrom: "2099-01-01",
        scheduledBy: "admin@coway.test",
        priceTable: {
          terms: [36],
          careTypes: ["visit"],
          cells: { "general:36:visit": { monthlyFee: 99000 } },
        },
      });
      await applyScheduledPricing(new Date("2026-10-01T00:00:00Z"));
      expect(mockStore.docs.get("products/p1")?.version).toBe(3);
    });
  });

  describe("Item 2: Bulk CSV Duplicate Rows (Single Version Bump per Product)", () => {
    it("CSV with 3 rows for same product -> product write 1 time, increment 1 time (version 3 -> 4, not 6)", async () => {
      mockStore.setDoc("products/p1", {
        id: "p1",
        name: "정수기",
        version: 3,
        priceTable: {
          version: 1,
          cells: {
            "general:36:visit": { monthlyFee: 30000 },
          },
        },
      });

      const csv = [
        "productId,productName,channel,term,careType,monthlyFee,autoDebitIncluded",
        "p1,정수기,general,36,visit,31000,false",
        "p1,정수기,general,60,visit,29000,false",
        "p1,정수기,special,36,self,25000,false",
      ].join("\n");

      const res = await importPriceTablesCsv(csv, false, "admin");
      expect(res.success).toBe(true);

      const pDoc = mockStore.docs.get("products/p1");
      expect(pDoc?.version).toBe(4);
      expect(typeof pDoc?.version).toBe("number");
    });
  });

  describe("Item 3: Scheduled Pricing Chunking, Missing Product, and Partial Failure", () => {
    it("3a. 226 due schedules (452 writes) -> committed in >= 2 batches, each batch write count <= 450, all applied", async () => {
      const now = new Date("2026-10-02T00:00:00Z");
      for (let i = 0; i < 226; i++) {
        const pId = `prod-chunk-${i}`;
        mockStore.setDoc(`products/${pId}`, {
          id: pId,
          version: 1,
          priceTable: { version: 1, cells: {} },
        });
        mockStore.setDoc(`products/${pId}/pendingPricing/latest`, {
          productId: pId,
          effectiveFrom: "2026-10-01",
          scheduledBy: "admin",
          priceTable: { version: 1, cells: { "general:36:visit": { monthlyFee: 10000 + i } } },
        });
      }

      const res = await applyScheduledPricing(now);
      expect(res.appliedTables).toBe(226);

      // Verify batch chunking
      expect(mockStore.batchInstances.length).toBeGreaterThanOrEqual(2);
      for (const b of mockStore.batchInstances) {
        expect(b.writeCount).toBeLessThanOrEqual(450);
      }

      // Verify all products got updated
      for (let i = 0; i < 226; i++) {
        const pDoc = mockStore.docs.get(`products/prod-chunk-${i}`);
        expect(pDoc?.version).toBe(2);
      }
    });

    it("3b. 1 scheduled item has missing product doc -> only pending doc deleted, 0 history, captureServerError called, others applied", async () => {
      const now = new Date("2026-10-02T00:00:00Z");
      // prod-valid exists
      mockStore.setDoc("products/prod-valid", {
        id: "prod-valid",
        version: 1,
        priceTable: { version: 1, cells: {} },
      });
      mockStore.setDoc("products/prod-valid/pendingPricing/latest", {
        productId: "prod-valid",
        effectiveFrom: "2026-10-01",
        scheduledBy: "admin",
        priceTable: { version: 1, cells: { "general:36:visit": { monthlyFee: 20000 } } },
      });

      // prod-deleted does NOT exist in products, but has pending doc
      mockStore.setDoc("products/prod-deleted/pendingPricing/latest", {
        productId: "prod-deleted",
        effectiveFrom: "2026-10-01",
        scheduledBy: "admin",
        priceTable: { version: 1, cells: { "general:36:visit": { monthlyFee: 99000 } } },
      });

      const res = await applyScheduledPricing(now);
      expect(res.appliedTables).toBe(1);

      // Deleted product pending doc is deleted
      expect(mockStore.docs.has("products/prod-deleted/pendingPricing/latest")).toBe(false);
      // Valid product pending doc is deleted
      expect(mockStore.docs.has("products/prod-valid/pendingPricing/latest")).toBe(false);

      // Valid product version bumped
      expect(mockStore.docs.get("products/prod-valid")?.version).toBe(2);
      // captureServerError was called for the missing product
      expect(mockCaptureServerError).toHaveBeenCalledTimes(1);
    });

    it("3c. Second chunk commit throws -> appliedTables counts only first chunk, invalidateCatalogCache & checkOutdatedLeads called in finally, error re-thrown", async () => {
      const now = new Date("2026-10-02T00:00:00Z");
      for (let i = 0; i < 226; i++) {
        const pId = `prod-fail-${i}`;
        mockStore.setDoc(`products/${pId}`, {
          id: pId,
          version: 1,
          priceTable: { version: 1, cells: {} },
        });
        mockStore.setDoc(`products/${pId}/pendingPricing/latest`, {
          productId: pId,
          effectiveFrom: "2026-10-01",
          scheduledBy: "admin",
          priceTable: { version: 1, cells: {} },
        });
      }

      // Fail 2nd batch on commit
      mockStore.failBatchOnCommitIndex = 1;

      await expect(applyScheduledPricing(now)).rejects.toThrow("SIMULATED_BATCH_COMMIT_FAILURE");

      // Invalidate cache and check leads must still be called in finally because 1st chunk succeeded
      expect(mockInvalidateCatalogCache).toHaveBeenCalledTimes(1);
      expect(mockCheckOutdatedLeads).toHaveBeenCalledTimes(1);
    });
  });
});
