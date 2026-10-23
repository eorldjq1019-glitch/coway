import { describe, it, expect, beforeEach, vi } from "vitest";

const collections = new Map<string, Map<string, any>>();
const colFailures = new Set<string>();

function getCol(colName: string): Map<string, any> {
  let m = collections.get(colName);
  if (!m) { m = new Map(); collections.set(colName, m); }
  return m;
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
  return { FieldPath: MockFieldPath, FieldValue: MockFieldValue };
});

vi.mock("./_core/firestore.js", () => {
  class MockDocRef {
    constructor(public id: string, public colName: string) {}
    async get() {
      const data = getCol(this.colName).get(this.id);
      return { exists: data !== undefined, id: this.id, ref: this, data: () => data };
    }
    async update(u: any) {
      const cur = getCol(this.colName).get(this.id) || {};
      getCol(this.colName).set(this.id, { ...cur, ...u });
    }
    async delete() { getCol(this.colName).delete(this.id); }
    collection(_sub: string) {
      return {
        orderBy: () => ({ limit: () => ({ get: async () => ({ docs: [] }) }) }),
      };
    }
  }

  class MockQuery {
    private limitCount?: number;
    private startAfterDoc?: any;
    constructor(public colName: string, public filters: { f: string; op: string; v: any }[] = []) {}
    where(field: any, op: string, v: any) {
      const f = field?.parts ? field.parts.join(".") : String(field);
      return new MockQuery(this.colName, [...this.filters, { f, op, v }]);
    }
    orderBy() { return this; }
    limit(n: number) { this.limitCount = n; return this; }
    startAfter(d: any) { this.startAfterDoc = d; return this; }
    async get() {
      if (colFailures.has(this.colName)) throw new Error(`simulated failure for ${this.colName}`);
      let docs = Array.from(getCol(this.colName).entries()).map(([id, data]) => ({
        id, ref: new MockDocRef(id, this.colName), data: () => data,
      }));
      for (const flt of this.filters) docs = docs.filter(d => d.data()?.[flt.f] === flt.v);
      if (this.limitCount !== undefined) docs = docs.slice(0, this.limitCount);
      return { docs, empty: docs.length === 0, length: docs.length };
    }
  }

  const mockFirestore = {
    collection: (name: string) => ({
      doc: (id: string) => new MockDocRef(id, name),
      where: (f: any, op: string, v: any) => new MockQuery(name, [{ f: f?.parts ? f.parts.join(".") : String(f), op, v }]),
    }),
    batch: () => {
      const ops: (() => Promise<void>)[] = [];
      return {
        delete: (ref: any) => { ops.push(async () => { await ref.delete(); }); },
        update: (ref: any, u: any) => { ops.push(async () => { await ref.update(u); }); },
        commit: async () => { for (const op of ops) await op(); },
      };
    },
  };

  return { firestore: mockFirestore };
});

vi.mock("./db/messageJobRetention.js", () => ({ purgeMessageJobsForLead: vi.fn() }));
vi.mock("./db/leadVaultPurge.js", () => ({ purgeLeadBackupCopies: vi.fn().mockResolvedValue([]) }));

import { purgeLeadRelated } from "./db/retentionScope.js";

describe("retentionScope PL-RT1 - partnerLeadGuards & partnerLeadAliases", () => {
  beforeEach(() => {
    collections.clear();
    colFailures.clear();
  });

  it("purges partnerLeadGuards and partnerLeadAliases for target lead L, preserves other lead M", async () => {
    getCol("consultationRequests").set("lead_L", { name: "Lee" });
    getCol("consultationRequests").set("lead_M", { name: "Moon" });

    getCol("leadGuards").set("lg_L", { consultationId: "lead_L" });
    getCol("leadGuards").set("lg_M", { consultationId: "lead_M" });

    getCol("partnerLeadGuards").set("plg_L", { consultationId: "lead_L", leadId: "lead_L" });
    getCol("partnerLeadGuards").set("plg_M", { consultationId: "lead_M", leadId: "lead_M" });

    getCol("partnerLeadAliases").set("pla_L1", { consultationId: "lead_L", leadId: "alias_1", branchId: "b1" });
    getCol("partnerLeadAliases").set("pla_L2", { consultationId: "lead_L", leadId: "alias_2", branchId: "b1" });
    getCol("partnerLeadAliases").set("pla_M1", { consultationId: "lead_M", leadId: "alias_M", branchId: "b2" });

    const counts: any = await purgeLeadRelated("lead_L", { legalHold: false });

    expect(counts.errors).toEqual([]);
    expect(counts.leadGuards).toBe(1);
    expect(counts.partnerLeadGuards).toBe(1);
    expect(counts.partnerLeadAliases).toBe(2);

    expect(getCol("partnerLeadGuards").has("plg_L")).toBe(false);
    expect(getCol("partnerLeadAliases").has("pla_L1")).toBe(false);
    expect(getCol("partnerLeadAliases").has("pla_L2")).toBe(false);
    expect(getCol("leadGuards").has("lg_L")).toBe(false);

    expect(getCol("partnerLeadGuards").has("plg_M")).toBe(true);
    expect(getCol("partnerLeadAliases").has("pla_M1")).toBe(true);
    expect(getCol("leadGuards").has("lg_M")).toBe(true);
  });

  it("records error on partnerLeadAliases failure while continuing other purge steps", async () => {
    getCol("consultationRequests").set("lead_L", { name: "Lee" });
    getCol("partnerLeadGuards").set("plg_L", { consultationId: "lead_L", leadId: "lead_L" });
    getCol("partnerLeadAliases").set("pla_L1", { consultationId: "lead_L", leadId: "alias_1" });

    colFailures.add("partnerLeadAliases");

    const counts: any = await purgeLeadRelated("lead_L", { legalHold: false });

    expect(counts.errors).toContain("partnerLeadAliases");
    expect(counts.partnerLeadGuards).toBe(1);
    expect(getCol("partnerLeadGuards").has("plg_L")).toBe(false);
  });
});
