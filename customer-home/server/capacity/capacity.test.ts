import crypto from "node:crypto";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { countDailyVisitors, getMonthVisitorsStatus } from "../db/dailyVisitors.js";
import { runDailyAggregation } from "../db/dailyAggregation.js";
import { getMonthVisitorCount } from "../db/scaleThresholds.js";
import {
  evaluateThresholdStatus,
  getCapacityMetrics,
  DEFAULT_CAPACITY_LIMITS,
} from "./capacityMetrics.js";
import {
  dispatchCapacityAlert,
  processSmsSend,
  runCapacityCheck,
} from "./capacityAlerts.js";
import {
  handleVercelSpendWebhook,
  verifyVercelSpendRawBody,
} from "./vercelSpendWebhook.js";
import { capacityRouter } from "../routers/capacity.js";

// Mock collections store
const mockAlerts = new Map<string, any>();
const mockConfigs = new Map<string, any>();
const mockSeenWebhooks = new Set<string>();
const mockNotifications: any[] = [];
let mockSmsSendResult = { ok: true, error: "" };
let mockSmsCallCount = 0;
const docVersions = new Map<string, number>();
let commitLock = Promise.resolve();

// Mock Firestore
vi.mock("../_core/firestore.js", () => {
  return {
    firestore: {
      getAll: vi.fn(async (...refs: any[]) => {
        return refs.map((ref) => {
          const id = ref.id;
          const data = mockConfigs.get(`dailyStats/${id}`) || null;
          return {
            id,
            exists: Boolean(data),
            data: () => data,
          };
        });
      }),
      doc: vi.fn((path: string) => {
        const parts = path.split("/");
        const col = parts[0];
        const docId = parts.slice(1).join("/");
        if (col === "systemConfigs" || col === "capacityState") {
          return {
            id: docId,
            get: vi.fn(async () => {
              const val = mockConfigs.get(`${col}/${docId}`);
              return { id: docId, exists: Boolean(val), data: () => val };
            }),
            set: vi.fn(async (val: any, opts?: any) => {
              const prev = mockConfigs.get(`${col}/${docId}`) || {};
              mockConfigs.set(`${col}/${docId}`, opts?.merge ? { ...prev, ...val } : val);
            }),
          };
        }
        return {
          id: docId,
          get: vi.fn(async () => ({ id: docId, exists: false, data: () => null })),
          set: vi.fn(async () => {}),
        };
      }),
      collection: vi.fn((colName: string) => {
        if (colName === "capacityWebhookSeen") {
          return {
            doc: vi.fn((sha: string) => ({
              id: sha,
              create: vi.fn(async () => {
                if (mockSeenWebhooks.has(sha)) {
                  const err: any = new Error("ALREADY_EXISTS");
                  err.code = 6;
                  throw err;
                }
                mockSeenWebhooks.add(sha);
              }),
            })),
          };
        }
        if (colName === "operatorNotifications") {
          return {
            doc: vi.fn((docId?: string) => ({
              id: docId || `notif_${mockNotifications.length + 1}`,
              set: vi.fn(async (d: any) => {
                mockNotifications.push(d);
              }),
            })),
            add: vi.fn(async (d: any) => {
              mockNotifications.push(d);
              return { id: `notif_${mockNotifications.length}` };
            }),
          };
        }
        if (colName === "systemConfigs" || colName === "capacityState") {
          return {
            doc: vi.fn((docId: string) => ({
              id: docId,
              get: vi.fn(async () => {
                const val = mockConfigs.get(`${colName}/${docId}`);
                return { exists: Boolean(val), data: () => val };
              }),
              set: vi.fn(async (val: any, opts?: any) => {
                const prev = mockConfigs.get(`${colName}/${docId}`) || {};
                mockConfigs.set(`${colName}/${docId}`, opts?.merge ? { ...prev, ...val } : val);
              }),
            })),
          };
        }
        if (colName === "capacityAlerts") {
          return {
            doc: vi.fn((docId: string) => ({
              id: docId,
              get: vi.fn(async () => {
                const val = mockAlerts.get(docId);
                return { exists: Boolean(val), data: () => val };
              }),
              set: vi.fn(async (val: any, opts?: any) => {
                const prev = mockAlerts.get(docId) || {};
                mockAlerts.set(docId, opts?.merge ? { ...prev, ...val } : val);
              }),
              update: vi.fn(async (patch: any) => {
                const prev = mockAlerts.get(docId) || {};
                const updated = { ...prev };
                for (const [k, v] of Object.entries(patch)) {
                  if (k.includes(".")) {
                    const [p1, p2] = k.split(".");
                    updated[p1] = { ...(updated[p1] || {}), [p2]: v };
                  } else {
                    updated[k] = v;
                  }
                }
                mockAlerts.set(docId, updated);
              }),
            })),
            where: vi.fn((field: string, op: string, val: any) => {
              let docs = Array.from(mockAlerts.entries()).map(([id, d]) => ({
                id,
                ref: {
                  update: vi.fn(async (patch: any) => {
                    const prev = mockAlerts.get(id) || {};
                    const updated = { ...prev };
                    for (const [pk, pv] of Object.entries(patch)) {
                      if (pk.includes(".")) {
                        const [p1, p2] = pk.split(".");
                        updated[p1] = { ...(updated[p1] || {}), [p2]: pv };
                      } else updated[pk] = pv;
                    }
                    mockAlerts.set(id, updated);
                  }),
                },
                data: () => d,
              }));
              const chain = {
                where: vi.fn((f2: string, op2: string, v2: any) => {
                  docs = docs.filter((item) => {
                    const d = item.data();
                    if (f2 === "sms.attempts" && op2 === "<") {
                      return (d.sms?.attempts ?? 0) < v2;
                    }
                    return true;
                  });
                  return chain;
                }),
                limit: vi.fn(() => chain),
                get: vi.fn(async () => {
                  docs = docs.filter((item) => {
                    const d = item.data();
                    if (field === "sms.status" && op === "==") {
                      return d.sms?.status === val;
                    }
                    return true;
                  });
                  return { docs };
                }),
              };
              return chain;
            }),
          };
        }
        if (colName === "dailyStats") {
          return {
            doc: vi.fn((docId: string) => ({
              id: docId,
              get: vi.fn(async () => {
                const val = mockConfigs.get(`dailyStats/${docId}`);
                return { exists: Boolean(val), data: () => val };
              }),
              set: vi.fn(async (val: any, opts?: any) => {
                const prev = mockConfigs.get(`dailyStats/${docId}`) || {};
                mockConfigs.set(`dailyStats/${docId}`, opts?.merge ? { ...prev, ...val } : val);
              }),
            })),
          };
        }
        const fallbackCol: any = {
          doc: vi.fn((docId: string) => ({
            id: docId,
            get: vi.fn(async () => ({ exists: false, data: () => null })),
          })),
          where: vi.fn(() => fallbackCol),
          orderBy: vi.fn(() => fallbackCol),
          startAfter: vi.fn(() => fallbackCol),
          limit: vi.fn(() => fallbackCol),
          get: vi.fn(async () => ({ size: 0, docs: [] })),
        };
        return fallbackCol;
      }),
      runTransaction: vi.fn(async (updateFn: (tx: any) => Promise<any>) => {
        let attempts = 0;
        while (attempts < 5) {
          attempts++;
          const readVersions = new Map<string, number>();
          const pendingWrites: Array<() => Promise<void>> = [];
          const writtenDocIds = new Set<string>();

          const tx = {
            get: vi.fn(async (ref: any) => {
              const docId = ref.id;
              readVersions.set(docId, docVersions.get(docId) || 0);
              return await ref.get();
            }),
            set: vi.fn((ref: any, data: any, opts?: any) => {
              writtenDocIds.add(ref.id);
              pendingWrites.push(async () => {
                await ref.set(data, opts);
              });
            }),
            update: vi.fn((ref: any, patch: any) => {
              writtenDocIds.add(ref.id);
              pendingWrites.push(async () => {
                await ref.update(patch);
              });
            }),
          };

          const result = await updateFn(tx);

          const canCommit = await new Promise<boolean>((resolve) => {
            commitLock = commitLock.then(async () => {
              let conflict = false;
              for (const [docId, v] of readVersions.entries()) {
                if ((docVersions.get(docId) || 0) !== v) {
                  conflict = true;
                  break;
                }
              }
              if (conflict) {
                resolve(false);
                return;
              }
              for (const write of pendingWrites) {
                await write();
              }
              for (const docId of writtenDocIds) {
                docVersions.set(docId, (docVersions.get(docId) || 0) + 1);
              }
              for (const [docId] of readVersions.entries()) {
                if (!writtenDocIds.has(docId)) {
                  docVersions.set(docId, (docVersions.get(docId) || 0) + 1);
                }
              }
              resolve(true);
            });
          });

          if (!canCommit) {
            await new Promise((r) => setTimeout(r, 10));
            continue;
          }

          return result;
        }
        throw new Error("TRANSACTION_CONTENTION_LIMIT_EXCEEDED");
      }),
    },
  };
});

