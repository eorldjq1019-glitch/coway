import { describe, it, expect, vi, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { getCommissionTiers, CommissionNotConfiguredError, notifyCommissionUnsetOncePerDay } from "./db/partnerSettings.js";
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
});
