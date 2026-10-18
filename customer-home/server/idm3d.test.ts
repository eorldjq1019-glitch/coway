import crypto from "crypto";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import * as pubRecovery from "./_core/publicationRecovery.js";
import * as cronLeaseMod from "./db/cronLease.js";
import { runDuePublications } from "./_core/scheduledTick.js";
import { runScaleThresholdChecks } from "./db/scaleThresholds.js";
import { retrySyncFailures } from "./db/syncFailures.js";

const mockStore = new Map<string, Map<string, any>>();
const docRefCache = new Map<string, any>();

function getColMap(name: string) {
  let m = mockStore.get(name);
  if (!m) {
    m = new Map<string, any>();
    mockStore.set(name, m);
  }
  return m;
}

vi.mock("./_core/monitoring.js", () => ({ captureServerError: vi.fn() }));
vi.mock("./db.js", () => ({
  createAuditLog: vi.fn().mockResolvedValue({ id: "audit-1" }),
  upsertSceneProductOrders: vi.fn().mockResolvedValue(undefined),
  updateScheduledPublicationStatus: vi.fn(),
}));
vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({ from: () => ({ upsert: vi.fn().mockResolvedValue({ error: null }) }) }),
}));

function makeDocRef(colName: string, id: string) {
  const cacheKey = `${colName}/${id}`;
  if (docRefCache.has(cacheKey)) return docRefCache.get(cacheKey);
  const ref: any = {
    id,
    _colName: colName,
    delete: vi.fn(async () => { getColMap(colName).delete(id); }),
    update: vi.fn(async (patch: any) => {
      const cur = { ...(getColMap(colName).get(id) || {}) };
      for (const [k, v] of Object.entries(patch)) {
        if (v === FieldValue.delete()) delete cur[k];
        else cur[k] = v;
      }
      cur._updateTime = Date.now();
      getColMap(colName).set(id, cur);
    }),
    set: vi.fn(async (data: any, opts?: any) => {
      const col = getColMap(colName);
      if (opts?.merge) {
        const cur = { ...(col.get(id) || {}) };
        for (const [k, v] of Object.entries(data)) {
          if (v && typeof v === "object" && !(v instanceof Date) && !(v instanceof Timestamp)) cur[k] = { ...(cur[k] || {}), ...v };
          else cur[k] = v;
        }
        cur._updateTime = Date.now();
        col.set(id, cur);
      } else col.set(id, { ...data, _updateTime: Date.now() });
    }),
    get: vi.fn(async () => {
      const col = getColMap(colName);
      const data = col.get(id);
      return { exists: col.has(id), id, ref, updateTime: { seconds: 1, nanoseconds: 0 }, data: () => data };
    }),
  };
  docRefCache.set(cacheKey, ref);
  return ref;
}

function makeQuery(colName: string, filters: any[] = []) {
  const q: any = {
    where: (f: string, op: string, v: any) => makeQuery(colName, [...filters, { f, op, v }]),
    limit: () => q,
    orderBy: () => q,
    get: async () => {
      const col = getColMap(colName);
      const docs: any[] = [];
      for (const [id, d] of Array.from(col.entries())) {
        if (filters.every(flt => flt.op === "==" ? d[flt.f] === flt.v : true)) {
          docs.push({ id, ref: makeDocRef(colName, id), updateTime: { seconds: 1, nanoseconds: 0 }, data: () => d });
        }
      }
      return { empty: docs.length === 0, docs };
    },
  };
  return q;
}

let txHook: ((tx: any, docRef: any) => Promise<void>) | null = null;
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    getAll: vi.fn(async (...refs: any[]) => {
      return refs.map((ref: any) => {
        const col = getColMap(ref._colName || "dailyStats");
        const data = col.get(ref.id);
        return {
          exists: col.has(ref.id),
          id: ref.id,
          data: () => data,
        };
      });
    }),
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn(async (docRef: any) => {
          if (txHook) await txHook(tx, docRef);
          return docRef.get();
        }),
        set: vi.fn(async (docRef: any, data: any, opts?: any) => docRef.set(data, opts)),
        update: vi.fn(async (docRef: any, patch: any) => docRef.update(patch)),
        delete: vi.fn(async (docRef: any) => docRef.delete()),
        create: vi.fn(async (docRef: any, data: any) => docRef.set(data)),
      };
      return cb(tx);
    }),
    collection: vi.fn((colName: string) => ({
      doc: vi.fn((id?: string) => makeDocRef(colName, id || crypto.randomUUID())),
      ...makeQuery(colName),
    })),
  },
}));

