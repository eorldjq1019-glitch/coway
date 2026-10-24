import { describe, it, expect, vi, beforeEach } from "vitest";

const h = vi.hoisted(() => {
  const docs = new Map<string, any>();
  const updates = [] as Array<{ id: string; data: any }>;
  const creates = [] as Array<{ id: string; data: any }>;
  const sets = [] as Array<{ id: string; data: any }>;
  return { docs, updates, creates, sets };
});

vi.mock("./_core/firestore.js", () => {
  return {
    firestore: {
      collection: (name: string) => ({
        where: (_f: string, _op: string, _val: any) => ({
          where: (_f2: string, _op2: string, _val2: any) => ({
            orderBy: () => ({
              limit: () => ({
                get: async () => {
                  if (name === "appNotifications") {
                    return {
                      docs: Array.from(h.docs.entries()).map(([id, d]) => ({
                        id,
                        exists: true,
                        data: () => d,
                      })),
                    };
                  }
                  return { docs: [] };
                },
              }),
            }),
          }),
        }),
        doc: (id: string) => ({
          id,
          get: async () => ({
            id,
            exists: h.docs.has(id),
            data: () => h.docs.get(id),
          }),
          update: async (data: any) => {
            h.updates.push({ id, data });
            if (h.docs.has(id)) {
              h.docs.set(id, { ...h.docs.get(id), ...data });
            }
          },
        }),
      }),
      runTransaction: async (cb: (tx: any) => Promise<any>) => {
        const tx = {
          get: async (ref: any) => ({
            id: ref.id,
            exists: h.docs.has(ref.id),
            data: () => h.docs.get(ref.id),
          }),
          set: (ref: any, data: any) => {
            h.sets.push({ id: ref.id, data });
          },
          create: (ref: any, data: any) => {
            h.creates.push({ id: ref.id, data });
            h.docs.set(ref.id, data);
          },
        };
        return cb(tx);
      },
    },
    Timestamp: {
      fromDate: (d: Date) => ({ toDate: () => d }),
    },
    fromFirestoreDoc: (doc: any) => ({ id: doc.id, ...(doc.data() || {}) }),
    toFirestoreDoc: (d: any) => d,
  };
});

const partnerBranchMap = new Map<string, string | null>();
vi.mock("./db/partnerPortal.js", async (orig) => ({
  ...(await orig<Record<string, unknown>>()),
  resolvePartnerBranchId: async (pid: string) => partnerBranchMap.get(pid) ?? null,
}));

import {
  listPartnerAppNotifications,
  markPartnerAppNotificationRead,
} from "./db/partnerAnalytics.js";
import { submitPartnerReview } from "./db/partnerOnboarding.js";

