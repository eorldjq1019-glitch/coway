import { describe, it, expect } from "vitest";
import { pickAssigneeIds } from "./db/assignPool.js";
import { getRoundRobinAssignee } from "./db/core.js";

describe("pickAssigneeIds", () => {
  const makeDoc = (
    id: string,
    role: string,
    branchId?: unknown,
    email?: unknown,
    openId?: unknown,
    systemAccount?: unknown,
    status?: unknown,
    assignPausedUntil?: unknown,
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
    }),
  });

  it("case 1: branchId가 없거나 null이면 전체 id 정렬 반환", () => {
    const docs = [
      makeDoc("user-c", "agent", "gangnam"),
      makeDoc("user-a", "manager", "seocho"),
      makeDoc("user-b", "president", null),
    ];
    expect(pickAssigneeIds(docs)).toEqual(["user-a", "user-b", "user-c"]);
    expect(pickAssigneeIds(docs, null)).toEqual(["user-a", "user-b", "user-c"]);
    expect(pickAssigneeIds(docs, undefined)).toEqual(["user-a", "user-b", "user-c"]);
  });

  it("case 2: branchId가 'gangnam'이고 같은 지점 담당자가 2명이면 그 2명만 정렬 반환", () => {
    const docs = [
      makeDoc("user-z", "agent", "gangnam"),
      makeDoc("user-m", "manager", "seocho"),
      makeDoc("user-a", "agent", "gangnam"),
      makeDoc("user-p", "president", null),
    ];
    expect(pickAssigneeIds(docs, "gangnam")).toEqual(["user-a", "user-z"]);
  });

  it("case 3: branchId가 'busan'이고 같은 지점 없음, 본사 계정(president 1, super_admin 1)이 있으면 그 2명만 반환", () => {
    const docs = [
      makeDoc("user-agent", "agent", "gangnam"),
      makeDoc("user-pres", "president", null),
      makeDoc("user-super", "super_admin", "headquarters"),
      makeDoc("user-mgr", "manager", "seocho"),
    ];
    expect(pickAssigneeIds(docs, "busan")).toEqual(["user-pres", "user-super"]);
  });

  it("case 4: 같은 지점도 본사 계정도 없으면(agent/manager만, 타 지점) 전체 반환", () => {
    const docs = [
      makeDoc("user-b", "agent", "gangnam"),
      makeDoc("user-a", "manager", "seocho"),
    ];
    expect(pickAssigneeIds(docs, "busan")).toEqual(["user-a", "user-b"]);
  });

  it("case 5: data()가 undefined를 반환하거나 branchId가 빈 문자열/숫자인 문서는 지점 없음으로 취급", () => {
    const docs = [
      { id: "user-undef", data: () => undefined },
      makeDoc("user-empty", "agent", ""),
      makeDoc("user-num", "agent", 12345),
      makeDoc("user-valid", "agent", "gangnam"),
    ];
    expect(pickAssigneeIds(docs, "gangnam")).toEqual(["user-valid"]);
    expect(pickAssigneeIds(docs)).toEqual(["user-empty", "user-num", "user-undef", "user-valid"]);
  });

  it("case 6: 빈 배열이면 빈 배열 반환", () => {
    expect(pickAssigneeIds([])).toEqual([]);
    expect(pickAssigneeIds([], "gangnam")).toEqual([]);
  });

  it("case 7: 같은 지점에 resigned 같은 후보 외 역할이 섞여 있어도 이 함수는 역할을 거르지 않고 포함 (책임 범위 문서화)", () => {
    const docs = [
      makeDoc("user-resigned", "resigned", "gangnam"),
      makeDoc("user-active", "agent", "gangnam"),
      makeDoc("user-other", "agent", "seocho"),
    ];
    expect(pickAssigneeIds(docs, "gangnam")).toEqual(["user-active", "user-resigned"]);
  });

  it("순환 인덱스 연동: getRoundRobinAssignee와 연계하여 staffIds[activeLeadCount % n] 정상 반환", () => {
    const docs = [
      makeDoc("staff-3", "agent", "gangnam"),
      makeDoc("staff-1", "agent", "gangnam"),
      makeDoc("staff-other", "agent", "seocho"),
    ];
    const candidateIds = pickAssigneeIds(docs, "gangnam");
    const assignee = getRoundRobinAssignee(candidateIds, 3);
    expect(assignee).toBe("staff-3");
  });

  it("case 8 (PH24 ⒜): 테스트 계정(qa@x.local) president와 실계정 president가 섞여 있을 때 branchId 없음 → 실계정 id만 반환", () => {
    const docs = [
      makeDoc("user-qa-pres", "president", null, "qa@x.local"),
      makeDoc("user-real-pres", "president", null, "president@coway.com"),
    ];
    expect(pickAssigneeIds(docs)).toEqual(["user-real-pres"]);
  });

  it("case 9 (PH24 ⒝): branchId가 'gangnam'이고 같은 지점에 테스트 계정만 있고 본사 계정(실계정 president) 존재 → 실계정만 반환", () => {
    const docs = [
      makeDoc("user-test-agent", "agent", "gangnam", "agent-qa@coway-2026.local"),
      makeDoc("user-real-pres", "president", null, "president@coway.com"),
    ];
    expect(pickAssigneeIds(docs, "gangnam")).toEqual(["user-real-pres"]);
  });

  it("case 10 (PH24 ⒞): 전부 테스트 계정이면 빈 배열 반환", () => {
    const docs = [
      makeDoc("user-qa1", "agent", "gangnam", "qa1@test.local"),
      makeDoc("user-qa2", "president", null, "qa2@test.local"),
    ];
    expect(pickAssigneeIds(docs)).toEqual([]);
    expect(pickAssigneeIds(docs, "gangnam")).toEqual([]);
  });

  it("case 11 (PH24 ⒟): 이메일 필드가 없는 문서는 테스트 계정이 아님(제외되지 않음)", () => {
    const docs = [
      makeDoc("user-no-email", "agent", "gangnam"),
      makeDoc("user-qa", "agent", "gangnam", "qa@x.local"),
    ];
    expect(pickAssigneeIds(docs, "gangnam")).toEqual(["user-no-email"]);
  });

  it("case 12 (PH27a ①): data() 에 openId 가 있는 문서들은 반환 id 가 문서 id 가 아니라 openId(정렬됨)", () => {
    const docs = [
      makeDoc("doc-1", "agent", "gangnam", "agent1@coway.com", "openid-charlie"),
      makeDoc("doc-2", "agent", "gangnam", "agent2@coway.com", "openid-alice"),
      makeDoc("doc-3", "agent", "gangnam", "agent3@coway.com", "openid-bob"),
    ];
    expect(pickAssigneeIds(docs)).toEqual(["openid-alice", "openid-bob", "openid-charlie"]);
  });

  it("case 13 (PH27a ②): openId 가 없거나 빈 문자열·숫자인 문서는 문서 id 폴백", () => {
    const docs = [
      makeDoc("doc-no-openid", "agent", "gangnam", "agent1@coway.com"),
      makeDoc("doc-empty-openid", "agent", "gangnam", "agent2@coway.com", ""),
      makeDoc("doc-num-openid", "agent", "gangnam", "agent3@coway.com", 12345),
      makeDoc("doc-valid-openid", "agent", "gangnam", "agent4@coway.com", "openid-valid"),
    ];
    expect(pickAssigneeIds(docs)).toEqual(["doc-empty-openid", "doc-no-openid", "doc-num-openid", "openid-valid"]);
  });

  it("case 14 (PH27a ③): 지점 우선·본사 폴백·테스트 계정 제외가 openId 기준에서도 그대로 동작", () => {
    const docs = [
      makeDoc("doc-gn-1", "agent", "gangnam", "gn1@coway.com", "openid-gn-beta"),
      makeDoc("doc-gn-2", "agent", "gangnam", "gn2@coway.com", "openid-gn-alpha"),
      makeDoc("doc-sc-1", "agent", "seocho", "sc1@coway.com", "openid-sc-1"),
      makeDoc("doc-qa-gn", "agent", "gangnam", "qa@gangnam.local", "openid-qa-gn"),
      makeDoc("doc-hq", "president", null, "pres@coway.com", "openid-pres"),
    ];
    expect(pickAssigneeIds(docs, "gangnam")).toEqual(["openid-gn-alpha", "openid-gn-beta"]);
    expect(pickAssigneeIds(docs, "busan")).toEqual(["openid-pres"]);
  });

  it("case 15 (ASG1 ①): 시스템 계정만 있는 지점은 제외되고 본사 폴백", () => {
    const docs = [
      makeDoc("user-sys-agent", "agent", "gangnam", "sys-agent@coway.com", "openid-sys-agent", true),
      makeDoc("user-real-pres", "president", null, "pres@coway.com", "openid-real-pres"),
    ];
    expect(pickAssigneeIds(docs, "gangnam")).toEqual(["openid-real-pres"]);
  });

  it("case 16 (ASG1 ②): 시스템 계정 president는 본사 후보에서도 제외", () => {
    const docs = [
      makeDoc("user-sys-pres", "president", null, "sys-pres@coway.com", "openid-sys-pres", true),
      makeDoc("user-real-super", "super_admin", "headquarters", "super@coway.com", "openid-real-super"),
      makeDoc("user-real-agent", "agent", "gangnam", "agent@coway.com", "openid-real-agent"),
    ];
    expect(pickAssigneeIds(docs, "busan")).toEqual(["openid-real-super"]);

    const docsOnlySysHq = [
      makeDoc("user-sys-pres", "president", null, "sys-pres@coway.com", "openid-sys-pres", true),
      makeDoc("user-real-agent", "agent", "gangnam", "agent@coway.com", "openid-real-agent"),
    ];
    expect(pickAssigneeIds(docsOnlySysHq, "busan")).toEqual(["openid-real-agent"]);
  });

  it("case 17 (ASG1 ③): 전부 시스템 계정이면 빈 배열 반환", () => {
    const docs = [
      makeDoc("user-sys1", "agent", "gangnam", "sys1@coway.com", "openid-sys1", true),
      makeDoc("user-sys2", "president", null, "sys2@coway.com", "openid-sys2", true),
    ];
    expect(pickAssigneeIds(docs)).toEqual([]);
    expect(pickAssigneeIds(docs, "gangnam")).toEqual([]);
    expect(pickAssigneeIds(docs, "busan")).toEqual([]);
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
});