describe("IDM3D: 추가 적대 검증 시험 (idm3d.test.ts)", () => {
  beforeEach(() => {
    mockStore.clear();
    docRefCache.clear();
    vi.clearAllMocks();
    txHook = null;
  });

  it("1. runDuePublications 가 recover 1회 호출 & recover 실패 시에도 발행 계속", async () => {
    const spy = vi.spyOn(pubRecovery, "recoverStaleRunningPublications").mockRejectedValueOnce(new Error("recovery failed"));
    const now = new Date();
    getColMap("scheduledPublications").set("pub-1", {
      taskUid: "pub-1", sceneId: "scene-1", status: "scheduled", publishAt: new Date(now.getTime() - 1000),
    });

    const res = await runDuePublications(now);
    expect(spy).toHaveBeenCalledTimes(1);
    expect(res.processed).toContain("scene-1");
  });

  it("2. 2개 항목 중 첫 항목 선점 tx 오류 시 두 번째 항목은 정상 completed", async () => {
    const now = new Date();
    getColMap("scheduledPublications").set("pub-err", {
      taskUid: "pub-err", sceneId: "scene-err", status: "scheduled", publishAt: new Date(now.getTime() - 2000),
    });
    getColMap("scheduledPublications").set("pub-ok", {
      taskUid: "pub-ok", sceneId: "scene-ok", status: "scheduled", publishAt: new Date(now.getTime() - 1000),
    });

    txHook = async (_tx, ref) => {
      if (ref.id === "pub-err") throw new Error("TX_CONTENTION_ERROR");
    };

    const res = await runDuePublications(now);
    expect(res.failed.map(f => f.id)).toContain("pub-err");
    expect(res.processed).toContain("scene-ok");
    expect(getColMap("scheduledPublications").get("pub-ok").status).toBe("completed");
  });

  it("3. runScaleThresholdChecks 후 문서에 errorCount·visitorCount, 알림 보낸 경우 lastNotifiedAt", async () => {
    const monthKey = "2026-10";
    getColMap("systemConfigs").set("scaleThresholds", { errorsWarn: 100, visitorsWarn: 200, errorsMax: 500, visitorsMax: 1000 });
    getColMap("clientErrors").set("err-1", { lastSeenAt: new Date("2026-10-05T00:00:00+09:00"), count: 150 });
    // 상담 건수가 있어도 방문자로 대체되지 않음 확인용 픽스처
    getColMap("consultationRequests").set("c-fallback", { createdAt: new Date("2026-10-05T00:00:00+09:00") });
    // dailyStats 픽스처 (5일에 50명, 나머지 0명)
    for (let d = 1; d <= 31; d++) {
      const dateStr = `${monthKey}-${String(d).padStart(2, "0")}`;
      getColMap("dailyStats").set(dateStr, { date: dateStr, uniqueVisitors: d === 5 ? 50 : 0 });
    }

    const res = await runScaleThresholdChecks(monthKey);
    expect(res.alertsSent.length).toBeGreaterThan(0);

    const doc = getColMap("scaleAlerts").get(monthKey);
    expect(doc.errorCount).toBe(150);
    expect(doc.visitorCount).toBe(50);
    expect(doc.updatedAt).toBeDefined();
    expect(doc.lastNotifiedAt).toBeDefined();
  });

  it("4. retrySyncFailures 삭제 시 code 9 (FAILED_PRECONDITION) 발생 → attempts 변화 0", async () => {
    const consultId = "c-precondition";
    const docId = `supabaseSync__${encodeURIComponent(consultId)}`;
    getColMap("sync_failures").set(docId, {
      stage: "supabaseSync", consultationId: consultId, attempts: 2, nextRetryAt: new Date(Date.now() - 1000),
    });

    const ref = makeDocRef("sync_failures", docId);
    ref.delete = vi.fn(async () => {
      const err: any = new Error("precondition failed");
      err.code = 9;
      throw err;
    });

    const res = await retrySyncFailures(10);
    expect(res.failed).toBe(0);
    expect(getColMap("sync_failures").get(docId).attempts).toBe(2);
  });

  it("5. releaseCronLease 가 throw 해도 작업 결과 정상 반환", async () => {
    vi.spyOn(cronLeaseMod, "releaseCronLease").mockRejectedValue(new Error("Lease unlock error"));
    const monthKey = "2026-11";
    getColMap("systemConfigs").set("scaleThresholds", { errorsWarn: 1000, visitorsWarn: 1000 });

    const res = await runScaleThresholdChecks(monthKey);
    expect(res.month).toBe(monthKey);
    expect(res.errors).toBe(0);
    expect(Array.isArray(res.alertsSent)).toBe(true);
  });
});
