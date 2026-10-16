import { describe, it, expect, beforeEach, vi } from "vitest";

const collections: Record<string, Map<string, any>> = {};
const subCollections: Record<string, Record<string, Map<string, any>>> = {};

function getColMap(colName: string): Map<string, any> {
  if (!collections[colName]) collections[colName] = new Map();
  return collections[colName];
}

function getSubColMap(parentCol: string, parentId: string, subName: string): Map<string, any> {
  const key = `${parentCol}/${parentId}/${subName}`;
  if (!subCollections[key]) subCollections[key] = new Map();
  return subCollections[key];
}

vi.mock("firebase-admin/firestore", () => {
  class MockFieldPath {
    public parts: string[];
    constructor(...parts: string[]) {
      this.parts = parts;
    }
    static documentId() {
      return new MockFieldPath("__name__");
    }
  }

  class MockFieldValue {
    public isDelete = false;
    static delete() {
      const v = new MockFieldValue();
      v.isDelete = true;
      return v;
    }
  }

  return {
    FieldPath: MockFieldPath,
    FieldValue: MockFieldValue,
    Timestamp: {
      fromDate: (d: Date) => d,
    },
  };
});

vi.mock("./_core/firestore.js", () => {
  class MockDocRef {
    constructor(public id: string, public colName: string, public parentPath?: string) {}

    async get() {
      let data: any = undefined;
      if (this.parentPath) {
        const parts = this.parentPath.split("/");
        data = getSubColMap(parts[0], parts[1], parts[2]).get(this.id);
      } else {
        data = getColMap(this.colName).get(this.id);
      }
      return {
        exists: data !== undefined,
        id: this.id,
        ref: this,
        data: () => (this.parentPath ? getSubColMap(this.parentPath.split("/")[0], this.parentPath.split("/")[1], this.parentPath.split("/")[2]).get(this.id) : getColMap(this.colName).get(this.id)),
      };
    }

    async set(data: any, opts?: any) {
      let map: Map<string, any>;
      if (this.parentPath) {
        const parts = this.parentPath.split("/");
        map = getSubColMap(parts[0], parts[1], parts[2]);
      } else {
        map = getColMap(this.colName);
      }
      if (!map.has(this.id) || !opts?.merge) {
        map.set(this.id, {});
      }
      return this.update(data, opts);
    }

    async update(...args: any[]) {
      let map: Map<string, any>;
      if (this.parentPath) {
        const parts = this.parentPath.split("/");
        map = getSubColMap(parts[0], parts[1], parts[2]);
      } else {
        map = getColMap(this.colName);
      }
      if (!map.has(this.id)) {
        const err: any = new Error(`No document to update: ${this.id}`);
        err.code = 5;
        throw err;
      }
      let current = map.get(this.id);
      if (!current) {
        current = {};
        map.set(this.id, current);
      }
      
      if (args.length >= 1 && typeof args[0] === "object" && args[0] && !("parts" in args[0])) {
        const updateObj = args[0];
        for (const key of Object.keys(updateObj)) {
          const val = updateObj[key];
          if (val && val.isDelete) {
            delete current[key];
          } else {
            current[key] = val;
          }
        }
      } else {
        for (let i = 0; i < args.length; i += 2) {
          const fp = args[i];
          const val = args[i + 1];
          if (fp && fp.parts) {
            const parts = fp.parts;
            if (parts.length === 1) {
              if (val && val.isDelete) {
                delete current[parts[0]];
              } else {
                current[parts[0]] = val;
              }
            } else if (parts.length === 2) {
              if (val && val.isDelete) {
                if (current[parts[0]]) {
                  delete current[parts[0]][parts[1]];
                }
              } else {
                if (!current[parts[0]]) current[parts[0]] = {};
                current[parts[0]][parts[1]] = val;
              }
            }
          }
        }
      }
    }

    async delete() {
      if (this.parentPath) {
        const parts = this.parentPath.split("/");
        getSubColMap(parts[0], parts[1], parts[2]).delete(this.id);
      } else {
        getColMap(this.colName).delete(this.id);
      }
    }

    collection(subName: string) {
      return new MockCollectionRef(subName, `${this.colName}/${this.id}/${subName}`);
    }
  }

  class MockCollectionRef {
    constructor(public colName: string, public fullPath?: string) {}

    async add(data: any) {
      const id = "auto_" + Math.random().toString(36).slice(2);
      getColMap(this.colName).set(id, data);
      return new MockDocRef(id, this.colName);
    }

    doc(id: string) {
      return new MockDocRef(id, this.colName, this.fullPath ? this.fullPath.split("/").slice(0, 3).join("/") : undefined);
    }

    where(field: any, op: string, value: any) {
      return new MockQuery(this, [{ field, op, value }]);
    }

    orderBy(field: any, dir = "asc") {
      return new MockQuery(this, [], { field, dir });
    }

    async get() {
      return new MockQuery(this, []).get();
    }
  }

  class MockQuery {
    private limitCount?: number;
    private startAfterDoc?: any;

    constructor(
      public colRef: MockCollectionRef,
      public filters: { field: any; op: string; value: any }[] = [],
      public order?: { field: any; dir: string }
    ) {}

    where(field: any, op: string, value: any) {
      const q = new MockQuery(this.colRef, [...this.filters, { field, op, value }], this.order);
      q.limitCount = this.limitCount;
      q.startAfterDoc = this.startAfterDoc;
      return q;
    }

    orderBy(field: any, dir = "asc") {
      const q = new MockQuery(this.colRef, this.filters, { field, dir });
      q.limitCount = this.limitCount;
      q.startAfterDoc = this.startAfterDoc;
      return q;
    }

    limit(n: number) {
      const q = new MockQuery(this.colRef, this.filters, this.order);
      q.limitCount = n;
      q.startAfterDoc = this.startAfterDoc;
      return q;
    }

    startAfter(doc: any) {
      const q = new MockQuery(this.colRef, this.filters, this.order);
      q.limitCount = this.limitCount;
      q.startAfterDoc = doc;
      return q;
    }

    async get() {
      let map: Map<string, any>;
      if (this.colRef.fullPath) {
        const parts = this.colRef.fullPath.split("/");
        map = getSubColMap(parts[0], parts[1], parts[2]);
      } else {
        map = getColMap(this.colRef.colName);
      }

      let docs = Array.from(map.entries()).map(([id]) => ({
        id,
        ref: new MockDocRef(id, this.colRef.colName, this.colRef.fullPath ? this.colRef.fullPath.split("/").slice(0, 3).join("/") : undefined),
        data: () => (this.colRef.fullPath ? getSubColMap(this.colRef.fullPath.split("/")[0], this.colRef.fullPath.split("/")[1], this.colRef.fullPath.split("/")[2]).get(id) : getColMap(this.colRef.colName).get(id)),
      }));

      for (const filter of this.filters) {
        const isDocId = filter.field && (filter.field.parts?.[0] === "__name__" || filter.field === "__name__");
        const fieldName = filter.field && filter.field.parts ? filter.field.parts.join(".") : String(filter.field);
        docs = docs.filter(d => {
          const data = d.data();
          let val: any = undefined;
          if (isDocId) {
            val = d.id;
          } else if (fieldName.includes(".")) {
            const parts = fieldName.split(".");
            val = data[parts[0]]?.[parts[1]];
          } else {
            val = data[fieldName];
          }
          if (filter.op === "==") return val === filter.value;
          if (filter.op === "<=") return val <= filter.value;
          return true;
        });
      }

      if (this.order) {
        docs.sort((a, b) => (a.id > b.id ? 1 : -1));
      }

      if (this.startAfterDoc) {
        const startId = typeof this.startAfterDoc === "string" ? this.startAfterDoc : this.startAfterDoc?.id;
        const idx = docs.findIndex(d => d.id === startId);
        if (idx !== -1) {
          docs = docs.slice(idx + 1);
        }
      }

      if (this.limitCount !== undefined) {
        docs = docs.slice(0, this.limitCount);
      }

      return {
        docs,
        empty: docs.length === 0,
        length: docs.length,
      };
    }
  }

  const mockFirestore = {
    collection(colName: string) {
      return new MockCollectionRef(colName);
    },
    async runTransaction(cb: (tx: any) => Promise<any>) {
      const tx = {
        async get(ref: MockDocRef) { return ref.get(); },
        async set(ref: MockDocRef, data: any, opts?: any) { return ref.set(data, opts); },
        async update(ref: MockDocRef, ...args: any[]) { return ref.update(...args); },
        async create(ref: MockDocRef, data: any) { return ref.set(data); },
        async delete(ref: MockDocRef) { return ref.delete(); },
      };
      return await cb(tx);
    },
    batch() {
      const ops: (() => Promise<void>)[] = [];
      return {
        update(ref: MockDocRef, data: any) {
          ops.push(() => ref.update(data));
        },
        set(ref: MockDocRef, data: any, opts?: any) {
          ops.push(async () => {
            await ref.set(data, opts);
          });
        },
        delete(ref: MockDocRef) {
          ops.push(() => ref.delete());
        },
        async commit() {
          for (const op of ops) await op();
        },
      };
    },
  };

  return {
    firestore: mockFirestore,
  };
});

