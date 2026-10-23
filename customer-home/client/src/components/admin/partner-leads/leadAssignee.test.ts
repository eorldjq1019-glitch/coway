import { describe, it, expect } from "vitest";
import { leadAssigneeOf, resolveAssigneeDisplayName } from "./leadAssignee";

describe("leadAssignee tests", () => {
  it("1. leadAssigneeOf: assigneeId || assignedToUserId 순서 및 빈 문자열 없음 취급", () => {
    expect(leadAssigneeOf({ assigneeId: "u-1", assignedToUserId: "u-2" })).toBe("u-1");
    expect(leadAssigneeOf({ assigneeId: "", assignedToUserId: "u-2" })).toBe("u-2");
    expect(leadAssigneeOf({ assigneeId: "   ", assignedToUserId: "u-2" })).toBe("u-2");
    expect(leadAssigneeOf({ assignedToUserId: "u-2" })).toBe("u-2");
    expect(leadAssigneeOf({ assigneeId: "u-1" })).toBe("u-1");
    expect(leadAssigneeOf({})).toBeNull();
    expect(leadAssigneeOf(null)).toBeNull();
  });

  it("2. resolveAssigneeDisplayName: staff 목록(openId·문서 id 둘 다 매칭) -> assigneeName -> 미배정", () => {
    const staffList = [
      { openId: "open-1", id: "doc-1", name: "김상담" },
      { openId: "open-2", id: "doc-2", name: "이상담" },
    ];

    // openId 매칭
    expect(
      resolveAssigneeDisplayName({ assignedToUserId: "open-1" }, staffList)
    ).toBe("김상담");

    // doc id 매칭
    expect(
      resolveAssigneeDisplayName({ assignedToUserId: "doc-2" }, staffList)
    ).toBe("이상담");

    // staff에 없으나 assigneeName이 있는 경우
    expect(
      resolveAssigneeDisplayName(
        { assignedToUserId: "unknown", assigneeName: "박상담" },
        staffList
      )
    ).toBe("박상담");

    // staff에도 없고 assigneeName도 없는 경우 -> 미배정
    expect(
      resolveAssigneeDisplayName({ assignedToUserId: "unknown" }, staffList)
    ).toBe("미배정");

    // 담당자 id가 전혀 없지만 assigneeName이 있는 경우
    expect(
      resolveAssigneeDisplayName({ assigneeName: "최상담" }, staffList)
    ).toBe("최상담");

    // 아무것도 없는 경우
    expect(resolveAssigneeDisplayName({}, staffList)).toBe("미배정");
  });
});
