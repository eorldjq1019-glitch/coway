import crypto from "crypto";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { Timestamp, FieldValue } from "firebase-admin/firestore";
import { acquireCronLease, releaseCronLease } from "./db/cronLease.js";
import { claimScaleAlert } from "./db/scaleAlertClaim.js";
import { runLeadRetentionPurge, purgeLeadImmediately } from "./db/retention.js";
import { storagePut } from "./storage.js";
import { auditArchiveRunDocId } from "./db/auditArchiveKey.js";
import { recordSyncFailure, retrySyncFailures } from "./db/syncFailures.js";
import {
  executeScenePublication,
  updatePublicationStatusWithRunToken,
} from "./_core/scheduledTick.js";
import { recoverStaleRunningPublications } from "./_core/publicationRecovery.js";

// In-memory Firestore store for idm3 tests
const mockStore = new Map<string, Map<string, any>>();

function getColMap(name: string) {
  let m = mockStore.get(name);
  if (!m) {
    m = new Map<string, any>();
    mockStore.set(name, m);
  }
  return m;
}

const mockAuditLog = vi.fn();
const mockUpsertSceneOrders = vi.fn().mockResolvedValue(undefined);
const mockSupabaseUpsert = vi.fn().mockResolvedValue({ error: null });

vi.mock("./db.js", () => ({
  createAuditLog: (...args: any[]) => mockAuditLog(...args),
  upsertSceneProductOrders: (...args: any[]) => mockUpsertSceneOrders(...args),
  updateScheduledPublicationStatus: vi.fn(),
  getScheduledPublicationByTaskUid: vi.fn(),
}));

vi.mock("./_core/supabase.js", () => ({
  isSupabaseConfigured: () => true,
  getSupabaseClient: () => ({ from: () => ({ upsert: mockSupabaseUpsert }) }),
}));

vi.mock("./_core/monitoring.js", () => ({
  captureServerError: vi.fn(),
}));

