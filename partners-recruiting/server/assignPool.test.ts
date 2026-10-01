import { describe, it, expect } from "vitest";
import { pickAssigneeIds } from "./db/assignPool.js";
import { getRoundRobinAssignee } from "./db/core.js";

describe("pickAssigneeIds", () => {
  const makeDoc = (id: string, role: string, branchId?: unknown) => ({
    id,
    data: () => ({ role, branchId }),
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
});
