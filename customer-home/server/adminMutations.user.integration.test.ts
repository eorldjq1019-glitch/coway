import { describe, expect, it, beforeEach } from "vitest";
import { TRPCError } from "@trpc/server";
import { getTestDb, callerAs, TEST_USERS } from "./integration.setup.js";

describe("admin.updateUserRole", () => {
  const db = getTestDb();
  const targetOpenId = "target-update-role-user";

  beforeEach(async () => {
    await db.collection("users").doc("doc-target-role").set({
      id: "doc-target-role",
      openId: targetOpenId,
      name: "테스트대상",
      role: "agent",
      branchId: "gangnam",
      updatedAt: new Date("2026-09-01T00:00:00Z"),
    });
  });

  it("사장님 권한으로 사용자 역할을 정상 변경하고 Firestore에 반영된다", async () => {
    const caller = callerAs(TEST_USERS.president.openId);
    const res = await caller.admin.updateUserRole({ openId: targetOpenId, role: "manager" });
    expect(res.success).toBe(true);

    const docSnap = await db.collection("users").doc("doc-target-role").get();
    expect(docSnap.exists).toBe(true);
    expect(docSnap.data()?.role).toBe("manager");
  });

  it("상담원 권한으로 변경 시 FORBIDDEN 거절되고 Firestore 부수효과가 없다", async () => {
    const beforeSnap = await db.collection("users").doc("doc-target-role").get();
    const beforeRole = beforeSnap.data()?.role;

    const caller = callerAs(TEST_USERS.agent.openId);
    await expect(
      caller.admin.updateUserRole({ openId: targetOpenId, role: "president" })
    ).rejects.toThrow(TRPCError);

    const afterSnap = await db.collection("users").doc("doc-target-role").get();
    expect(afterSnap.data()?.role).toBe(beforeRole);
  });
});

describe("admin.approveUser", () => {
  const db = getTestDb();
  const targetOpenId = "target-approve-user";

  beforeEach(async () => {
    await db.collection("users").doc("doc-target-approve").set({
      id: "doc-target-approve",
      openId: targetOpenId,
      name: "승인대기자",
      role: "pending",
      branchId: "gangnam",
      updatedAt: new Date("2026-09-01T00:00:00Z"),
    });
  });

  it("사장님 권한으로 사용자를 agent로 승인하고 Firestore 역할이 갱신된다", async () => {
    const caller = callerAs(TEST_USERS.president.openId);
    const res = await caller.admin.approveUser({ openId: targetOpenId, role: "agent" });
    expect(res.success).toBe(true);

    const docSnap = await db.collection("users").doc("doc-target-approve").get();
    expect(docSnap.exists).toBe(true);
    expect(docSnap.data()?.role).toBe("agent");
  });

  it("상담원 권한으로 승인 시도 시 FORBIDDEN 거절되고 승인되지 않는다", async () => {
    const beforeSnap = await db.collection("users").doc("doc-target-approve").get();
    const beforeRole = beforeSnap.data()?.role;

    const caller = callerAs(TEST_USERS.agent.openId);
    await expect(
      caller.admin.approveUser({ openId: targetOpenId, role: "agent" })
    ).rejects.toThrow(TRPCError);

    const afterSnap = await db.collection("users").doc("doc-target-approve").get();
    expect(afterSnap.data()?.role).toBe(beforeRole);
  });
});

describe("admin.forceLogout", () => {
  const db = getTestDb();
  const targetOpenId = "target-force-logout-user";

  beforeEach(async () => {
    await db.collection("users").doc("doc-target-logout").set({
      id: "doc-target-logout",
      openId: targetOpenId,
      name: "로그아웃대상",
      role: "agent",
      branchId: "gangnam",
      sessionVersion: 1,
      updatedAt: new Date("2026-09-01T00:00:00Z"),
    });
  });

  it("사장님 권한으로 강제 로그아웃 시 sessionVersion이 1 증가한다", async () => {
    const caller = callerAs(TEST_USERS.president.openId);
    const res = await caller.admin.forceLogout({ userId: targetOpenId });
    expect(res.sessionVersion).toBe(2);

    const docSnap = await db.collection("users").doc("doc-target-logout").get();
    expect(docSnap.data()?.sessionVersion).toBe(2);
  });

  it("상담원 권한으로 호출 시 FORBIDDEN 거절되고 sessionVersion이 변경되지 않는다", async () => {
    const caller = callerAs(TEST_USERS.agent.openId);
    await expect(
      caller.admin.forceLogout({ userId: targetOpenId })
    ).rejects.toThrow(TRPCError);

    const docSnap = await db.collection("users").doc("doc-target-logout").get();
    expect(docSnap.data()?.sessionVersion).toBe(1);
  });
});

describe("auth.logout", () => {
  const db = getTestDb();
  const testOpenId = "user-auth-logout-test";

  beforeEach(async () => {
    await db.collection("users").doc("doc-auth-logout").set({
      id: "doc-auth-logout",
      openId: testOpenId,
      name: "로그아웃본인",
      role: "agent",
      branchId: "gangnam",
      sessionVersion: 1,
      updatedAt: new Date("2026-09-01T00:00:00Z"),
    });
  });

  it("인증된 사용자가 logout 호출 시 sessionVersion이 증가하고 성공 반환된다", async () => {
    const caller = callerAs(testOpenId);
    const res = await caller.auth.logout();
    expect(res.success).toBe(true);

    const docSnap = await db.collection("users").doc("doc-auth-logout").get();
    expect(docSnap.data()?.sessionVersion).toBe(2);
  });

  it("인증되지 않은 요청 시 UNAUTHORIZED 거절되고 sessionVersion 부수효과가 없다", async () => {
    const caller = callerAs();
    await expect(caller.auth.logout()).rejects.toThrow(TRPCError);

    const docSnap = await db.collection("users").doc("doc-auth-logout").get();
    expect(docSnap.data()?.sessionVersion).toBe(1);
  });
});
