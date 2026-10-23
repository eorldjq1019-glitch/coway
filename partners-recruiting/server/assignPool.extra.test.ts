import { describe, it, expect } from "vitest";
import { pickAssigneeIds } from "./db/assignPool.js";

describe("pickAssigneeIds (extra)", () => {
  const makeDoc = (
    id: string,
    role: string,
    branchId?: unknown,
    email?: unknown,
    openId?: unknown,
    systemAccount?: unknown,
    status?: unknown,
    assignPausedUntil?: unknown,
    assignPauseFrom?: unknown,
  ) => ({
    id,
    data: () => ({
      role,
      branchId,
      ...(email !== undefined ? { email } : {}),
      ...(openId !== undefined ? { openId } : {}),
      ...(systemAccount !== undefined ? { systemAccount } : {}),
      ...(status !== undefined ? { status } : {}),
      ...(assignPausedUntil !== undefined ? { assignPausedUntil } : {}),
      ...(assignPauseFrom !== undefined ? { assignPauseFrom } : {}),
    }),
  });

  it("case 18 (PRT1 ①): 휴가 제외(오늘까지 제외, 어제까지면 포함)", () => {
    const today = "2026-10-21";
    const docs = [
      makeDoc("user-vacation-today", "agent", "gangnam", "v1@coway.com", "openid-vacation-today", false, "active", "2026-10-21"),
      makeDoc("user-vacation-future", "agent", "gangnam", "v2@coway.com", "openid-vacation-future", false, "active", "2026-10-25"),
      makeDoc("user-vacation-past", "agent", "gangnam", "v3@coway.com", "openid-vacation-past", false, "active", "2026-10-20"),
      makeDoc("user-no-vacation", "agent", "gangnam", "v4@coway.com", "openid-no-vacation", false, "active", null),
    ];
    expect(pickAssigneeIds(docs, "gangnam", { todayKst: today })).toEqual([
      "openid-no-vacation",
      "openid-vacation-past",
    ]);
  });

  it("case 19 (PRT1 ②): 비활성(status !== active) 제외", () => {
    const docs = [
      makeDoc("user-active", "agent", "gangnam", "a1@coway.com", "openid-active", false, "active"),
      makeDoc("user-inactive", "agent", "gangnam", "i1@coway.com", "openid-inactive", false, "inactive"),
      makeDoc("user-suspended", "agent", "gangnam", "s1@coway.com", "openid-suspended", false, "suspended"),
      makeDoc("user-default-active", "agent", "gangnam", "d1@coway.com", "openid-default", false, undefined),
    ];
    expect(pickAssigneeIds(docs, "gangnam")).toEqual([
      "openid-active",
      "openid-default",
    ]);
  });

  it("case 20 (PRT1 ③): 출근자(onDutyIds) 우선", () => {
    const docs = [
      makeDoc("user-duty1", "agent", "gangnam", "d1@coway.com", "openid-duty1", false, "active"),
      makeDoc("user-duty2", "agent", "gangnam", "d2@coway.com", "openid-duty2", false, "active"),
      makeDoc("user-off", "agent", "gangnam", "off@coway.com", "openid-off", false, "active"),
    ];
    const onDutyIds = ["openid-duty1", "openid-duty2"];
    expect(pickAssigneeIds(docs, "gangnam", { onDutyIds })).toEqual([
      "openid-duty1",
      "openid-duty2",
    ]);
  });

  it("case 21 (PRT1 ④): 출근자 0명이면 남은 전체 활성 풀 반환", () => {
    const docs = [
      makeDoc("user-off1", "agent", "gangnam", "o1@coway.com", "openid-off1", false, "active"),
      makeDoc("user-off2", "agent", "gangnam", "o2@coway.com", "openid-off2", false, "active"),
    ];
    const onDutyIds: string[] = [];
    expect(pickAssigneeIds(docs, "gangnam", { onDutyIds })).toEqual([
      "openid-off1",
      "openid-off2",
    ]);
  });

  it("case 22 (PRT1 ⑤): 점검 계정(systemAccount 및 .local) 제외", () => {
    const docs = [
      makeDoc("user-normal", "agent", "gangnam", "normal@coway.com", "openid-normal", false, "active"),
      makeDoc("user-sys", "agent", "gangnam", "sys@coway.com", "openid-sys", true, "active"),
      makeDoc("user-local", "agent", "gangnam", "test@coway.local", "openid-local", false, "active"),
    ];
    expect(pickAssigneeIds(docs, "gangnam")).toEqual(["openid-normal"]);
  });

  it("case 23 (PL-LV1): 미래 휴가(from 내일) 직원은 오늘 배정됨 / 기간 중이면 제외 / 기존 데이터(from 없음, until 오늘) 제외", () => {
    const today = "2026-10-21";
    const docs = [
      makeDoc("user-future", "agent", "gangnam", "f@coway.com", "openid-future", false, "active", "2026-10-28", "2026-10-22"),
      makeDoc("user-during", "agent", "gangnam", "d@coway.com", "openid-during", false, "active", "2026-10-25", "2026-10-20"),
      makeDoc("user-legacy", "agent", "gangnam", "l@coway.com", "openid-legacy", false, "active", "2026-10-21"),
    ];
    expect(pickAssigneeIds(docs, "gangnam", { todayKst: today })).toEqual(["openid-future"]);
  });
});