import { firestore } from "./_core/firestore.js";
import { purgeLeadRelated } from "./db/retentionScope.js";
import { runLeadRetentionPurge, purgeLeadImmediately } from "./db/retention.js";

describe("retentionScope", () => {
  beforeEach(() => {
    for (const k of Object.keys(collections)) delete collections[k];
    for (const k of Object.keys(subCollections)) delete subCollections[k];
  });

  it("purgeLeadRelated c1 targets only c1, c2 remains unchanged", async () => {
    getColMap("consultationRequests").set("c1", {
      name: "Hong", birthOrRegNo: "900101", remoteRequest: { installAddress: "Seoul", preferredAt: "tomorrow" },
    });
    getColMap("consultationRequests").set("c2", { name: "Kim" });

    getColMap("intakePackets").set("c1", { values: "secret" });
    getColMap("intakePackets").set("c2", { values: "keep" });

    getColMap("appointments").set("a1", { consultationId: "c1", customerName: "Hong", startAt: "10:00", agentId: "ag1", status: "scheduled" });
    getColMap("appointments").set("a2", { consultationId: "c2", customerName: "Kim" });

    getColMap("referralUsages").set("r1", { consultationId: "c1", customerName: "Hong", amount: 10000, referralCode: "REF1" });
    getColMap("satisfactionSurveys").set("c1", { rating: 5, comment: "Good", customerName: "Hong" });

    const counts = await purgeLeadRelated("c1", { legalHold: false });

    expect(counts.errors).toEqual([]);
    expect(counts.consultationDoc).toBe(1);
    expect(counts.intakePackets).toBe(1);

    const c1Doc = getColMap("consultationRequests").get("c1");
    expect(c1Doc.name).toBe("***");
    expect(c1Doc.birthOrRegNo).toBeUndefined();
    expect(c1Doc.remoteRequest?.installAddress).toBeUndefined();
    expect(c1Doc.remoteRequest?.preferredAt).toBe("tomorrow");

    const c2Doc = getColMap("consultationRequests").get("c2");
    expect(c2Doc.name).toBe("Kim");

    expect(getColMap("intakePackets").has("c1")).toBe(false);
    expect(getColMap("intakePackets").has("c2")).toBe(true);

    const a1 = getColMap("appointments").get("a1");
    expect(a1.customerName).toBe("***");
    expect(a1.startAt).toBe("10:00");
    expect(a1.agentId).toBe("ag1");
    expect(a1.status).toBe("scheduled");

    const r1 = getColMap("referralUsages").get("r1");
    expect(r1.customerName).toBeUndefined();
    expect(r1.amount).toBe(10000);
    expect(r1.referralCode).toBe("REF1");

    const s1 = getColMap("satisfactionSurveys").get("c1");
    expect(s1.comment).toBeUndefined();
    expect(s1.customerName).toBeUndefined();
    expect(s1.rating).toBe(5);
  });

  it("handles pagination for 650 appointments", async () => {
    for (let i = 0; i < 650; i++) {
      getColMap("appointments").set(`app_${String(i).padStart(4, "0")}`, { consultationId: "c1", customerName: `User ${i}` });
    }

    const counts = await purgeLeadRelated("c1", { legalHold: false });
    expect(counts.appointments).toBe(650);
  });

  it("preserves intakePackets, sensitiveEnvelopes, and estimates notes when legalHold is true", async () => {
    getColMap("consultationRequests").set("c1", { name: "Hong", portalToken: "tok123" });
    getColMap("intakePackets").set("c1", { values: "secret" });
    getColMap("sensitiveEnvelopes").set("c1", { ssn: "secret" });
    getSubColMap("consultationRequests", "c1", "estimates").set("e1", { notes: "estimate note" });

    const counts = await purgeLeadRelated("c1", { legalHold: true });

    expect(counts.legalHold).toBe(true);
    expect(counts.intakePackets).toBe(0);
    expect(counts.sensitiveEnvelopes).toBe(0);
    expect(counts.subEstimates).toBe(0);

    expect(getColMap("intakePackets").has("c1")).toBe(true);
    expect(getColMap("sensitiveEnvelopes").has("c1")).toBe(true);
    expect(getSubColMap("consultationRequests", "c1", "estimates").get("e1").notes).toBe("estimate note");

    const c1Doc = getColMap("consultationRequests").get("c1");
    expect(c1Doc.name).toBe("***");
    expect(c1Doc.portalToken).toBeUndefined();
  });

  it("records error and sets purgeIncomplete if step fails, and retries successfully", async () => {
    getColMap("consultationRequests").set("c1", { name: "Hong" });
    getColMap("intakePackets").set("c1", { values: "secret" });

    // Inject failure logic into intakePackets get
    const originalGet = getColMap("intakePackets").get.bind(getColMap("intakePackets"));
    let failIntake = true;
    getColMap("intakePackets").get = (id: string) => {
      if (failIntake) throw new Error("DB Error");
      return originalGet(id);
    };

    const res1 = await purgeLeadImmediately("c1");
    expect(res1.maskedName).toBe("H***");

    const c1DocAfter1 = getColMap("consultationRequests").get("c1");
    expect(c1DocAfter1.purgeIncomplete).toBe(true);

    failIntake = false;
    await runLeadRetentionPurge("test", 1826);

    const c1DocAfter2 = getColMap("consultationRequests").get("c1");
    expect(c1DocAfter2.purgeIncomplete).toBeUndefined();
    expect(c1DocAfter2.relatedPurgedAt).toBeDefined();

    getColMap("intakePackets").get = originalGet;
  });

  it("handles lead with 0 related documents without throwing", async () => {
    getColMap("consultationRequests").set("c1", { name: "Hong" });
    const counts = await purgeLeadRelated("c1", { legalHold: false });
    expect(counts.errors).toEqual([]);
    expect(counts.appointments).toBe(0);
  });

  it("persists retentionLegalHold on first purge and uses it on retry", async () => {
    getColMap("consultationRequests").set("c1", { name: "Hong", status: "installed" });
    getColMap("intakePackets").set("c1", { values: "secret" });
    getColMap("satisfactionSurveys").set("c1", { rating: 5 });

    let failUpdate = true;
    const origGet = getColMap("satisfactionSurveys").get.bind(getColMap("satisfactionSurveys"));
    getColMap("satisfactionSurveys").get = (id: string) => {
      if (failUpdate) throw new Error("Update error");
      return origGet(id);
    };

    await purgeLeadImmediately("c1");
    const snapAfterPurge = await firestore.collection("consultationRequests").doc("c1").get();
    const docAfterPurge = snapAfterPurge.data();
    expect(docAfterPurge.retentionLegalHold).toBe(true);
    expect(docAfterPurge.purgeIncomplete).toBe(true);

    failUpdate = false;

    // Change status to non-contract during retry attempt
    getColMap("consultationRequests").get("c1").status = "lost";

    failUpdate = false;

    await runLeadRetentionPurge("test", 1826);

    const docAfterRetry = getColMap("consultationRequests").get("c1");
    expect(docAfterRetry.purgeIncomplete).toBeUndefined();
    // intakePackets must still exist because legalHold was fixed to true
    expect(getColMap("intakePackets").has("c1")).toBe(true);
  });

  it("masks operatorNotifications by consultationId or entityType=='consultation', preserving partner notifications", async () => {
    getColMap("operatorNotifications").set("n1", { consultationId: "c1", message: "Consultation note" });
    getColMap("operatorNotifications").set("n2", { entityId: "c1", entityType: "consultation", message: "Entity consultation note" });
    getColMap("operatorNotifications").set("n3", { entityId: "c1", entityType: "partner", message: "Partner note" });

    await purgeLeadRelated("c1", { legalHold: false });

    expect(getColMap("operatorNotifications").get("n1").message).toBe("***");
    expect(getColMap("operatorNotifications").get("n2").message).toBe("***");
    expect(getColMap("operatorNotifications").get("n3").message).toBe("Partner note");
  });

  it("purges all 250 messageJobs for a lead via pagination", async () => {
    for (let i = 0; i < 250; i++) {
      const id = `mj_${String(i).padStart(4, "0")}`;
      getColMap("messageJobs").set(id, { consultationId: "c1", recipient: "01012345678" });
    }

    const { purgeMessageJobsForLead } = await import("./db/messageJobRetention.js");
    const purgedCount = await purgeMessageJobsForLead("c1", new Date());

    expect(purgedCount).toBe(250);
    for (let i = 0; i < 250; i++) {
      const id = `mj_${String(i).padStart(4, "0")}`;
      const mj = getColMap("messageJobs").get(id);
      expect(mj.isPurged).toBe(true);
      expect(mj.recipient).toBe("010-****-****");
    }
  });

  it("skips non-existent consultation document without adding to errors when update throws NOT_FOUND code 5", async () => {
    const counts = await purgeLeadRelated("non_existent_c99", { legalHold: false });
    expect(counts.errors).not.toContain("consultationDoc");
  });
});