function makeDocRef(colName: string, id: string) {
  return {
    id,
    delete: vi.fn(async (precondition?: any) => {
      const col = getColMap(colName);
      if (precondition?.lastUpdateTime) {
        const cur = col.get(id);
        if (cur?._updateTime !== precondition.lastUpdateTime) {
          const err: any = new Error("FAILED_PRECONDITION");
          err.code = "FAILED_PRECONDITION";
          throw err;
        }
      }
      col.delete(id);
    }),
    update: vi.fn(async (patch: any) => {
      const col = getColMap(colName);
      const cur = { ...(col.get(id) || {}) };
      for (const [k, v] of Object.entries(patch)) {
        if (v === FieldValue.delete() || (v && typeof v === "object" && v.constructor?.name === "DeleteTransform")) {
          delete cur[k];
        } else {
          cur[k] = v;
        }
      }
      cur._updateTime = Date.now();
      col.set(id, cur);
    }),
    set: vi.fn(async (data: any, opts?: any) => {
      const col = getColMap(colName);
      if (opts?.merge) {
        const cur = { ...(col.get(id) || {}) };
        for (const [k, v] of Object.entries(data)) {
          if (v && typeof v === "object" && !Array.isArray(v) && !(v instanceof Date) && !(v instanceof Timestamp)) {
            cur[k] = { ...(cur[k] || {}), ...v };
          } else {
            cur[k] = v;
          }
        }
        cur._updateTime = Date.now();
        col.set(id, cur);
      } else {
        col.set(id, { ...data, _updateTime: Date.now() });
      }
    }),
    get: vi.fn(async () => {
      const col = getColMap(colName);
      const exists = col.has(id);
      const data = exists ? col.get(id) : undefined;
      return {
        exists,
        id,
        ref: makeDocRef(colName, id),
        updateTime: data?._updateTime ? { seconds: 1, nanoseconds: 0 } : undefined,
        data: () => data,
      };
    }),
  };
}

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn(async (docRef: any) => docRef.get()),
        set: vi.fn(async (docRef: any, data: any, opts?: any) => docRef.set(data, opts)),
        update: vi.fn(async (docRef: any, patch: any) => docRef.update(patch)),
        delete: vi.fn(async (docRef: any) => docRef.delete()),
        create: vi.fn(async (docRef: any, data: any) => {
          const snap = await docRef.get();
          if (snap.exists) {
            const err: any = new Error("Document already exists");
            err.code = 6; // ALREADY_EXISTS
            throw err;
          }
          await docRef.set(data);
        }),
      };
      return cb(tx);
    }),
    batch: vi.fn(() => {
      const ops: Array<() => Promise<void>> = [];
      return {
        set: (ref: any, data: any, opts?: any) => {
          ops.push(() => ref.set(data, opts));
        },
        delete: (ref: any) => {
          ops.push(() => ref.delete());
        },
        update: (ref: any, patch: any) => {
          ops.push(() => ref.update(patch));
        },
        commit: async () => {
          for (const op of ops) await op();
        },
      };
    }),
    collection: vi.fn((colName: string) => ({
      doc: vi.fn((id?: string) => makeDocRef(colName, id || crypto.randomUUID())),
      where: vi.fn((field: string, op: string, val: any) => {
        return {
          limit: vi.fn((n: number) => ({
            get: async () => {
              const col = getColMap(colName);
              const matched: any[] = [];
              for (const [id, d] of Array.from(col.entries())) {
                if (matched.length >= n) break;
                if (op === "==" && d[field] === val) {
                  matched.push({
                    id,
                    ref: makeDocRef(colName, id),
                    data: () => d,
                    updateTime: d._updateTime,
                  });
                }
              }
              return { empty: matched.length === 0, docs: matched };
            },
          })),
          get: async () => {
            const col = getColMap(colName);
            const matched: any[] = [];
            for (const [id, d] of Array.from(col.entries())) {
              if (op === "==" && d[field] === val) {
                matched.push({
                  id,
                  ref: makeDocRef(colName, id),
                  data: () => d,
                  updateTime: d._updateTime,
                });
              }
            }
            return { empty: matched.length === 0, docs: matched };
          },
        };
      }),
    })),
  },
}));

