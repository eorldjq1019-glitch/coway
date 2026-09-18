import { describe, expect, it, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { getTestDb, callerAs, TEST_USERS } from "./integration.setup.js";

describe("leadTimeline.addActivity", () => {
  const db = getTestDb();
  const consultId = "lead-activity-test-consult";

  beforeEach(async () => {
    await db.collection("consultationRequests").doc(consultId).set({
      id: consultId,
      branchId: "gangnam",
      assigneeId: TEST_USERS.agent.openId,
      assignedToUserId: TEST_USERS.agent.openId,
      name: "활동테스트고객",
      phone: "01012345678",
      updatedAt: new Date("2026-09-01T00:00:00Z"),
    });
  });

  it("상담원 권한으로 타임라인 활동을 추가하고 activities 하위에 기록된다", async () => {
    const caller = callerAs(TEST_USERS.agent.openId);
    const res = await caller.leadTimeline.addActivity({
      consultationId: consultId,
      type: "note",
      note: "통화 상담 진행 완료",
    });
    expect(res.success).toBe(true);
    expect(res.activityId).toBeDefined();

    const actSnap = await db
      .collection("consultationRequests")
      .doc(consultId)
      .collection("activities")
      .doc(res.activityId)
      .get();
    expect(actSnap.exists).toBe(true);
    expect(actSnap.data()?.note).toBe("통화 상담 진행 완료");
  });

  it("승인 대기 계정으로 활동 추가 시 FORBIDDEN 거절된다", async () => {
    const caller = callerAs(TEST_USERS.pending.openId);
    await expect(
      caller.leadTimeline.addActivity({
        consultationId: consultId,
        type: "note",
        note: "미승인 시도",
      })
    ).rejects.toThrow(TRPCError);
  });
});

describe("leadTimeline.scheduleCallback", () => {
  const db = getTestDb();
  const consultId = "lead-callback-test-consult";

  beforeEach(async () => {
    await db.collection("consultationRequests").doc(consultId).set({
      id: consultId,
      branchId: "gangnam",
      assigneeId: TEST_USERS.agent.openId,
      assignedToUserId: TEST_USERS.agent.openId,
      name: "재통화고객",
      phone: "01012345678",
      leadStage: "new",
      updatedAt: new Date("2026-09-01T00:00:00Z"),
    });
  });

  it("상담원 권한으로 재통화 예약 시 상담 상태가 consulting으로 변경되고 일정이 등록된다", async () => {
    const caller = callerAs(TEST_USERS.agent.openId);
    const callbackAt = new Date(Date.now() + 86400000).toISOString();
    const res = await caller.leadTimeline.scheduleCallback({
      consultationId: consultId,
      callbackAt,
      note: "익일 오전 10시 재통화",
    });
    expect(res.success).toBe(true);

    const docSnap = await db.collection("consultationRequests").doc(consultId).get();
    expect(docSnap.data()?.leadStage).toBe("consulting");
    expect(docSnap.data()?.callbackAt).toBeDefined();
  });

  it("승인 대기 계정으로 재통화 예약 시 FORBIDDEN 거절되고 상담 문서가 변경되지 않는다", async () => {
    const beforeSnap = await db.collection("consultationRequests").doc(consultId).get();
    const beforeStage = beforeSnap.data()?.leadStage;

    const caller = callerAs(TEST_USERS.pending.openId);
    const callbackAt = new Date(Date.now() + 86400000).toISOString();
    await expect(
      caller.leadTimeline.scheduleCallback({
        consultationId: consultId,
        callbackAt,
        note: "권한 없음 시도",
      })
    ).rejects.toThrow(TRPCError);

    const afterSnap = await db.collection("consultationRequests").doc(consultId).get();
    expect(afterSnap.data()?.leadStage).toBe(beforeStage);
  });
});
