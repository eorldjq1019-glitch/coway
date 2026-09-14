import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { getCommissionTiers, getCommissionTable, CommissionNotConfiguredError, notifyCommissionUnsetOncePerDay } from "./db/partnerSettings.js";
import { OPERATOR_NOTIFICATIONS } from "../shared/collections.js";
import { appRouter } from "./routers.js";
import * as firebaseToken from "./firebaseToken";
import * as adminDb from "./db/admin";

const notifStore: Record<string, any> = {};
let mockSiteSettingsValue: string | null = null;

vi.mock("./firebaseToken", () => ({
  verifyFirebaseIdToken: vi.fn(),
}));

vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: vi.fn((colName: string) => {
      if (colName === "siteSettings") {
        return {
          doc: vi.fn((key: string) => ({
            get: vi.fn(async () => ({
              exists: mockSiteSettingsValue !== null,
              data: () => ({ settingValue: mockSiteSettingsValue ?? "" }),
            })),
          })),
          where: vi.fn(() => ({
            limit: vi.fn(() => ({
              get: vi.fn(async () => ({ docs: [] })),
            })),
          })),
        };
      }
      if (colName === OPERATOR_NOTIFICATIONS) {
        return {
          doc: vi.fn((id: string) => ({
            get: vi.fn(async () => ({
              exists: Boolean(notifStore[id]),
              data: () => notifStore[id],
            })),
            set: vi.fn(async (data: any) => {
              notifStore[id] = data;
            }),
          })),
        };
      }
      if (colName === "partnerSettlements") {
        const dummyDoc = {
          id: "ps-1",
          data: () => ({
            yearMonth: "2026-09",
            partnerId: "p-1",
            code: "P1",
            grossAmount: 100000,
            netPayout: 96700,
            snapshot: {
              partnerId: "p-1",
              code: "P1",
              grossAmount: 100000,
              netPayout: 96700,
            },
          }),
        };
        const query: any = {
          where: vi.fn(() => query),
          orderBy: vi.fn(() => query),
          startAfter: vi.fn(() => query),
          limit: vi.fn(() => query),
          get: vi.fn(async () => ({ empty: false, docs: [dummyDoc] })),
        };
        return query;
      }
      return {
        doc: vi.fn(() => ({ get: vi.fn(async () => ({ exists: false })), set: vi.fn() })),
        where: vi.fn(() => ({ get: vi.fn(async () => ({ docs: [] })), limit: vi.fn(() => ({ get: vi.fn(async () => ({ docs: [] })) })) })),
      };
    }),
  },
}));

describe("X1 / §17-B 4: 수수료 CMS 미설정 시 getCommissionTiers throw 및 정산 503 차단", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    for (const key of Object.keys(notifStore)) delete notifStore[key];
    mockSiteSettingsValue = null;
  });

  it("1. CMS에 commission_tiers가 설정되지 않았을 때 getCommissionTiers는 throw하고 1일 1회 알림을 등록한다", async () => {
    mockSiteSettingsValue = null;

    await expect(getCommissionTiers()).rejects.toThrow(CommissionNotConfiguredError);

    const keys = Object.keys(notifStore);
    expect(keys.length).toBe(1);
    expect(keys[0]).toMatch(/^commission_tiers_missing_\d{4}-\d{2}-\d{2}$/);
    expect(notifStore[keys[0]].title).toContain("수수료 정책 미설정");
    expect(notifStore[keys[0]].targetRoles).toContain("president");

    const secondCall = await notifyCommissionUnsetOncePerDay();
    expect(secondCall).toBe(false);
    expect(Object.keys(notifStore).length).toBe(1);
  });

  it("2. 수수료 CMS 미설정 상태에서 exportSettlementCsv 호출 시 SERVICE_UNAVAILABLE (503)을 던진다", async () => {
    mockSiteSettingsValue = null;

    vi.mocked(firebaseToken.verifyFirebaseIdToken).mockResolvedValue({
      user_id: "pres-1",
      email: "president@coway.test",
    } as any);

    vi.spyOn(adminDb, "getUserByOpenId").mockResolvedValue({
      id: "pres-1",
      openId: "pres-1",
      email: "president@coway.test",
      role: "president",
      createdAt: new Date(),
      updatedAt: new Date(),
      lastSignedIn: new Date(),
    } as any);

    const caller = appRouter.createCaller({
      user: {
        id: "pres-1",
        openId: "pres-1",
        email: "president@coway.test",
        role: "president",
      } as any,
      req: { headers: { authorization: "Bearer pres-token" }, ip: "127.0.0.1" } as any,
      res: {} as any,
    });

    try {
      await caller.partnerAdmin.exportSettlementCsv({ year: 2026, month: 9 });
      expect.unreachable("Should have thrown TRPCError 503");
    } catch (err: any) {
      expect(err).toBeInstanceOf(TRPCError);
      expect(err.code).toBe("SERVICE_UNAVAILABLE");
      expect(err.message).toContain("수수료 CMS 미설정");
    }
  });

  it("3. getCommissionTable: 레거시 표 정상 반환, modern contract-only 및 빈 표 SERVICE_UNAVAILABLE", async () => {
    // 1) 레거시 표: [{ name: "Standard", rate: 0.1, minLeads: 0, perUnitKrw: 180000 }] -> 정상(contract+referral 2행 이상)
    mockSiteSettingsValue = JSON.stringify([{ name: "Standard", rate: 0.1, minLeads: 0, perUnitKrw: 180000 }]);
    const legacyTable = await getCommissionTable();
    expect(legacyTable.length).toBeGreaterThanOrEqual(2);
    expect(legacyTable.some((r) => r.track === "contract")).toBe(true);
    expect(legacyTable.some((r) => r.track === "referral")).toBe(true);

    // 2) modern contract-only: [{ track: "contract", minCount: 0, perUnitKrw: 180000, label: "T1" }] -> SERVICE_UNAVAILABLE
    mockSiteSettingsValue = JSON.stringify([{ track: "contract", minCount: 0, perUnitKrw: 180000, label: "T1" }]);
    await expect(getCommissionTable()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });

    // 3) 빈 표: [] -> SERVICE_UNAVAILABLE
    mockSiteSettingsValue = JSON.stringify([]);
    await expect(getCommissionTable()).rejects.toMatchObject({ code: "SERVICE_UNAVAILABLE" });
  });
});

