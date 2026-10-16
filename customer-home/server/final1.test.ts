import { describe, expect, it, vi, beforeEach } from "vitest";
import { Timestamp } from "firebase-admin/firestore";
import { claimScaleAlert } from "./db/scaleAlertClaim.js";

const mockStore = new Map<string, Map<string, any>>();

function getColMap(name: string) {
  let m = mockStore.get(name);
  if (!m) {
    m = new Map<string, any>();
    mockStore.set(name, m);
  }
  return m;
}

vi.mock("./_core/monitoring.js", () => ({ captureServerError: vi.fn() }));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => ({
      doc: vi.fn((id: string) => ({
        id,
        get: vi.fn(async () => {
          const col = getColMap(colName);
          const data = col.get(id);
          return { exists: col.has(id), data: () => data };
        }),
      })),
    })),
    runTransaction: vi.fn(async (cb: (tx: any) => Promise<any>) => {
      const tx = {
        get: vi.fn(async (ref: any) => ref.get()),
        set: vi.fn((ref: any, data: any, opts?: any) => {
          const colName = ref.id.startsWith("scale_") ? "operatorNotifications" : "scaleAlerts";
          const col = getColMap(colName);
          if (opts?.merge) {
            const cur = { ...(col.get(ref.id) || {}) };
            for (const [k, v] of Object.entries(data)) {
              if (v && typeof v === "object" && !(v instanceof Date) && !(v instanceof Timestamp)) {
                cur[k] = { ...(cur[k] || {}), ...v };
              } else {
                cur[k] = v;
              }
            }
            col.set(ref.id, cur);
          } else {
            col.set(ref.id, data);
          }
        }),
        create: vi.fn((ref: any, data: any) => {
          const col = getColMap("operatorNotifications");
          col.set(ref.id, data);
        }),
      };
      return cb(tx);
    }),
  },
}));

describe("FINAL1: claimScaleAlert lastNotifiedAt 및 쓰기 검증 (final1.test.ts)", () => {
  beforeEach(() => {
    mockStore.clear();
    vi.clearAllMocks();
  });

  it("처음 선점 시 set 데이터에 lastNotifiedAt(Timestamp) 포함", async () => {
    const monthKey = "2026-10";
    const thresholdKey = "errorsWarn";
    const notif = {
      recipientId: "op-1",
      type: "scale_threshold",
      title: "경고",
      message: "에러 임계치 초과",
    };

    const claimed = await claimScaleAlert(monthKey, thresholdKey, notif);
    expect(claimed).toBe(true);

    const doc = getColMap("scaleAlerts").get(monthKey);
    expect(doc).toBeDefined();
    expect(doc.alertsSent[thresholdKey]).toBeDefined();
    expect(doc.lastNotifiedAt).toBeInstanceOf(Timestamp);

    const notifDoc = getColMap("operatorNotifications").get(`scale_${monthKey}_${thresholdKey}`);
    expect(notifDoc).toBeDefined();
    expect(notifDoc.title).toBe("경고");
  });

  it("이미 보낸 임계치면 쓰기 0 (false 반환 및 데이터 갱신 없음)", async () => {
    const monthKey = "2026-10";
    const thresholdKey = "errorsWarn";
    const priorTimestamp = Timestamp.fromDate(new Date("2026-10-01T00:00:00Z"));

    getColMap("scaleAlerts").set(monthKey, {
      alertsSent: { [thresholdKey]: "2026-10-01T00:00:00.000Z" },
      lastNotifiedAt: priorTimestamp,
    });

    const notif = {
      recipientId: "op-1",
      type: "scale_threshold",
      title: "중복 경고",
      message: "에러 임계치 재초과",
    };

    const claimed = await claimScaleAlert(monthKey, thresholdKey, notif);
    expect(claimed).toBe(false);

    const doc = getColMap("scaleAlerts").get(monthKey);
    expect(doc.lastNotifiedAt).toBe(priorTimestamp);
    expect(doc.alertsSent[thresholdKey]).toBe("2026-10-01T00:00:00.000Z");
    expect(getColMap("operatorNotifications").has(`scale_${monthKey}_${thresholdKey}`)).toBe(false);
  });
});
