import { describe, expect, it, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { getTestDb, callerAs, TEST_USERS } from "./integration.setup.js";

describe("partnerSettlement.updateTiers", () => {
  const db = getTestDb();

  it("사장님 권한으로 수수료 등급을 정상 갱신하고 siteSettings에 저장된다", async () => {
    const caller = callerAs(TEST_USERS.president.openId);
    const tiers = [{ name: "Gold", rate: 0.15, minLeads: 10, perUnitKrw: 80000 }];
    const res = await caller.partnerSettlement.updateTiers(tiers);
    expect(res.success).toBe(true);

    const docSnap = await db.collection("siteSettings").doc("commission_tiers").get();
    expect(docSnap.exists).toBe(true);
    expect(docSnap.data()?.settingValue).toContain("Gold");
  });

  it("상담원 권한으로 수수료 등급 갱신 시도 시 FORBIDDEN 거절된다", async () => {
    const caller = callerAs(TEST_USERS.agent.openId);
    await expect(
      caller.partnerSettlement.updateTiers([{ name: "Silver", rate: 0.1, minLeads: 5, perUnitKrw: 50000 }])
    ).rejects.toThrow(TRPCError);
  });
});

describe("partnerSettlement.confirmHq", () => {
  const db = getTestDb();
  const ym = "2026-08";

  beforeEach(async () => {
    await db.collection("settlements").doc(ym).set({
      yearMonth: ym,
      status: "closed",
      grossAmount: 100000,
      updatedAt: new Date("2026-09-01T00:00:00Z"),
    });
    await db.collection("hqReconciliations").doc(ym).set({
      yearMonth: ym,
      ranAt: new Date("2026-09-01T00:00:00Z"),
      actorId: TEST_USERS.president.openId,
      hqRowCount: 1,
      matchedCount: 1,
      onlyHqCount: 0,
      onlyOursCount: 0,
      unmappedCount: 0,
    });
  });

  it("사장님 권한으로 마감된 월 정산을 본사 확정하고 status가 confirmed로 변경된다", async () => {
    const caller = callerAs(TEST_USERS.president.openId);
    const res = await caller.partnerSettlement.confirmHq({ yearMonth: ym, idempotencyKey: "integ-confirm-hq-1" });
    expect(res.success).toBe(true);

    const docSnap = await db.collection("settlements").doc(ym).get();
    expect(docSnap.data()?.status).toBe("confirmed");
  });

  it("상담원 권한으로 호출 시 FORBIDDEN 거절되고 정산 상태가 closed로 유지된다", async () => {
    const caller = callerAs(TEST_USERS.agent.openId);
    await expect(
      caller.partnerSettlement.confirmHq({ yearMonth: ym, idempotencyKey: "integ-confirm-hq-2" })
    ).rejects.toThrow(TRPCError);

    const docSnap = await db.collection("settlements").doc(ym).get();
    expect(docSnap.data()?.status).toBe("closed");
  });
});

describe("pricingRules.specialCodes.update", () => {
  const db = getTestDb();
  const code = "INTEG_SPECIAL_CODE";

  beforeEach(async () => {
    await db.collection("special_codes").doc(code).set({
      code,
      label: "초기라벨",
      channel: "special",
      validFrom: "2026-01-01",
      validTo: "2026-12-31",
      active: true,
      updatedAt: new Date("2026-09-01T00:00:00Z"),
    });
  });

  it("사장님 권한으로 특판 코드를 갱신하고 special_codes 컬렉션에 반영된다", async () => {
    const caller = callerAs(TEST_USERS.president.openId);
    const res = await caller.pricingRules.specialCodes.update({
      code,
      label: "수정된라벨",
      channel: "special",
      validFrom: "2026-01-01",
      validTo: "2026-12-31",
      active: false,
    });
    expect(res.success).toBe(true);

    const docSnap = await db.collection("special_codes").doc(code).get();
    expect(docSnap.data()?.label).toBe("수정된라벨");
    expect(docSnap.data()?.active).toBe(false);
  });

  it("상담원 권한으로 수정 시도 시 FORBIDDEN 거절되고 문서가 변경되지 않는다", async () => {
    const caller = callerAs(TEST_USERS.agent.openId);
    await expect(
      caller.pricingRules.specialCodes.update({
        code,
        label: "미승인수정",
        channel: "special",
        validFrom: "2026-01-01",
        validTo: "2026-12-31",
        active: false,
      })
    ).rejects.toThrow(TRPCError);

    const docSnap = await db.collection("special_codes").doc(code).get();
    expect(docSnap.data()?.label).toBe("초기라벨");
  });
});

describe("products.reorder", () => {
  const db = getTestDb();

  beforeEach(async () => {
    await db.collection("products").doc("p-reorder-1").set({ id: "p-reorder-1", sortOrder: 1, name: "P1" });
    await db.collection("products").doc("p-reorder-2").set({ id: "p-reorder-2", sortOrder: 2, name: "P2" });
  });

  it("팀장 이상 권한으로 제품 순서를 재정렬하고 products 컬렉션에 반영된다", async () => {
    const caller = callerAs(TEST_USERS.manager.openId);
    const res = await caller.products.reorder({
      items: [{ id: "p-reorder-1", sortOrder: 50 }, { id: "p-reorder-2", sortOrder: 60 }],
    });
    expect(res.success).toBe(true);

    const snap1 = await db.collection("products").doc("p-reorder-1").get();
    const snap2 = await db.collection("products").doc("p-reorder-2").get();
    expect(snap1.data()?.sortOrder).toBe(50);
    expect(snap2.data()?.sortOrder).toBe(60);
  });

  it("승인 대기 계정으로 재정렬 시도 시 FORBIDDEN 거절된다", async () => {
    const caller = callerAs(TEST_USERS.pending.openId);
    await expect(
      caller.products.reorder({
        items: [{ id: "p-reorder-1", sortOrder: 99 }, { id: "p-reorder-2", sortOrder: 100 }],
      })
    ).rejects.toThrow(TRPCError);
  });
});

describe("system.notifyOwner", () => {
  const db = getTestDb();

  it("관리자 권한으로 시스템 알림 호출 시 URL 미설정 시 실패를 반환하고 컬렉션 부수효과가 없다", async () => {
    const caller = callerAs(TEST_USERS.manager.openId);
    const beforeSnap = await db.collection("notifications").get();
    await expect(
      caller.system.notifyOwner({
        title: "통합테스트 알림",
        content: "테스트 내용입니다.",
      })
    ).resolves.toEqual({ success: false });

    const afterSnap = await db.collection("notifications").get();
    expect(afterSnap.size).toBe(beforeSnap.size);
  });

  it("승인 대기 계정으로 알림 전송 시도 시 FORBIDDEN 거절된다", async () => {
    const caller = callerAs(TEST_USERS.pending.openId);
    await expect(
      caller.system.notifyOwner({
        title: "권한 없음 알림",
        content: "권한 없음 내용",
      })
    ).rejects.toThrow(TRPCError);
  });
});
