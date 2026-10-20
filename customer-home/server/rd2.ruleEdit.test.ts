import { describe, it, expect, vi, beforeEach } from "vitest";

const mockPromoDoc: Record<string, any> = {
  id: "promo-1",
  name: "기존 프로모션",
  description: "기존 설명",
  status: "active",
  priority: 100,
  conditionsJson: { minProductCount: 2, productIds: ["prod-a"] },
  benefitJson: { message: "기존 혜택" },
  createdBy: "admin",
};

const mockCompatDoc: Record<string, any> = {
  id: "compat-1",
  name: "기존 결합",
  description: null,
  ruleType: "recommended",
  productIds: ["prod-1", "prod-2"],
  message: "기존 메시지",
  active: 1,
  createdBy: "admin",
};

let storePromo: Record<string, any> | null = null;
let storeCompat: Record<string, any> | null = null;

const mockAudit = vi.fn(async (..._a: any[]) => undefined);
const mockInvalidate = vi.fn(async (..._a: any[]) => undefined);

// Mock firestore for businessRulesEdit.ts
vi.mock("./_core/firestore.js", () => ({
  firestore: {
    collection: (col: string) => ({
      doc: (id: string) => ({
        get: async () => {
          if (col === "promotionRules") {
            const exists = storePromo && storePromo.id === id;
            return {
              exists: !!exists,
              id,
              data: () => (exists ? { ...storePromo } : undefined),
            };
          }
          if (col === "productCompatibilityRules") {
            const exists = storeCompat && storeCompat.id === id;
            return {
              exists: !!exists,
              id,
              data: () => (exists ? { ...storeCompat } : undefined),
            };
          }
          return { exists: false, id, data: () => undefined };
        },
        update: async (patch: any) => {
          if (col === "promotionRules" && storePromo && storePromo.id === id) {
            Object.assign(storePromo, patch);
            return;
          }
          if (col === "productCompatibilityRules" && storeCompat && storeCompat.id === id) {
            Object.assign(storeCompat, patch);
            return;
          }
          throw new Error("NOT_FOUND");
        },
        delete: async () => {
          if (col === "promotionRules" && storePromo && storePromo.id === id) {
            storePromo = null;
            return;
          }
          if (col === "productCompatibilityRules" && storeCompat && storeCompat.id === id) {
            storeCompat = null;
            return;
          }
          throw new Error("NOT_FOUND");
        },
      }),
    }),
  },
}));

vi.mock("./db/publicReadCache.js", async (orig) => ({
  ...(await orig<any>()),
  invalidatePublicRead: (...a: any[]) => mockInvalidate(...a),
  cachedPublicRead: vi.fn(),
}));

vi.mock("./db.js", async (orig) => ({
  ...(await orig<any>()),
  createAuditLog: (...a: any[]) => mockAudit(...a),
}));

import { growthRulesRouter } from "./routers/growthRules.js";

const callerAs = (role: string) =>
  growthRulesRouter.createCaller({ user: { openId: `user-${role}`, role } } as any);

