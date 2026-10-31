import { describe, it, expect, beforeEach, vi } from "vitest";

const collections: Record<string, Map<string, any>> = {};
const subCollections: Record<string, Record<string, Map<string, any>>> = {};
function getColMap(c: string) { return collections[c] ||= new Map(); }
function getSubColMap(pCol: string, pId: string, sub: string) { return (subCollections[`${pCol}/${pId}/${sub}`] ||= new Map()); }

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
  return { FieldPath: MockFieldPath, FieldValue: MockFieldValue, Timestamp: { fromDate: (d: Date) => d, now: () => new Date() } };
});

vi.mock("./_core/firestore.js", () => {
  class MockDocRef {
    constructor(public id: string, public colName: string, public parentPath?: string) {}
    async get() {
      const data = this.parentPath ? getSubColMap(this.parentPath.split("/")[0], this.parentPath.split("/")[1], this.parentPath.split("/")[2]).get(this.id) : getColMap(this.colName).get(this.id);
      return { exists: data !== undefined, id: this.id, ref: this, data: () => data };
    }
    async update(...args: any[]) {
      const map = this.parentPath ? getSubColMap(this.parentPath.split("/")[0], this.parentPath.split("/")[1], this.parentPath.split("/")[2]) : getColMap(this.colName);
      if (!map.has(this.id)) throw Object.assign(new Error("No doc"), { code: 5 });
      const current = map.get(this.id) || {};
      if (args.length === 1 && typeof args[0] === "object" && !("parts" in args[0])) {
        for (const [k, v] of Object.entries(args[0])) { if (v && (v as any).isDelete) delete current[k]; else current[k] = v; }
      } else {
        for (let i = 0; i < args.length; i += 2) {
          const field = args[i], val = args[i + 1];
          if (field?.parts?.length === 2) {
            current[field.parts[0]] ||= {};
            if (val && (val as any).isDelete) delete current[field.parts[0]][field.parts[1]]; else current[field.parts[0]][field.parts[1]] = val;
          } else if (typeof field === "string") {
            if (val && (val as any).isDelete) delete current[field]; else current[field] = val;
          }
        }
      }
      map.set(this.id, current);
    }
    collection(subName: string) {
      return new MockCollectionQuery(subName, this.parentPath ? `${this.parentPath}/${this.id}/${subName}` : `${this.colName}/${this.id}/${subName}`);
    }
  }

  class MockCollectionQuery {
    private filters: { field: any; op: string; value: any }[] = [];
    constructor(public colName: string, public parentPath?: string) {}
    where(field: any, op: string, value: any) { this.filters.push({ field, op, value }); return this; }
    orderBy() { return this; }
    startAfter() { return this; }
    limit() { return this; }
    doc(id: string) { return new MockDocRef(id, this.colName, this.parentPath); }
    async get() {
      const map = this.parentPath ? getSubColMap(this.parentPath.split("/")[0], this.parentPath.split("/")[1], this.parentPath.split("/")[2]) : getColMap(this.colName);
      let docs = Array.from(map.entries()).map(([id, data]) => ({ id, ref: new MockDocRef(id, this.colName, this.parentPath), data: () => data }));
      for (const f of this.filters) {
        const k = typeof f.field === "string" ? f.field : f.field?.parts ? f.field.parts.join(".") : String(f.field);
        docs = docs.filter(d => f.op === "==" ? d.data()[k] === f.value : true);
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
          update: (ref: any, u: any) => { ops.push(async () => { await ref.update(u); }); },
          delete: (ref: any) => { ops.push(async () => {
            const map = ref.parentPath ? getSubColMap(ref.parentPath.split("/")[0], ref.parentPath.split("/")[1], ref.parentPath.split("/")[2]) : getColMap(ref.colName);
            map.delete(ref.id);
          }); },
          commit: async () => { for (const op of ops) await op(); },
        };
      },
    },
  };
});

vi.mock("./db/messageJobRetention.js", () => ({ purgeMessageJobsForLead: vi.fn().mockResolvedValue(0) }));
vi.mock("./db/leadVaultPurge.js", () => ({ purgeLeadBackupCopies: vi.fn().mockResolvedValue([]) }));