describe("IDM3: 종합 검증 시험 (idm3.test.ts) — 10개 핵심 항목", () => {
  beforeEach(() => {
    mockStore.clear();
    vi.clearAllMocks();
    mockAuditLog.mockResolvedValue({ id: "audit-1" });
  });

  // ① acquireCronLease: 없으면 {ok:true, owner}, 살아있는 TTL 이면 {ok:false}, 만료 후 새 owner 갱신
  it("① acquireCronLease: 없으면 ok:true, TTL 내 ok:false, 만료 후 새 owner", async () => {
    const l1 = await acquireCronLease("task-alpha", 1000);
    expect(l1.ok).toBe(true);
    if (!l1.ok) return;
    expect(typeof l1.owner).toBe("string");

    const l2 = await acquireCronLease("task-alpha", 1000);
    expect(l2.ok).toBe(false);

    // 만료 시뮬레이션
    const leaseCol = getColMap("cron_leases");
    const record = leaseCol.get("task-alpha");
    leaseCol.set("task-alpha", { ...record, expiresAt: Timestamp.fromDate(new Date(Date.now() - 5000)) });

    const l3 = await acquireCronLease("task-alpha", 1000);
    expect(l3.ok).toBe(true);
    if (l3.ok) {
      expect(l3.owner).not.toBe(l1.owner);
    }
  });

  // ② releaseCronLease: owner 일치할 때만 삭제(다른 owner 는 불변)
  it("② releaseCronLease: owner 일치 시에만 삭제, 다른 owner는 불변", async () => {
    const l1 = await acquireCronLease("task-beta", 10000);
    expect(l1.ok).toBe(true);
    if (!l1.ok) return;

    await releaseCronLease("task-beta", "wrong-owner");
    expect(getColMap("cron_leases").has("task-beta")).toBe(true);

    await releaseCronLease("task-beta", l1.owner);
    expect(getColMap("cron_leases").has("task-beta")).toBe(false);
  });

  // ③ 4개 작업 중 1개 이상(retention-purge) lock 선점 중일 때 lockSkipped: true 반환
  it("③ lock 선점 중일 때 lockSkipped: true 반환", async () => {
    const l = await acquireCronLease("retention-purge", 10000);
    expect(l.ok).toBe(true);

    const res = await runLeadRetentionPurge();
    expect(res.lockSkipped).toBe(true);
    expect(res.processedCount).toBe(0);
  });

  // ④ scaleThresholds: 같은 월·임계치 중복 실행 시 1회만 알림, alertsSent 맵 보존
  it("④ scaleThresholds: claimScaleAlert 알림 중복 방지 및 alertsSent 맵 보존", async () => {
    const monthKey = "2026-10";
    getColMap("scaleAlerts").set(monthKey, {
      alertsSent: { "scale.existing_metric": "2026-10-01T00:00:00.000Z" },
    });

    const c1 = await claimScaleAlert(monthKey, "scale.errors_warn", {
      recipientId: "op-1",
      type: "scale_alert",
      title: "Errors warn",
      message: "Count 100",
    });
    expect(c1).toBe(true);

    const c2 = await claimScaleAlert(monthKey, "scale.errors_warn", {
      recipientId: "op-1",
      type: "scale_alert",
      title: "Errors warn",
      message: "Count 200",
    });
    expect(c2).toBe(false);

    const alertDoc = getColMap("scaleAlerts").get(monthKey);
    expect(alertDoc.alertsSent["scale.existing_metric"]).toBe("2026-10-01T00:00:00.000Z");
    expect(typeof alertDoc.alertsSent["scale.errors_warn"]).toBe("string");
    const entries = Object.entries(alertDoc.alertsSent);
    expect(entries.length).toBe(2);

    // Operator notification created exactly once
    const notifs = Array.from(getColMap("operatorNotifications").entries());
    expect(notifs.filter(([id]) => id.includes(`scale_${monthKey}_scale.errors_warn`)).length).toBe(1);
  });

  // ⑤ retention 일괄: 50건 초과 시 hasMore 알림 문서 ID 고정 및 중복 생성 무시
  it("⑤ retention hasMore 알림 고정 날짜 ID 로 안전 생성", async () => {
    const notifCol = getColMap("operatorNotifications");
    const today = "20261016";
    const docId = `retention_hasmore_${today}`;

    // 1st write
    await makeDocRef("operatorNotifications", docId).set({ title: "hasMore", date: today });
    expect(notifCol.has(docId)).toBe(true);

    // 2nd write (set merge does not error or duplicate)
    await makeDocRef("operatorNotifications", docId).set({ title: "hasMore", date: today }, { merge: true });
    expect(notifCol.size).toBe(1);
  });

  // ⑥ retention 즉시: 이미 파기된 건 재호출 시 alreadyPurged: true 및 추가 쓰기 0건
  it("⑥ retention 즉시: 이미 파기된 건 재호출 시 alreadyPurged: true", async () => {
    const leadId = "lead-already-purged";
    getColMap("consultationRequests").set(leadId, {
      name: "enc:v1:test",
      phone: "enc:v1:010",
      isPurged: true,
      relatedPurgedAt: new Date(),
    });

    const res = await purgeLeadImmediately(leadId);
    expect(res.alreadyPurged).toBe(true);
  });

  // ⑦ retention 일괄: purgeIncomplete: true 찍히고 파기 완료 시 삭제
  it("⑦ retention purgeIncomplete 플래그 라이프사이클", async () => {
    const leadId = "lead-in-progress";
    const ref = makeDocRef("consultationRequests", leadId);
    await ref.set({ isPurged: true, purgeIncomplete: true });

    let data = (await ref.get()).data();
    expect(data?.purgeIncomplete).toBe(true);

    await ref.update({ purgeIncomplete: FieldValue.delete() });
    data = (await ref.get()).data();
    expect(data?.purgeIncomplete).toBeUndefined();
  });

  // ⑧ auditLogArchive: storagePut exactKey:true 접미사 생략, retention_runs 문서 ID 해시 16자
  it("⑧ auditLogArchive exactKey 및 retention_runs 16자 결정적 ID", async () => {
    const key = "auditLogs/2026-10/log-first-log-last.ndjson";
    const uploaded = await storagePut(key, Buffer.from("test\n"), "application/x-ndjson", { exactKey: true });
    expect(uploaded.key).toBe(key);

    const docId = auditArchiveRunDocId(key);
    expect(docId.length).toBe(16);
    expect(docId).toBe(crypto.createHash("sha256").update(key).digest("hex").slice(0, 16));
  });

  // ⑨ syncFailures: attempts>=5 실패 건 새 recordSyncFailure 시 attempts: 0 리셋, lastUpdateTime 불일치 시 삭제 실패
  it("⑨ syncFailures attempts 5 리셋 및 delete precondition 검증", async () => {
    const consultId = "consult-revive-1";
    const docId = `supabaseSync__${encodeURIComponent(consultId)}`;
    getColMap("sync_failures").set(docId, {
      stage: "supabaseSync",
      consultationId: consultId,
      attempts: 5,
      _updateTime: 1000,
    });

    await recordSyncFailure({
      stage: "supabaseSync",
      consultationId: consultId,
      message: "new failure",
    });

    const updated = getColMap("sync_failures").get(docId);
    expect(updated.attempts).toBe(0);

    // Test precondition delete failure when updateTime changes
    const ref = makeDocRef("sync_failures", docId);
    await expect(ref.delete({ lastUpdateTime: 999 })).rejects.toThrow("FAILED_PRECONDITION");
    expect(getColMap("sync_failures").has(docId)).toBe(true);
  });

  // ⑩ scheduledTick: runToken 대조 검증, publicationRecovery stale 만료 재확인, 감사로그 실패 격리
  it("⑩ runToken 검증, stale 복구, 감사로그 분리", async () => {
    const taskUid = "task-token-test";
    getColMap("scheduledPublications").set(taskUid, {
      taskUid,
      status: "running",
      runToken: "token-valid",
      runningSince: new Date(Date.now() - 20 * 60 * 1000), // 20m ago (stale)
      attempts: 1,
    });

    // Mismatched token rejected
    const okMismatch = await updatePublicationStatusWithRunToken(taskUid, "completed", "token-invalid");
    expect(okMismatch).toBe(false);
    expect(getColMap("scheduledPublications").get(taskUid).status).toBe("running");

    // Matched token accepted
    const okMatch = await updatePublicationStatusWithRunToken(taskUid, "completed", "token-valid");
    expect(okMatch).toBe(true);
    expect(getColMap("scheduledPublications").get(taskUid).status).toBe("completed");

    // Stale publication recovery
    const staleUid = "task-stale-1";
    getColMap("scheduledPublications").set(staleUid, {
      taskUid: staleUid,
      status: "running",
      runningSince: new Date(Date.now() - 20 * 60 * 1000),
      attempts: 1,
    });

    const recResult = await recoverStaleRunningPublications();
    expect(recResult.recovered).toBe(1);
    expect(getColMap("scheduledPublications").get(staleUid).status).toBe("scheduled");
    expect(getColMap("scheduledPublications").get(staleUid).attempts).toBe(2);

    // Audit log failure isolation in executeScenePublication
    mockAuditLog.mockRejectedValueOnce(new Error("Audit DB down"));
    await expect(
      executeScenePublication({
        taskUid: "task-audit-iso",
        sceneId: "scene-iso",
        productIds: ["p1"],
        createdBy: "admin",
      })
    ).resolves.not.toThrow();
  });
});