describe("rd2.ruleEdit.test.ts — 프로모션 & 결합추천 수정/삭제", () => {
  beforeEach(() => {
    storePromo = { ...mockPromoDoc };
    storeCompat = { ...mockCompatDoc };
    mockAudit.mockClear();
    mockInvalidate.mockClear();
  });

  describe("1. 프로모션 규칙 수정 (updatePromotionRule)", () => {
    it("필드 반영 · 감사 1회 · 캐시 무효화 1회", async () => {
      const manager = callerAs("manager");
      await manager.updatePromotionRule({
        id: "promo-1",
        name: "수정된 프로모션",
        benefitMessage: "수정된 혜택 안내",
        minProductCount: 3,
        productIds: ["prod-a", "prod-b"],
      });

      expect(storePromo?.name).toBe("수정된 프로모션");
      expect(storePromo?.benefitJson?.message).toBe("수정된 혜택 안내");
      expect(storePromo?.conditionsJson?.minProductCount).toBe(3);
      expect(storePromo?.conditionsJson?.productIds).toEqual(["prod-a", "prod-b"]);
      expect(mockAudit).toHaveBeenCalledTimes(1);
      expect(mockAudit.mock.calls[0][0].action).toBe("growth.promotion_update");
      expect(mockInvalidate).toHaveBeenCalledTimes(1);
      expect(mockInvalidate).toHaveBeenCalledWith("growth");
    });

    it("없는 id 수정 시 NOT_FOUND 반환", async () => {
      const manager = callerAs("manager");
      await expect(
        manager.updatePromotionRule({ id: "no-exist", name: "새 이름" })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("2. 프로모션 규칙 삭제 (deletePromotionRule)", () => {
    it("manager(팀장) 삭제 시도 시 FORBIDDEN 반환 및 삭제 안 됨", async () => {
      const manager = callerAs("manager");
      await expect(manager.deletePromotionRule({ id: "promo-1" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      expect(storePromo).not.toBeNull();
      expect(mockAudit).not.toHaveBeenCalled();
    });

    it("president(대표) 삭제 시 실제 삭제 · 감사 1회 · 캐시 무효화 1회", async () => {
      const pres = callerAs("president");
      await pres.deletePromotionRule({ id: "promo-1" });

      expect(storePromo).toBeNull();
      expect(mockAudit).toHaveBeenCalledTimes(1);
      expect(mockAudit.mock.calls[0][0].action).toBe("growth.promotion_delete");
      expect(mockInvalidate).toHaveBeenCalledWith("growth");
    });

    it("없는 id 삭제 시 NOT_FOUND 반환", async () => {
      const pres = callerAs("president");
      await expect(pres.deletePromotionRule({ id: "no-exist" })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });
  });

  describe("3. 결합 추천 규칙 수정 (updateCompatibilityRule)", () => {
    it("필드 반영 · 감사 1회 · 캐시 무효화 1회", async () => {
      const manager = callerAs("manager");
      await manager.updateCompatibilityRule({
        id: "compat-1",
        name: "수정된 결합 룰",
        message: "수정된 안내문",
        productIds: ["prod-x", "prod-y"],
      });

      expect(storeCompat?.name).toBe("수정된 결합 룰");
      expect(storeCompat?.message).toBe("수정된 안내문");
      expect(storeCompat?.productIds).toEqual(["prod-x", "prod-y"]);
      expect(mockAudit).toHaveBeenCalledTimes(1);
      expect(mockAudit.mock.calls[0][0].action).toBe("growth.compat_update");
      expect(mockInvalidate).toHaveBeenCalledWith("growth");
    });

    it("없는 id 수정 시 NOT_FOUND 반환", async () => {
      const manager = callerAs("manager");
      await expect(
        manager.updateCompatibilityRule({ id: "no-exist", name: "새 결합" })
      ).rejects.toMatchObject({ code: "NOT_FOUND" });
    });
  });

  describe("4. 결합 추천 규칙 삭제 (deleteCompatibilityRule)", () => {
    it("manager(팀장) 삭제 시도 시 FORBIDDEN 반환", async () => {
      const manager = callerAs("manager");
      await expect(manager.deleteCompatibilityRule({ id: "compat-1" })).rejects.toMatchObject({
        code: "FORBIDDEN",
      });
      expect(storeCompat).not.toBeNull();
    });

    it("president(대표) 삭제 시 실제 삭제 · 감사 1회 · 캐시 무효화 1회", async () => {
      const pres = callerAs("president");
      await pres.deleteCompatibilityRule({ id: "compat-1" });

      expect(storeCompat).toBeNull();
      expect(mockAudit).toHaveBeenCalledTimes(1);
      expect(mockAudit.mock.calls[0][0].action).toBe("growth.compat_delete");
      expect(mockInvalidate).toHaveBeenCalledWith("growth");
    });

    it("없는 id 삭제 시 NOT_FOUND 반환", async () => {
      const pres = callerAs("president");
      await expect(pres.deleteCompatibilityRule({ id: "no-exist" })).rejects.toMatchObject({
        code: "NOT_FOUND",
      });
    });
  });
});
