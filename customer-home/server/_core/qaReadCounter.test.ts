import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { clearAllServerCaches } from "./qaCacheReset.js";

vi.mock("./qaCacheReset.js", () => ({
  clearAllServerCaches: vi.fn(),
}));
import express from "express";
import { Query, DocumentReference, Firestore, Transaction } from "firebase-admin/firestore";
import {
  isReadCounterEnabled,
  getReadCounts,
  resetReadCounts,
  addReads,
  installReadCounter,
  uninstallReadCounter,
  readCounterRoutes,
} from "./qaReadCounter.js";

describe("qaReadCounter", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    resetReadCounts();
    uninstallReadCounter();
    delete process.env.QA_READ_COUNTER;
    delete process.env.FIRESTORE_EMULATOR_HOST;
  });

  afterEach(() => {
    uninstallReadCounter();
    process.env = { ...originalEnv };
  });

  it("returns false and does not install or register routes if conditions are missing", async () => {
    // Both missing
    expect(isReadCounterEnabled()).toBe(false);

    // Only QA_READ_COUNTER set
    process.env.QA_READ_COUNTER = "1";
    expect(isReadCounterEnabled()).toBe(false);

    // Only FIRESTORE_EMULATOR_HOST set
    delete process.env.QA_READ_COUNTER;
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
    expect(isReadCounterEnabled()).toBe(false);

    installReadCounter();
    // Verify no prototype modification
    expect(Query.prototype.get.name).not.toBe("");

    const app = express();
    readCounterRoutes(app);

    // Route should not exist -> 404
    const routes = (app._router?.stack || []).filter((r: any) => r.route?.path?.startsWith("/api/__qa"));
    expect(routes.length).toBe(0);
  });

  it("correctly counts document reads when enabled", async () => {
    process.env.QA_READ_COUNTER = "1";
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
    expect(isReadCounterEnabled()).toBe(true);

    installReadCounter();

    // Mock DocumentReference.prototype.get
    const originalDocGet = DocumentReference.prototype.get;
    try {
      // Test DocumentReference.get() -> counts 1 (even if not exists)
      const fakeDocRef = Object.create(DocumentReference.prototype);
      Object.defineProperty(fakeDocRef, "parent", { value: { id: "customers" }, configurable: true });
      Object.defineProperty(fakeDocRef, "path", { value: "customers/cust_123", configurable: true });

      uninstallReadCounter();
      DocumentReference.prototype.get = async function () {
        return { exists: false, id: "cust_123", ref: this } as any;
      };
      installReadCounter();

      await fakeDocRef.get();
      expect(getReadCounts().total).toBe(1);
      expect(getReadCounts().byCollection["customers"]).toBe(1);

      // Single doc again on another collection
      const fakeDocRef2 = Object.create(DocumentReference.prototype);
      Object.defineProperty(fakeDocRef2, "parent", { value: { id: "orders" }, configurable: true });
      Object.defineProperty(fakeDocRef2, "path", { value: "orders/ord_456", configurable: true });
      await fakeDocRef2.get();
      expect(getReadCounts().total).toBe(2);
      expect(getReadCounts().byCollection["orders"]).toBe(1);
    } finally {
      uninstallReadCounter();
      DocumentReference.prototype.get = originalDocGet;
    }
  });

  it("correctly counts query reads by snapshot.size", async () => {
    process.env.QA_READ_COUNTER = "1";
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";
    installReadCounter();

    const originalQueryGet = Query.prototype.get;
    try {
      uninstallReadCounter();
      let queryDocsCount = 3;
      Query.prototype.get = async function () {
        return { size: queryDocsCount, empty: queryDocsCount === 0 } as any;
      };
      installReadCounter();

      const fakeQuery = Object.create(Query.prototype);
      fakeQuery._queryOptions = { collectionId: "leads" };

      // Query returns 3 docs -> +3
      await fakeQuery.get();
      expect(getReadCounts().total).toBe(3);
      expect(getReadCounts().byCollection["leads"]).toBe(3);

      // Query returns 0 docs -> +0
      queryDocsCount = 0;
      await fakeQuery.get();
      expect(getReadCounts().total).toBe(3);
      expect(getReadCounts().byCollection["leads"]).toBe(3);
    } finally {
      uninstallReadCounter();
      Query.prototype.get = originalQueryGet;
    }
  });

  it("handles Firestore.getAll and Transaction operations", async () => {
    process.env.QA_READ_COUNTER = "1";
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";

    const origGetAll = Firestore.prototype.getAll;
    const origTxGet = Transaction.prototype.get;
    const origTxGetAll = Transaction.prototype.getAll;

    try {
      Firestore.prototype.getAll = async function () {
        return [
          { ref: { parent: { id: "products" } } },
          { ref: { parent: { id: "products" } } },
          { ref: { parent: { id: "categories" } } },
        ] as any;
      };

      Transaction.prototype.get = async function (refOrQuery: any) {
        if (refOrQuery._queryOptions) {
          return { size: 5 } as any;
        }
        return { ref: { parent: { id: "branches" } } } as any;
      };

      Transaction.prototype.getAll = async function () {
        return [{ ref: { parent: { id: "users" } } }] as any;
      };

      installReadCounter();

      const fakeDb = Object.create(Firestore.prototype);
      await fakeDb.getAll({}, {}, {});
      expect(getReadCounts().total).toBe(3);
      expect(getReadCounts().byCollection["products"]).toBe(2);
      expect(getReadCounts().byCollection["categories"]).toBe(1);

      const fakeTx = Object.create(Transaction.prototype);
      await fakeTx.get({ parent: { id: "branches" } });
      expect(getReadCounts().total).toBe(4);
      expect(getReadCounts().byCollection["branches"]).toBe(1);

      await fakeTx.get({ _queryOptions: { collectionId: "auditLogs" } });
      expect(getReadCounts().total).toBe(9);
      expect(getReadCounts().byCollection["auditLogs"]).toBe(5);

      await fakeTx.getAll({});
      expect(getReadCounts().total).toBe(10);
      expect(getReadCounts().byCollection["users"]).toBe(1);
    } finally {
      uninstallReadCounter();
      Firestore.prototype.getAll = origGetAll;
      Transaction.prototype.get = origTxGet;
      Transaction.prototype.getAll = origTxGetAll;
    }
  });

  it("handles routes and reset", async () => {
    process.env.QA_READ_COUNTER = "1";
    process.env.FIRESTORE_EMULATOR_HOST = "127.0.0.1:8080";

    addReads("leads", 5);
    addReads("users", 2);

    expect(getReadCounts().total).toBe(7);

    const app = express();
    readCounterRoutes(app);

    // Mock Express req/res
    let getPayload: any = null;
    let resetPayload: any = null;

    const req = {} as any;
    const resGet = { json: (d: any) => { getPayload = d; } } as any;
    const resReset = { json: (d: any) => { resetPayload = d; } } as any;

    const getHandler = (app._router.stack as any[]).find((l) => l.route?.path === "/api/__qa/reads")?.route?.stack[0]?.handle;
    const postHandler = (app._router.stack as any[]).find((l) => l.route?.path === "/api/__qa/reads/reset")?.route?.stack[0]?.handle;

    expect(getHandler).toBeDefined();
    expect(postHandler).toBeDefined();

    getHandler(req, resGet);
    expect(getPayload.total).toBe(7);
    expect(getPayload.byCollection["leads"]).toBe(5);

    await postHandler(req, resReset);
    expect(resetPayload.ok).toBe(true);
    expect(getReadCounts().total).toBe(0);
    expect(getReadCounts().byCollection).toEqual({});
    expect(clearAllServerCaches).toHaveBeenCalledTimes(1);
  });
});
