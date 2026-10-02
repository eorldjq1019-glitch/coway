import { describe, expect, it } from "vitest";
import { planAssigneeBackfill, type BackfillUserInput } from "./db/assigneeBackfillPlan.js";

describe("planAssigneeBackfill 검증", () => {
  const users: BackfillUserInput[] = [
    { id: "u-doc-1", openId: "openid-1" },
    { id: "u-doc-2", openId: "openid-2" },
    { id: "u-doc-same", openId: "u-doc-same" },
    { id: "u-doc-noopen", openId: null },
    { id: "u-doc-emptyopen", openId: "" },
    { id: "conflict-id-1", openId: "conflict-val" },
    { id: "conflict-val", openId: "other-openid" },
  ];

  it("문서 id와 일치하고 openId가 다르면 convert(to = openId)를 반환한다", () => {
    const res = planAssigneeBackfill([{ id: "lead-1", assignedToUserId: "u-doc-1" }], users);
    expect(res).toEqual([{ leadId: "lead-1", action: "convert", to: "openid-1" }]);
  });

  it("이미 openId로 저장되어 있으면 already_openid로 skip한다", () => {
    const res = planAssigneeBackfill([{ id: "lead-2", assignedToUserId: "openid-2" }], users);
    expect(res).toEqual([{ leadId: "lead-2", action: "skip", reason: "already_openid" }]);
  });

  it("미배정(null, undefined, 빈 문자열, 숫자 등)은 unassigned로 skip한다", () => {
    const res = planAssigneeBackfill(
      [
        { id: "lead-null", assignedToUserId: null },
        { id: "lead-undef", assignedToUserId: undefined },
        { id: "lead-empty", assignedToUserId: "" },
        { id: "lead-whitespace", assignedToUserId: "   " },
        { id: "lead-num", assignedToUserId: 12345 },
      ],
      users
    );
    expect(res.every((r) => r.action === "skip" && r.reason === "unassigned")).toBe(true);
  });

  it("어느 사용자와도 매칭되지 않으면 unknown_user로 skip한다", () => {
    const res = planAssigneeBackfill([{ id: "lead-3", assignedToUserId: "ghost-id" }], users);
    expect(res).toEqual([{ leadId: "lead-3", action: "skip", reason: "unknown_user" }]);
  });

  it("문서 id로 매칭되었으나 openId가 없거나 빈 값이면 no_openid로 skip한다", () => {
    const res1 = planAssigneeBackfill([{ id: "lead-noopen", assignedToUserId: "u-doc-noopen" }], users);
    expect(res1).toEqual([{ leadId: "lead-noopen", action: "skip", reason: "no_openid" }]);

    const res2 = planAssigneeBackfill([{ id: "lead-emptyopen", assignedToUserId: "u-doc-emptyopen" }], users);
    expect(res2).toEqual([{ leadId: "lead-emptyopen", action: "skip", reason: "no_openid" }]);
  });

  it("문서 id와 openId가 서로 다른 두 사용자에서 충돌하면 ambiguous로 skip한다", () => {
    const res = planAssigneeBackfill([{ id: "lead-conflict", assignedToUserId: "conflict-val" }], users);
    expect(res).toEqual([{ leadId: "lead-conflict", action: "skip", reason: "ambiguous" }]);
  });

  it("문서 id와 openId가 같은 사용자는 convert가 아닌 already_openid로 skip한다", () => {
    const res = planAssigneeBackfill([{ id: "lead-same", assignedToUserId: "u-doc-same" }], users);
    expect(res).toEqual([{ leadId: "lead-same", action: "skip", reason: "already_openid" }]);
  });
});