import { purgeLeadRelated } from "./db/retentionScope.js";

describe("retentionScope.pv1: activities body, statusHistory notes", () => {
  beforeEach(() => {
    for (const k of Object.keys(collections)) collections[k].clear();
    for (const k of Object.keys(subCollections)) subCollections[k].clear();
  });

  it("activities 3건 body/metadataJson 삭제 및 statusHistory note 삭제", async () => {
    const cId = "lead-pv1-1";
    getColMap("consultationRequests").set(cId, {
      customerName: "홍길동",
      statusHistory: [
        { fromStage: "new", toStage: "consulting", actorId: "u1", changedAt: new Date(), note: "고객 메모 비밀" },
        { fromStage: "consulting", toStage: "completed", actorId: "u2", changedAt: new Date() },
      ],
    });

    const actMap = getColMap("consultationActivities");
    actMap.set("act1", { consultationId: cId, type: "stage_change", body: "상태가 … (메모: 김철수 010-1234-5678)", metadataJson: { actorIp: "1.2.3.4", other: 123 }, createdAt: new Date() });
    actMap.set("act2", { consultationId: cId, type: "cancel", body: "…요청했습니다: 이사", metadataJson: { reasonDetail: "서울시 …", actorIp: "5.6.7.8" }, createdAt: new Date() });
    actMap.set("act3", { consultationId: cId, type: "intake_template", body: "접수 템플릿 원문", metadataJson: {}, createdAt: new Date() });
    actMap.set("act4_c2", { consultationId: "c2", type: "stage_change", body: "c2 원본 메모", metadataJson: { reasonDetail: "c2 detail", actorIp: "9.9.9.9" } });

    const subHistory = getSubColMap("consultationRequests", cId, "statusHistory");
    subHistory.set("sub1", { fromStage: "new", toStage: "consulting", note: "하위 메모 1" });
    subHistory.set("sub2", { fromStage: "consulting", toStage: "quote", note: "하위 메모 2" });

    await purgeLeadRelated(cId, { legalHold: false });

    expect(actMap.get("act1").body).toBe("***");
    expect(actMap.get("act1").metadataJson.actorIp).toBeUndefined();
    expect(actMap.get("act1").metadataJson.other).toBe(123);
    expect(actMap.get("act2").body).toBe("***");
    expect(actMap.get("act2").metadataJson.reasonDetail).toBeUndefined();
    expect(actMap.get("act3").body).toBe("***");
    expect(actMap.get("act4_c2").body).toBe("c2 원본 메모");

    const mainDoc = getColMap("consultationRequests").get(cId);
    expect(mainDoc.statusHistory[0].note).toBeNull();
    expect(mainDoc.statusHistory[1].note).toBeNull();
    expect(subHistory.get("sub1").note).toBeUndefined();
    expect(subHistory.get("sub2").note).toBeUndefined();
  });

  it("legalHold true 여도 activities body 및 statusHistory 메모는 지운다", async () => {
    const cId = "lead-hold-1";
    getColMap("consultationRequests").set(cId, {
      customerName: "홍길동",
      statusHistory: [{ fromStage: "new", toStage: "consulting", actorId: "u1", changedAt: new Date(), note: "비밀 메모" }],
    });
    getColMap("consultationActivities").set("act_hold", { consultationId: cId, type: "memo", body: "보관 대상 아님 메모", metadataJson: { reasonDetail: "사유" } });

    await purgeLeadRelated(cId, { legalHold: true });

    expect(getColMap("consultationActivities").get("act_hold").body).toBe("***");
    expect(getColMap("consultationActivities").get("act_hold").metadataJson.reasonDetail).toBeUndefined();
    expect(getColMap("consultationRequests").get(cId).statusHistory[0].note).toBeNull();
  });

  it("statusHistory 필드 없으면 업데이트에 statusHistory 미포함 및 에러 격리", async () => {
    const cId = "lead-no-sh";
    getColMap("consultationRequests").set(cId, { customerName: "홍길동" });
    const counts = await purgeLeadRelated(cId, { legalHold: false });
    expect(getColMap("consultationRequests").get(cId).statusHistory).toBeUndefined();
    expect(counts.errors).toEqual([]);
  });
});