describe("rp4.partnerNotifications (PL-RP4 1. 알림 지점 격리 및 심사 문서 시험)", () => {
  beforeEach(() => {
    h.docs.clear();
    h.updates.length = 0;
    h.creates.length = 0;
    h.sets.length = 0;
    partnerBranchMap.clear();

    // 문서 4개 세팅: branchId "A", "B", "main", 없음(필드 자체가 없음)
    h.docs.set("notif-A", { targetRole: "agent", isRead: false, createdAt: new Date("2026-10-24T10:00:00Z"), branchId: "A" });
    h.docs.set("notif-B", { targetRole: "agent", isRead: false, createdAt: new Date("2026-10-24T10:01:00Z"), branchId: "B" });
    h.docs.set("notif-main", { targetRole: "agent", isRead: false, createdAt: new Date("2026-10-24T10:02:00Z"), branchId: "main" });
    h.docs.set("notif-none", { targetRole: "agent", isRead: false, createdAt: new Date("2026-10-24T10:03:00Z") }); // branchId 없음
  });

  it("1. president·super_admin -> 4개 전부 조회", async () => {
    const presUser = { id: "u-pr", role: "president" } as any;
    const superUser = { id: "u-sa", role: "super_admin" } as any;

    const listPres = await listPartnerAppNotifications("agent" as any, presUser);
    expect(listPres.map((d: any) => d.id).sort()).toEqual(["notif-A", "notif-B", "notif-main", "notif-none"].sort());

    const listSuper = await listPartnerAppNotifications("agent" as any, superUser);
    expect(listSuper.map((d: any) => d.id).sort()).toEqual(["notif-A", "notif-B", "notif-main", "notif-none"].sort());
  });

  it("2. manager(A), branch_manager(A), agent(A) -> 'A' 1개만 조회", async () => {
    const mgrA = { id: "u-m", role: "manager", branchId: "A" } as any;
    const bmA = { id: "u-bm", role: "branch_manager", branchId: "A" } as any;
    const agA = { id: "u-ag", role: "agent", branchId: "A" } as any;

    const listMgr = await listPartnerAppNotifications("agent" as any, mgrA);
    expect(listMgr.map((d: any) => d.id)).toEqual(["notif-A"]);

    const listBm = await listPartnerAppNotifications("agent" as any, bmA);
    expect(listBm.map((d: any) => d.id)).toEqual(["notif-A"]);

    const listAg = await listPartnerAppNotifications("agent" as any, agA);
    expect(listAg.map((d: any) => d.id)).toEqual(["notif-A"]);
  });

  it("3. manager(main) -> 'main' 1개만 조회", async () => {
    const mgrMain = { id: "u-main", role: "manager", branchId: "main" } as any;
    const list = await listPartnerAppNotifications("agent" as any, mgrMain);
    expect(list.map((d: any) => d.id)).toEqual(["notif-main"]);
  });

  it("4. manager(branchId 없음·빈 문자열·공백) -> 빈 배열, 예외를 던지지 않는다", async () => {
    const mgrNo = { id: "u-no", role: "manager" } as any;
    const mgrEmpty = { id: "u-emp", role: "manager", branchId: "" } as any;
    const mgrSpace = { id: "u-sp", role: "manager", branchId: "   " } as any;

    await expect(listPartnerAppNotifications("agent" as any, mgrNo)).resolves.toEqual([]);
    await expect(listPartnerAppNotifications("agent" as any, mgrEmpty)).resolves.toEqual([]);
    await expect(listPartnerAppNotifications("agent" as any, mgrSpace)).resolves.toEqual([]);
  });

  it("5. 읽음 처리: manager A 가 B 문서 -> NOT_FOUND, update 0회 / A 문서 -> update 1회 / 없는 id -> NOT_FOUND, update 0회 / 필드 없는 문서 -> manager 는 NOT_FOUND·0회, president 는 1회", async () => {
    const mgrA = { id: "u-m", role: "manager", branchId: "A" } as any;
    const pres = { id: "u-p", role: "president" } as any;

    // manager A -> B 문서
    await expect(markPartnerAppNotificationRead("notif-B", mgrA)).rejects.toThrow("알림을 찾을 수 없습니다.");
    expect(h.updates.length).toBe(0);

    // manager A -> A 문서
    await expect(markPartnerAppNotificationRead("notif-A", mgrA)).resolves.not.toThrow();
    expect(h.updates.length).toBe(1);
    expect(h.updates[0]).toEqual({ id: "notif-A", data: { isRead: true } });
    h.updates.length = 0;

    // 없는 id -> NOT_FOUND
    await expect(markPartnerAppNotificationRead("notif-nonexistent", mgrA)).rejects.toThrow("알림을 찾을 수 없습니다.");
    expect(h.updates.length).toBe(0);

    // 필드 없는 문서 -> manager 는 NOT_FOUND, update 0회
    await expect(markPartnerAppNotificationRead("notif-none", mgrA)).rejects.toThrow("알림을 찾을 수 없습니다.");
    expect(h.updates.length).toBe(0);

    // 필드 없는 문서 -> president 는 1회 성공
    await expect(markPartnerAppNotificationRead("notif-none", pres)).resolves.not.toThrow();
    expect(h.updates.length).toBe(1);
    expect(h.updates[0]).toEqual({ id: "notif-none", data: { isRead: true } });
  });

  it("6. submitPartnerReview 가 만드는 알림 문서에 branchId 가 들어간다 (A -> 'A', null -> null)", async () => {
    partnerBranchMap.set("partner-1", "A");
    await submitPartnerReview("partner-1", {
      reviewerId: "rev-1",
      reviewNotes: "훌륭합니다",
      reviewStatus: "approved",
      trainingCompleted: true,
    });
    expect(h.creates.length).toBe(1);
    expect(h.creates[0].data.branchId).toBe("A");

    h.creates.length = 0;
    partnerBranchMap.set("partner-2", null);
    await submitPartnerReview("partner-2", {
      reviewerId: "rev-1",
      reviewNotes: "지점 없음 파트너",
      reviewStatus: "approved",
      trainingCompleted: true,
    });
    expect(h.creates.length).toBe(1);
    expect(h.creates[0].data.branchId).toBeNull();
  });
});