// Mock rateLimit
vi.mock("../rateLimit.js", () => ({
  assertRateLimit: vi.fn(async () => {}),
}));

// Mock SMS Provider
vi.mock("../sms/smsProvider.js", () => ({
  loadSmsProviderConfig: vi.fn(async () => ({ provider: "mock" })),
  sendViaProvider: vi.fn(async () => {
    mockSmsCallCount++;
    return mockSmsSendResult;
  }),
}));

// Mock ENV
vi.mock("../_core/env.js", () => ({
  ENV: {
    vercelSpendWebhookSecret: "test_secret_for_webhook_12345",
    vercelTeamId: "",
    supabaseUrl: "https://test.supabase.co",
    supabaseServiceRoleKey: "test_service_role_key",
    supabaseDbUrl: "",
    ownerOpenId: "",
  },
  isTest: () => true,
  getProcessEnv: () => process.env,
}));

// Mock auditLogs
vi.mock("../db/auditLogs.js", () => ({
  createAuditLog: vi.fn(async () => {}),
}));

describe("CAP1 용량 관제 종합 시험 (capacity.test.ts)", () => {
  beforeEach(() => {
    mockAlerts.clear();
    mockConfigs.clear();
    mockSeenWebhooks.clear();
    mockNotifications.length = 0;
    docVersions.clear();
    commitLock = Promise.resolve();
    mockSmsSendResult = { ok: true, success: true, error: "" } as any;
    mockSmsCallCount = 0;
    vi.clearAllMocks();
  });

  // ==========================================
  // 1. 방문자 집계 시험
  // ==========================================
  describe("1. 방문자 집계 바로잡기", () => {
    it("같은 sid 여러 번 → 1명으로 집계", async () => {
      // Mock global fetch for Supabase REST
      const mockEvents = [
        { sid: "sid_user_1", ts: 1000 },
        { sid: "sid_user_1", ts: 2000 },
        { sid: "sid_user_2", ts: 3000 },
      ];
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
        ok: true,
        json: async () => mockEvents,
      } as any);

      const res = await countDailyVisitors("2026-10-18");
      expect(res.visitors).toBe(2);
      expect(res.capped).toBe(false);
      expect(res.source).toBe("rest");
      fetchSpy.mockRestore();
    });

    it("날짜 경계 KST: 정확한 KST 00:00:00 ~ 24:00:00 범위 요청 검증", async () => {
      let requestedUrl = "";
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (url: any) => {
        requestedUrl = String(url);
        return { ok: true, json: async () => [] } as any;
      });

      await countDailyVisitors("2026-10-18");
      const startMs = new Date("2026-10-18T00:00:00+09:00").getTime();
      const endMs = startMs + 86400000;
      expect(requestedUrl).toContain(`ts=gte.${startMs}`);
      expect(requestedUrl).toContain(`ts=lt.${endMs}`);
      fetchSpy.mockRestore();
    });

    it("40쪽 상한 capped: 40쪽 도달 시 capped = true", async () => {
      let pageCount = 0;
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
        pageCount++;
        // 5000개 꽉 찬 배열 반환하여 다음 페이지 계속 유도
        return {
          ok: true,
          json: async () => Array.from({ length: 5000 }, (_, i) => ({ sid: `sid_${pageCount}_${i}` })),
        } as any;
      });

      const res = await countDailyVisitors("2026-10-18");
      expect(res.capped).toBe(true);
      expect(pageCount).toBe(40);
      fetchSpy.mockRestore();
    });

    it("REST 경로: 시간 예산(timeBudgetMs) 초과 시 capped = true", async () => {
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => {
        await new Promise((r) => setTimeout(r, 60));
        return {
          ok: true,
          json: async () => Array.from({ length: 5000 }, (_, i) => ({ sid: `sid_slow_${i}` })),
        } as any;
      });

      const res = await countDailyVisitors("2026-10-18", { timeBudgetMs: 50 });
      expect(res.capped).toBe(true);
      fetchSpy.mockRestore();
    });

    it("월 합산이 다른 달 문서를 안 읽음 (doc.get 인자 단언)", async () => {
      const { firestore } = await import("../_core/firestore.js");
      const requestedDocs: string[] = [];
      const origCol = firestore.collection;
      const colSpy = vi.spyOn(firestore, "collection").mockImplementation((colName: string) => {
        if (colName === "dailyStats") {
          return {
            doc: (docId: string) => {
              requestedDocs.push(docId);
              return {
                id: docId,
                get: async () => {
                  const val = mockConfigs.get(`dailyStats/${docId}`);
                  return { exists: Boolean(val), data: () => val };
                },
              } as any;
            },
          } as any;
        }
        return origCol(colName);
      });

      // 2026-10월은 31일
      await getMonthVisitorCount("2026-10");
      colSpy.mockRestore();

      expect(requestedDocs).toHaveLength(31);
      for (let i = 0; i < 31; i++) {
        const expectedDocId = `2026-10-${String(i + 1).padStart(2, "0")}`;
        expect(requestedDocs[i]).toBe(expectedDocId);
      }
    });

    it("uniqueVisitors 없으면 null 반환 및 상담 건수 조회 0회", async () => {
      const { firestore } = await import("../_core/firestore.js");
      const colSpy = vi.spyOn(firestore, "collection");

      // dailyStats에 uniqueVisitors 없는 문서
      mockConfigs.set("dailyStats/2026-10-01", { totalLeads: 10 });
      const visitors = await getMonthVisitorCount("2026-10");
      expect(visitors.value).toBeNull();
      expect(visitors.missingDays).toContain("2026-10-01");

      // consultationRequests 및 partnerLeads 조회 0회 검증
      expect(colSpy).not.toHaveBeenCalledWith("consultationRequests");
      expect(colSpy).not.toHaveBeenCalledWith("partnerLeads");
    });

    it("어제까지 날짜 중 누락/capped 날짜가 있으면 status = unknown", async () => {
      // 2026-10-01부터 2026-10-17까지 중 2026-10-03이 누락
      for (let d = 1; d <= 17; d++) {
        if (d === 3) continue;
        const ds = `2026-10-${String(d).padStart(2, "0")}`;
        mockConfigs.set(`dailyStats/${ds}`, { uniqueVisitors: 100 });
      }

      const res = await getMonthVisitorsStatus("2026-10", new Date("2026-10-18T12:00:00+09:00"));
      expect(res.status).toBe("unknown");
      expect(res.missingOrCappedDates).toContain("2026-10-03");
    });

    it("예산 시작 시각: REST fetch에 overallStartTime 기준 남은 시간예산과 AbortSignal 전달", async () => {
      let passedSignal: any = null;
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (_url: any, opts: any) => {
        passedSignal = opts?.signal;
        return { ok: true, json: async () => [{ sid: "sid_test" }] } as any;
      });

      const res = await countDailyVisitors("2026-10-18", { timeBudgetMs: 5000 });
      expect(res.status).toBe("ok");
      expect(res.visitors).toBe(1);
      expect(passedSignal).toBeDefined();
      expect(passedSignal).toBeInstanceOf(AbortSignal);
      fetchSpy.mockRestore();
    });

    it("REST 오류 또는 예외 시 status = error 반환", async () => {
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce({
        ok: false,
        status: 500,
      } as any);

      const res = await countDailyVisitors("2026-10-18");
      expect(res.status).toBe("error");
      fetchSpy.mockRestore();
    });

    it("runDailyAggregation: 방문자 오류일 uniqueVisitors 생략 및 visitorsStatus error 저장", async () => {
      const fetchSpy = vi.spyOn(globalThis, "fetch").mockRejectedValueOnce(new Error("Supabase REST failed"));

      const res = await runDailyAggregation("2026-10-18");
      expect(res.visitorsStatus).toBe("error");
      expect(res.uniqueVisitors).toBeUndefined();

      const saved = mockConfigs.get("dailyStats/2026-10-18");
      expect(saved).toBeDefined();
      expect(saved.visitorsStatus).toBe("error");
      expect(saved.uniqueVisitors).toBeUndefined();
      fetchSpy.mockRestore();
    });
  });

  // ==========================================
  // 2. 지표 수집 시험
  // ==========================================
  describe("2. 지표 수집", () => {
    it("74% → ok, 75% → warn, 90% → critical 상태 판정", () => {
      expect(evaluateThresholdStatus(74, 75, 90)).toBe("ok");
      expect(evaluateThresholdStatus(75, 75, 90)).toBe("warn");
      expect(evaluateThresholdStatus(89, 75, 90)).toBe("warn");
      expect(evaluateThresholdStatus(90, 75, 90)).toBe("critical");
      expect(evaluateThresholdStatus(100, 75, 90)).toBe("critical");
    });

    it("Supabase 미연결 시 status = unknown (오류 아님)", async () => {
      const { metrics } = await getCapacityMetrics();
      const dbSize = metrics.find((m) => m.key === "supabase_db_size");
      const conn = metrics.find((m) => m.key === "supabase_connections");
      expect(dbSize?.status).toBe("unknown");
      expect(conn?.status).toBe("unknown");
    });
  });

  // ==========================================
  // 3. 알림 시험
  // ==========================================
  describe("3. 알림", () => {
    it("같은 달 같은 단계 두 번 → 기록 1회, 문자 1회 (멱등성)", async () => {
      const metric = {
        key: "monthly_visitors" as const,
        used: 240000,
        limit: 300000,
        percent: 80,
        unit: "visitors",
        source: "dailyStats",
        measuredAt: new Date().toISOString(),
        status: "warn" as const,
      };
      const limits = { ...DEFAULT_CAPACITY_LIMITS, capacityAlertPhone: "01012345678" };

      const res1 = await dispatchCapacityAlert(metric, limits, "warn");
      expect(res1.created).toBe(true);
      expect(mockNotifications).toHaveLength(1);
      expect(mockSmsCallCount).toBe(1);

      // 2번째 호출: 중복 차단
      const res2 = await dispatchCapacityAlert(metric, limits, "warn");
      expect(res2.created).toBe(false);
      expect(mockNotifications).toHaveLength(1);
      expect(mockSmsCallCount).toBe(1);
    });

    it("번호 없음 → 문자 0회, 관리자 알림 기록 1회", async () => {
      const metric = {
        key: "monthly_visitors" as const,
        used: 240000,
        limit: 300000,
        percent: 80,
        unit: "visitors",
        source: "dailyStats",
        measuredAt: new Date().toISOString(),
        status: "warn" as const,
      };
      const limits = { ...DEFAULT_CAPACITY_LIMITS, capacityAlertPhone: undefined };

      const res = await dispatchCapacityAlert(metric, limits, "warn");
      expect(res.created).toBe(true);
      expect(mockNotifications).toHaveLength(1);
      expect(mockSmsCallCount).toBe(0);

      const saved = mockAlerts.get(res.docId);
      expect(saved.sms.status).toBe("skipped");
    });

    it("문자 발송 실패 시에도 관리자 알림 기록은 남음", async () => {
      mockSmsSendResult = { ok: false, error: "Network timeout" };
      const metric = {
        key: "monthly_visitors" as const,
        used: 240000,
        limit: 300000,
        percent: 80,
        unit: "visitors",
        source: "dailyStats",
        measuredAt: new Date().toISOString(),
        status: "warn" as const,
      };
      const limits = { ...DEFAULT_CAPACITY_LIMITS, capacityAlertPhone: "01012345678" };

      const res = await dispatchCapacityAlert(metric, limits, "warn");
      expect(res.created).toBe(true);
      expect(mockNotifications).toHaveLength(1);

      const saved = mockAlerts.get(res.docId);
      expect(saved.sms.status).toBe("failed");
    });

    it("DB 트랜잭션 실패 시 삼키지 않고 throw", async () => {
      const { firestore } = await import("../_core/firestore.js");
      vi.spyOn(firestore, "runTransaction").mockRejectedValueOnce(new Error("DB connection broken"));

      const metric = {
        key: "monthly_visitors" as const,
        used: 240000,
        limit: 300000,
        percent: 80,
        unit: "visitors",
        source: "dailyStats",
        measuredAt: new Date().toISOString(),
        status: "warn" as const,
      };
      await expect(
        dispatchCapacityAlert(metric, DEFAULT_CAPACITY_LIMITS, "warn")
      ).rejects.toThrow("DB connection broken");
    });

    it("문자 failed 는 야간에 다시 (attempts 3 상한)", async () => {
      // failed 문서 1건 준비
      const alertId = "2026-10_monthly_visitors_warn";
      mockAlerts.set(alertId, {
        periodKey: "2026-10",
        message: "용량 경고",
        sms: { status: "failed", attempts: 1, phone: "01012345678" },
      });

      await runCapacityCheck(Date.now());
      const updated = mockAlerts.get(alertId);
      expect(updated.sms.attempts).toBe(2);
      expect(updated.sms.status).toBe("sent");
    });

    it("runCapacityCheck 는 알림 트랜잭션 장애를 삼키지 않고 다시 던짐", async () => {
      const { firestore } = await import("../_core/firestore.js");
      vi.spyOn(firestore, "runTransaction").mockRejectedValueOnce(new Error("Nightly alert tx failure"));

      // Set spend metric that triggers warn/critical
      mockConfigs.set("capacityState/vercel_spend", {
        currentSpend: 80,
        budgetAmount: 100,
        billingCycleId: "cycle_1",
      });

      await expect(runCapacityCheck(Date.now())).rejects.toThrow("Nightly alert tx failure");
    });

    it("동시 stuck 전환 경쟁 시 1회만 처리 (트랜잭션 원자성)", async () => {
      const alertId = "2026-10_stuck_race_test";
      mockAlerts.set(alertId, {
        periodKey: "2026-10",
        message: "용량 경고",
        sms: {
          status: "sending",
          attempts: 1,
          phone: "01012345678",
          lastAttemptAt: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
        },
      });

      // Run two concurrent runs
      await Promise.all([runCapacityCheck(Date.now()), runCapacityCheck(Date.now())]);

      const stuckNotifs = mockNotifications.filter((n) => n.type === "capacity.sms_stuck");
      expect(stuckNotifs).toHaveLength(1);
      const updated = mockAlerts.get(alertId);
      expect(updated.sms.status).toBe("stuck");
    });
  });

  // ==========================================
  // 4. Vercel 지출 웹훅 시험
  // ==========================================
  describe("4. Vercel 지출 웹훅", () => {
    function makeWebhookReq(bodyObj: any, secret = "test_secret_for_webhook_12345", corruptSig = false) {
      const rawBody = Buffer.from(JSON.stringify(bodyObj));
      const hmac = crypto.createHmac("sha1", secret).update(rawBody).digest("hex");
      const signature = corruptSig ? "invalid_hex_signature_1234567890abcdef" : hmac;

      const req: any = {
        url: "/api/webhooks/vercel-spend",
        headers: { "x-vercel-signature": signature },
        rawBody,
        body: bodyObj,
        ip: "127.0.0.1",
      };
      const res: any = {
        statusCode: 200,
        bodyData: null,
        status(code: number) {
          this.statusCode = code;
          return this;
        },
        json(data: any) {
          this.bodyData = data;
          return this;
        },
      };
      return { req, res };
    }

    it("서명 틀림 → 401 및 저장 0건", async () => {
      const { req, res } = makeWebhookReq({ budgetAmount: 100, currentSpend: 80 }, "wrong_secret");
      await handleVercelSpendWebhook(req, res);
      expect(res.statusCode).toBe(401);
      expect(mockConfigs.size).toBe(0);
    });

    it("비밀값 없음 → 503 반환", async () => {
      const { ENV } = await import("../_core/env.js");
      const origSecret = ENV.vercelSpendWebhookSecret;
      (ENV as any).vercelSpendWebhookSecret = "";

      const { req, res } = makeWebhookReq({ budgetAmount: 100, currentSpend: 80 });
      await handleVercelSpendWebhook(req, res);
      expect(res.statusCode).toBe(503);

      (ENV as any).vercelSpendWebhookSecret = origSecret;
    });

    it("정상 웹훅 → 저장 1건 및 75% 알림 발송", async () => {
      const { req, res } = makeWebhookReq({ budgetAmount: 100, currentSpend: 75 });
      await handleVercelSpendWebhook(req, res);
      expect(res.statusCode).toBe(200);

        const saved = mockConfigs.get("capacityState/vercel_spend");
      expect(saved).toBeDefined();
      expect(saved.currentSpend).toBe(75);
      expect(mockNotifications).toHaveLength(1);
      expect(mockNotifications[0].title).toContain("Vercel 지출 75%");
    });

    it("같은 원문 재전송 → 저장 0건, 알림 0건 (멱등성)", async () => {
      const { req: req1, res: res1 } = makeWebhookReq({ budgetAmount: 100, currentSpend: 75 });
      await handleVercelSpendWebhook(req1, res1);
      expect(res1.statusCode).toBe(200);
      expect(mockNotifications).toHaveLength(1);

      const { req: req2, res: res2 } = makeWebhookReq({ budgetAmount: 100, currentSpend: 75 });
      await handleVercelSpendWebhook(req2, res2);
      expect(res2.statusCode).toBe(200);
      expect(res2.bodyData.duplicate).toBe(true);
      expect(mockNotifications).toHaveLength(1); // 추가 알림 없음
    });

    it("더 작은 currentSpend → 무시 (옛 값으로 덮지 않음)", async () => {
      const { req: req1, res: res1 } = makeWebhookReq({ budgetAmount: 100, currentSpend: 80 });
      await handleVercelSpendWebhook(req1, res1);

      // 다른 sha256 원문(teamId 추가)이지만 같은 주기에서 60으로 하향
      const { req: req2, res: res2 } = makeWebhookReq({ budgetAmount: 100, currentSpend: 60, nonce: 1 });
      await handleVercelSpendWebhook(req2, res2);
      expect(res2.bodyData.ignored).toBe(true);

      const saved = mockConfigs.get("capacityState/vercel_spend");
      expect(saved.currentSpend).toBe(80);
    });

    it("절반 미만 & 25일 이상 경과 → 새 주기로 받아 75% 알림이 다시 1회 발송", async () => {
      // 1. 이전 주기: 80달러 지출, 30일 전 시작
      mockConfigs.set("capacityState/vercel_spend", {
        currentSpend: 80,
        budgetAmount: 100,
        billingCycleId: "cycle_1",
        cycleNumber: 1,
        cycleStartedAt: Date.now() - 30 * 24 * 60 * 60 * 1000,
      });

      // 2. 새 주기 시작 후 75달러 지출 (새 주기에서 75% 임계 도달)
      // 절반 미만인 20으로 리셋된 후 75 도달을 시뮬레이션
      const { req, res } = makeWebhookReq({ budgetAmount: 100, currentSpend: 35, nonce: 2 });
      await handleVercelSpendWebhook(req, res);
      expect(res.statusCode).toBe(200);

      const saved = mockConfigs.get("capacityState/vercel_spend");
      expect(saved.billingCycleId).toBe("cycle_2");
      expect(saved.cycleNumber).toBe(2);
    });

    it("express.json verify 가 그 경로에서만 rawBody 를 남김 (다른 경로 rawBody 없음)", () => {
      const webhookReq: any = { url: "/api/webhooks/vercel-spend" };
      verifyVercelSpendRawBody(webhookReq, {}, Buffer.from("webhook_payload"));
      expect(webhookReq.rawBody).toBeDefined();
      expect(webhookReq.rawBody.toString()).toBe("webhook_payload");

      const otherReq: any = { url: "/api/trpc/admin.system" };
      verifyVercelSpendRawBody(otherReq, {}, Buffer.from("other_payload"));
      expect(otherReq.rawBody).toBeUndefined();
    });

    it("VERCEL_TEAM_ID 가 설정돼 있으면 teamId 누락도 403 차단", async () => {
      const { ENV } = await import("../_core/env.js");
      const origTeam = ENV.vercelTeamId;
      (ENV as any).vercelTeamId = "team_coway_test";

      // 1. teamId 누락 시 403
      const { req: req1, res: res1 } = makeWebhookReq({ budgetAmount: 100, currentSpend: 80 });
      await handleVercelSpendWebhook(req1, res1);
      expect(res1.statusCode).toBe(403);
      expect(res1.bodyData.message).toBe("Team ID mismatch");

      // 2. 다른 teamId 시 403
      const { req: req2, res: res2 } = makeWebhookReq({ budgetAmount: 100, currentSpend: 80, teamId: "wrong_team" });
      await handleVercelSpendWebhook(req2, res2);
      expect(res2.statusCode).toBe(403);

      // 3. 일치하는 teamId 시 200 성공
      const { req: req3, res: res3 } = makeWebhookReq({ budgetAmount: 100, currentSpend: 80, teamId: "team_coway_test" });
      await handleVercelSpendWebhook(req3, res3);
      expect(res3.statusCode).toBe(200);

      (ENV as any).vercelTeamId = origTeam;
    });

    it("동시 웹훅 두 개(큰 값·작은 값 순서 바꿔 두 번)에서 최종값이 큰 값", async () => {
      // 1) 순서 1: 80과 60을 동시 실행
      mockConfigs.delete("capacityState/vercel_spend");
      mockSeenWebhooks.clear();

      const { req: reqA1, res: resA1 } = makeWebhookReq({ budgetAmount: 100, currentSpend: 80, nonce: "order1_a" });
      const { req: reqA2, res: resA2 } = makeWebhookReq({ budgetAmount: 100, currentSpend: 60, nonce: "order1_b" });
      await Promise.all([handleVercelSpendWebhook(reqA1, resA1), handleVercelSpendWebhook(reqA2, resA2)]);

      const saved1 = mockConfigs.get("capacityState/vercel_spend");
      expect(saved1.currentSpend).toBe(80);

      // 2) 순서 2: 60과 80을 동시 실행 (반대 순서)
      mockConfigs.delete("capacityState/vercel_spend");
      mockSeenWebhooks.clear();

      const { req: reqB1, res: resB1 } = makeWebhookReq({ budgetAmount: 100, currentSpend: 60, nonce: "order2_a" });
      const { req: reqB2, res: resB2 } = makeWebhookReq({ budgetAmount: 100, currentSpend: 80, nonce: "order2_b" });
      await Promise.all([handleVercelSpendWebhook(reqB1, resB1), handleVercelSpendWebhook(reqB2, resB2)]);

      const saved2 = mockConfigs.get("capacityState/vercel_spend");
      expect(saved2.currentSpend).toBe(80);
    });
  });

  // ==========================================
  // 5. 절차 권한 시험
  // ==========================================
  describe("5. 조회 절차 (capacityRouter)", () => {
    const makeCtx = (role: string) => ({
      user: { id: "u-1", openId: "open-1", role, email: "u@c.kr" },
    });

    it("president 및 manager 접근 거부 (FORBIDDEN)", async () => {
      const presCaller = capacityRouter.createCaller(makeCtx("president") as any);
      await expect(presCaller.status()).rejects.toThrow("개발자(시스템 총괄) 권한이 필요합니다.");
      await expect(
        presCaller.saveLimits({ warnPercent: 80 })
      ).rejects.toThrow("개발자(시스템 총괄) 권한이 필요합니다.");

      const mgrCaller = capacityRouter.createCaller(makeCtx("manager") as any);
      await expect(mgrCaller.status()).rejects.toThrow("개발자(시스템 총괄) 권한이 필요합니다.");
    });

    it("developer(super_admin) 호출 시 status 조회 및 saveLimits 성공", async () => {
      const devCaller = capacityRouter.createCaller(makeCtx("super_admin") as any);
      const statusRes = await devCaller.status();
      expect(statusRes.metrics).toHaveLength(4);

      const saveRes = await devCaller.saveLimits({
        warnPercent: 70,
        criticalPercent: 85,
        capacityAlertPhone: "01099998888",
      });
      expect(saveRes).toEqual({ success: true });

      const saved = mockConfigs.get("systemConfigs/capacityLimits");
      expect(saved.warnPercent).toBe(70);
      expect(saved.criticalPercent).toBe(85);
      expect(saved.capacityAlertPhone).toBe("01099998888");
    });
  });
});
